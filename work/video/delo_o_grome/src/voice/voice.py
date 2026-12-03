#!/usr/bin/env python3
"""Русская озвучка: сценарий -> ударения -> Silero TTS -> аудио + субтитры.

  voice.py prepare script.txt          -> script.stressed.txt (проверить глазами!)
  voice.py render  script.stressed.txt -> script.wav/.mp3/.srt/.timings.json
  voice.py say "текст" -s baya -o out.mp3   (быстрая проба одной фразы)

Формат сценария: см. SKILL.md.
"""
import argparse, json, os, re, subprocess, sys, warnings
from pathlib import Path

warnings.filterwarnings("ignore")
HERE = Path(__file__).resolve().parent.parent
DATA = HERE / "data"
SILERO = Path(os.environ.get("SILERO_MODEL", "/root/video_project/silero/v5_ru.pt"))
SR = 48000
SPEAKERS = {"aidar", "baya", "kseniya", "eugene", "xenia"}
WORD = re.compile(r"[А-Яа-яЁё+]+(?:-[А-Яа-яЁё+]+)*")
VOWELS = set("аеёиоуыэюяАЕЁИОУЫЭЮЯ")

# ---------------------------------------------------------------- parsing
def parse(path):
    """-> (voices, items); item = dict(kind='line'|'pause', ...)"""
    voices, items = {}, []
    for n, raw in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        s = raw.strip()
        if not s or s.startswith("#"):
            continue
        if s.startswith("@voices"):
            for pair in s.split()[1:]:
                k, v = pair.split("=")
                if v not in SPEAKERS:
                    sys.exit(f"строка {n}: неизвестный голос {v}; есть {sorted(SPEAKERS)}")
                voices[k] = v
            continue
        m = re.fullmatch(r"\[(?:пауза|pause)\s+([\d.]+)\]", s)
        if m:
            items.append({"kind": "pause", "sec": float(m.group(1))})
            continue
        m = re.match(r"([^:{]+?)\s*(\{[^}]*\})?\s*:\s*(.+)", s)
        if not m:
            sys.exit(f"строка {n}: ожидаю 'Имя: текст' или '[пауза N]': {s}")
        name, opts, text = m.group(1).strip(), m.group(2), m.group(3).strip()
        o = {}
        if opts:
            for kv in opts.strip("{}").split():
                k, _, v = kv.partition("=")
                o[k] = v
        items.append({"kind": "line", "who": name, "opts": o, "text": text, "n": n})
    for it in items:
        if it["kind"] == "line" and it["who"] not in voices:
            sys.exit(f"строка {it['n']}: персонажу «{it['who']}» не назначен голос в @voices")
    return voices, items


def dump(voices, items):
    out = ["@voices " + " ".join(f"{k}={v}" for k, v in voices.items())]
    for it in items:
        if it["kind"] == "pause":
            out.append(f"[пауза {it['sec']:g}]")
        else:
            o = " ".join(f"{k}={v}" if v else k for k, v in it["opts"].items())
            out.append(f"{it['who']}{' {' + o + '}' if o else ''}: {it['text']}")
    return "\n".join(out) + "\n"

# ---------------------------------------------------------------- normalize
def load_dict(name):
    d = {}
    p = DATA / name
    if p.exists():
        for line in p.read_text(encoding="utf-8").splitlines():
            line = line.split("#")[0].strip()
            if line:
                w = line.split()[0]
                d[w.replace("+", "").lower()] = w
    return d


MARK = re.compile(r"(\[(?:п|пауза)\s+[\d.]+\]|:(?:3c|\d)\*)")


def normalize(text):
    """Числа/время/сокращения -> слова. Разметку [п N] не трогает."""
    parts = MARK.split(text)
    out = "".join(p if MARK.fullmatch(p) else _norm(p) for p in parts)
    out = re.sub(r"\s+", " ", out).strip()
    if text[:1].isdigit() and out:
        out = out[0].upper() + out[1:]
    return out


def _norm(text):
    from num2words import num2words
    t = text
    t = re.sub(r"\b(\d{1,2}):(\d{2})\b", lambda m: f"{num2words(int(m.group(1)), lang='ru')} "
               + ("ноль " + num2words(int(m.group(2)), lang='ru') if m.group(2).startswith("0") and m.group(2) != "00"
                  else ("ровно" if m.group(2) == "00" else num2words(int(m.group(2)), lang='ru'))), t)
    t = re.sub(r"(\d+)\s*%", lambda m: num2words(int(m.group(1)), lang="ru") + " процентов", t)
    t = re.sub(r"(\d+)[.,](\d+)", lambda m: f"{num2words(int(m.group(1)), lang='ru')} и {num2words(int(m.group(2)), lang='ru')}", t)
    t = re.sub(r"\d+", lambda m: num2words(int(m.group(0)), lang="ru"), t)
    for a, b in [("т.е.", "то есть"), ("т.к.", "так как"), ("т.д.", "так далее"), ("т.п.", "тому подобное"),
                 ("км/ч", "километров в час"), ("№", "номер "), ("&", " и "), ("…", "..."), ("«", ""), ("»", ""),
                 ('"', "")]:
        t = t.replace(a, b)
    return t

# ---------------------------------------------------------------- stress
def stress_text(acc, text, user_dict):
    """Ставит '+' во все слова. Слова, где '+' уже стоит, не трогает. Словарь пользователя важнее модели."""
    plain = text.replace("+", "")
    auto = acc(plain)
    auto_words = WORD.findall(auto)
    i, pos = 0, 0
    res = []
    for m in WORD.finditer(text):
        res.append(text[pos:m.start()])
        w = m.group(0)
        a = auto_words[i] if i < len(auto_words) else w
        i += 1
        if "+" in w:
            res.append(w)
        elif w.lower() in user_dict:
            d = user_dict[w.lower()]
            res.append(match_case(d, w))
        elif sum(c in VOWELS for c in w) <= 1 and "ё" not in w.lower():
            res.append(w)  # односложные: Silero сам справится, меньше мусора при проверке
        else:
            res.append(a if a.replace("+", "") == w else w)
        pos = m.end()
    res.append(text[pos:])
    return "".join(res)


def match_case(stressed, orig):
    out, j = [], 0
    for ch in stressed:
        if ch == "+":
            out.append(ch)
            continue
        out.append(ch.upper() if j < len(orig) and orig[j].isupper() else ch)
        j += 1
    return "".join(out)


def cmd_prepare(a):
    from silero_stress import load_accentor
    voices, items = parse(a.script)
    acc = load_accentor()
    ud = load_dict("stress_dict.txt")
    if a.dict:
        for p in a.dict:
            for line in Path(p).read_text(encoding="utf-8").splitlines():
                w = line.split("#")[0].strip().split()
                if w:
                    ud[w[0].replace("+", "").lower()] = w[0]
    homo = set(load_dict("homographs.txt"))
    flags = []
    for it in items:
        if it["kind"] != "line":
            continue
        it["text"] = stress_text(acc, normalize(it["text"]), ud)
        for w in WORD.findall(it["text"]):
            base = w.replace("+", "").lower()
            if base in homo and base not in ud:
                flags.append((it["who"], w, it["text"]))
    out = Path(a.out or re.sub(r"\.txt$", "", a.script) + ".stressed.txt")
    body = dump(voices, items)
    head = ["# Ударения расставлены автоматически. Проверь омографы ниже и исправь '+' прямо в тексте."]
    for who, w, line in flags:
        head.append(f"# ⚠ омограф «{w}» ({who}): {line}")
    out.write_text("\n".join(head) + "\n" + body, encoding="utf-8")
    print(out)
    print(f"омографов на проверку: {len(flags)}")
    for who, w, _ in flags:
        print(f"  ⚠ {w}  ({who})")

# ---------------------------------------------------------------- render
_MODEL = None
def model():
    global _MODEL
    if _MODEL is None:
        import torch
        torch.set_num_threads(os.cpu_count() or 4)
        imp = torch.package.PackageImporter(str(SILERO))
        _MODEL = imp.load_pickle("tts_models", "model")
        _MODEL.to("cpu")
    return _MODEL


def esc(s):
    return s.replace("&", " и ").replace("<", "").replace(">", "")


def to_ssml(text, opts):
    # [п 0.4] внутри реплики -> пауза
    t = esc(text)
    t = re.sub(r"\[(?:п|пауза)\s+([\d.]+)\]", lambda m: f'<break time="{int(float(m.group(1))*1000)}ms"/>', t)
    attrs = []
    if "rate" in opts:
        attrs.append(f'rate="{opts["rate"]}"')
    if "pitch" in opts:
        attrs.append(f'pitch="{opts["pitch"]}"')
    if attrs:
        t = f"<prosody {' '.join(attrs)}>{t}</prosody>"
    return f"<speak><p>{t}</p></speak>"


def chunks(text, limit=800):
    if len(text) <= limit:
        return [text]
    parts, cur = [], ""
    for s in re.split(r"(?<=[.!?…])\s+", text):
        if len(cur) + len(s) > limit and cur:
            parts.append(cur)
            cur = s
        else:
            cur = (cur + " " + s).strip()
    return parts + [cur] if cur else parts


INTONATION = True     # выключается флагом --no-intonation
ITER = 1              # проходов коррекции по измеренной F0
REPORT = []           # отчёт проверки интонации по репликам


def _synth_chunk(text, speaker, opts):
    """Низкоуровневый синтез Silero v5 с интонационным контуром на каждый символ.
    -> (audio, [(слово, t0, t1)], отчёт проверки)"""
    import numpy as np, torch
    import intonation as I
    m = model()
    pk = m.packages[m.speaker_to_package[speaker]]
    if not pk.q_model_unpacked:
        torch._C._jit_set_profiling_mode(False); pk.unpack_q_model(); pk.q_model_unpacked = True
    clean_txt, words, P = I.plan(text)
    sp_ids, mid = pk.get_speakers(speaker)
    sents, _, br, rates, pitches, spt = pk.prepare_tts_model_input(to_ssml(clean_txt, opts), ssml=True, speaker_ids=sp_ids)
    seq, sd, dr, pc = pk.merge_batch_model(sents, br, rates, pitches, put_accent=False, put_stress_homo=False,
                                           put_yo=False, put_yo_homo=False)
    syms = [pk.id_to_symbol[int(i)] for i in seq[0]]
    spans = I.map_symbols(syms, words)
    def run(pc_, dr_):
        with torch.no_grad():
            out, durs = pk.models[mid](sequence=seq, speaker_ids=spt, sr=SR, symb_durs=sd, durs_rate=dr_,
                                       pitch_coefs=pc_, device="cpu")
        if type(out) == tuple:
            out = pk.wrapped_jit_v(out, SR)
        a_ = out.to("cpu")[0].numpy()
        d_ = durs.squeeze().float().numpy() * pk.window
        return a_, d_ * (len(a_) / SR) / max(1e-6, d_.sum())
    if INTONATION and spans and P:
        target, rate = I.contour(syms, words, spans, P)
        dr = dr * torch.tensor(rate, dtype=torch.float32).unsqueeze(0)
        pc0 = pc.clone()
        a1, d1 = run(pc0, dr)                                  # проход 1: естественная мелодика
        nat = I.symbol_f0(a1, SR, d1)
        want = I.wanted(target, nat, float(opts.get("expr", 1.0)))
        delta = want - I._fill(nat)
        for it_ in range(ITER + 1):                            # проходы 2..: контур + обратная связь
            pc = pc0 * torch.tensor(2 ** (I.smooth_clip(delta) / 12), dtype=torch.float32).unsqueeze(0)
            audio, d = run(pc, dr)
            if it_ == ITER:
                break
            got = I.symbol_f0(audio, SR, d)
            err = want - got
            err[np.isnan(err)] = 0.0
            delta = delta + 0.8 * err
    else:
        audio, d = run(pc, dr)
    if not spans:
        print(f"   ! не сопоставил слова с символами модели, интонация не применена: {clean_txt[:50]}")
        return audio, [], []
    rep = I.verify(audio, SR, syms, d, words, spans, P) if INTONATION else []
    wt = I.word_times(syms, d, spans, words)
    if INTONATION:   # ИК-2: нажим держится силой голоса — +2.5 дБ на слове-центре, плавные края 40 мс
        g = np.ones(len(audio), np.float32)
        for sg in P:
            if sg["ik"] == 2:
                for c in sg["centers"]:
                    _, t0, t1 = wt[c]
                    i0, i1, f = int(t0 * SR), int(t1 * SR), int(0.04 * SR)
                    env = np.ones(max(1, i1 - i0)) * (10 ** (2.5 / 20) - 1)
                    r = np.linspace(0, 1, min(f, len(env) // 2 + 1))
                    env[:len(r)] *= r; env[len(env) - len(r):] *= r[::-1]
                    g[i0:i0 + len(env)] += env[:max(0, len(g) - i0)]
        audio = np.clip(audio * g, -1, 1)
    return audio, wt, rep


def synth(text, speaker, opts, with_info=False):
    import numpy as np
    outs, wt, rep, off = [], [], [], 0.0
    for c in chunks(text):
        a, w, r = _synth_chunk(c, speaker, opts)
        wt += [(x, s + off, e + off) for x, s, e in w]; rep += r
        outs.append(a); off += len(a) / SR
    audio = np.concatenate(outs)
    return (audio, wt, rep) if with_info else audio


def clean(text):
    t = re.sub(r"\[(?:п|пауза)\s+[\d.]+\]", "", text).replace("+", "")
    t = re.sub(r":(?:3c|\d)\*", "*", t).replace("*", "")
    return re.sub(r"\s+", " ", t).strip()


def fmt_report(rep):
    out = []
    for r in rep:
        f = lambda v: "  — " if v is None else f"{v:+4.1f}"
        out.append(f"      ИК-{str(r['ik']):2s} «{r['center']}»  пред {f(r['pre'])}  центр {f(r['cen'])}  после {f(r['post'])}  "
                   f"{'✓' if r['ok'] else '✗ ' + __import__('intonation').EXPECT[r['ik']]}")
    return "\n".join(out)


def sub_pieces(text, maxlen):
    """Делит реплику на куски субтитров по знакам препинания, не длиннее maxlen."""
    # 1) фразы по знакам препинания (тире остаётся в начале следующей фразы)
    phrases = [p.strip() for p in re.split(r"(?<=[.!?…,;:])\s+|\s+(?=— )", text) if p.strip()]
    # 2) слишком длинную фразу делим на равные по длине части по словам
    units = []
    for ph in phrases:
        if len(ph) <= maxlen:
            units.append(ph)
            continue
        words = ph.split()
        n = -(-len(ph) // maxlen)
        target, cur = len(ph) / n, ""
        for w in words:
            if cur and len(cur) + 1 + len(w) > target * 1.15:
                tail = cur.split()
                # не оставлять в конце строки предлог/союз/частицу: переносим их в следующую
                carry = []
                while len(tail) > 1 and len(tail[-1].strip(",.!?…—")) <= 2:
                    carry.insert(0, tail.pop())
                units.append(" ".join(tail)); cur = " ".join(carry + [w])
            else:
                cur = (cur + " " + w).strip()
        units.append(cur)
    # 3) склеиваем короткие соседние, но не через конец предложения, если уже набралось
    pieces, cur = [], ""
    for u in units:
        if cur and (len(cur) + 1 + len(u) > maxlen or (re.search(r"[.!?…]$", cur) and len(cur) >= maxlen * 0.4)):
            pieces.append(cur); cur = u
        else:
            cur = (cur + " " + u).strip()
    if cur:
        pieces.append(cur)
    return pieces


def ts(sec):
    ms = int(round(sec * 1000))
    return f"{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}"


def cmd_render(a):
    import numpy as np
    global INTONATION
    INTONATION = not a.no_intonation
    voices, items = parse(a.script)
    base = Path(a.out) if a.out else Path(re.sub(r"(\.stressed)?\.txt$", "", a.script))
    base.parent.mkdir(parents=True, exist_ok=True)
    if a.split:
        (base.parent / (base.name + "_lines")).mkdir(exist_ok=True)
    buf, t, timings, prev = [], 0.0, [], None
    lead = np.zeros(int(a.lead * SR), np.float32)
    buf.append(lead); t += a.lead
    for idx, it in enumerate(items):
        if it["kind"] == "pause":
            buf.append(np.zeros(int(it["sec"] * SR), np.float32)); t += it["sec"]; prev = None
            continue
        if prev is not None:
            g = a.gap_same if prev == it["who"] else a.gap
            buf.append(np.zeros(int(g * SR), np.float32)); t += g
        audio, wt, rep = synth(it["text"], voices[it["who"]], it["opts"], with_info=True)
        audio = audio.astype(np.float32)
        dur = len(audio) / SR
        timings.append({"i": len(timings) + 1, "who": it["who"], "voice": voices[it["who"]],
                        "start": round(t, 3), "end": round(t + dur, 3), "text": clean(it["text"]),
                        "stressed": it["text"],
                        "words": [[w, round(t + s0, 3), round(t + s1, 3)] for w, s0, s1 in wt],
                        "intonation": rep})
        if a.split:
            write_audio(audio, base.parent / (base.name + "_lines") / f"{len(timings):03d}_{it['who']}.wav")
        buf.append(audio); t += dur; prev = it["who"]
        print(f"{timings[-1]['start']:7.2f}–{timings[-1]['end']:7.2f}  {it['who']}: {timings[-1]['text'][:60]}")
        if rep:
            print(fmt_report(rep)); REPORT.extend(rep)
    buf.append(lead)
    full = np.concatenate(buf)
    raw = base.with_suffix(".raw.wav")
    write_audio(full, raw)
    wav, mp3 = base.with_suffix(".wav"), base.with_suffix(".mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-af",
                    f"loudnorm=I={a.lufs}:TP=-1.5:LRA=11", "-ar", str(SR), str(wav)], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-b:a", "192k", str(mp3)], check=True)
    raw.unlink()
    # субтитры: куски по пунктуации, время — по точным таймингам слов из модели
    srt, k = [], 1
    for tm in timings:
        pcs = sub_pieces(tm["text"], a.sub_len)
        W_ = tm["words"]; wi = 0
        total = sum(len(p) for p in pcs) or 1
        st = tm["start"]
        for j, p in enumerate(pcs):
            nw = len(WORD.findall(p))
            if W_ and wi + nw <= len(W_) and nw:
                st = W_[wi][1] if j else tm["start"]
                en = W_[wi + nw - 1][2] if j < len(pcs) - 1 else tm["end"]
                wi += nw
            else:
                en = st + (tm["end"] - tm["start"]) * len(p) / total
            label = f"{tm['who']}: " if a.names else ""
            srt.append(f"{k}\n{ts(st)} --> {ts(en)}\n{label}{p}\n"); k += 1; st = en
    base.with_suffix(".srt").write_text("\n".join(srt), encoding="utf-8")
    base.with_suffix(".timings.json").write_text(json.dumps(
        {"duration": round(len(full) / SR, 3), "lines": timings}, ensure_ascii=False, indent=1), encoding="utf-8")
    if REPORT:
        good = sum(r["ok"] for r in REPORT)
        print(f"\nинтонация: {good}/{len(REPORT)} синтагм совпали с замыслом (✗ — переслушать/поправить разметку)")
    print(f"\n{mp3}\n{wav}\n{base.with_suffix('.srt')}\n{base.with_suffix('.timings.json')}\nдлительность {len(full)/SR:.1f} с")


def write_audio(arr, path):
    import numpy as np
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                    str(path)], input=arr.astype(np.float32).tobytes(), check=True)


def cmd_say(a):
    text = a.text
    if not a.raw:
        from silero_stress import load_accentor
        text = stress_text(load_accentor(), normalize(text), load_dict("stress_dict.txt"))
    print(text)
    opts = {k: v for k, v in (("rate", a.rate), ("pitch", a.pitch)) if v}
    write_audio(synth(text, a.speaker, opts), Path(a.out))
    print(a.out)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = p.add_subparsers(dest="cmd", required=True)
    q = sp.add_parser("prepare", help="нормализация + ударения -> .stressed.txt")
    q.add_argument("script"); q.add_argument("-o", "--out"); q.add_argument("--dict", nargs="*", help="доп. словари ударений проекта")
    q.set_defaults(f=cmd_prepare)
    r = sp.add_parser("render", help="озвучить проверенный .stressed.txt")
    r.add_argument("script"); r.add_argument("-o", "--out", help="база имени выхода без расширения")
    r.add_argument("--gap", type=float, default=0.35, help="пауза при смене говорящего, с")
    r.add_argument("--gap-same", type=float, default=0.2, help="пауза между репликами одного говорящего, с")
    r.add_argument("--lead", type=float, default=0.3, help="тишина в начале и конце, с")
    r.add_argument("--lufs", type=float, default=-16, help="целевая громкость (соцсети: -14..-16)")
    r.add_argument("--sub-len", type=int, default=32, help="макс. символов в одном субтитре")
    r.add_argument("--names", action="store_true", help="писать имя говорящего в субтитрах")
    r.add_argument("--split", action="store_true", help="ещё и отдельный wav на каждую реплику")
    r.add_argument("--no-intonation", action="store_true", help="без интонационного контура (голый Silero)")
    r.set_defaults(f=cmd_render)
    s = sp.add_parser("say", help="быстро озвучить одну фразу")
    s.add_argument("text"); s.add_argument("-s", "--speaker", default="baya", choices=sorted(SPEAKERS))
    s.add_argument("-o", "--out", default="say.mp3"); s.add_argument("--rate"); s.add_argument("--pitch")
    s.add_argument("--raw", action="store_true", help="не ставить ударения (текст уже размечен)")
    s.set_defaults(f=cmd_say)
    a = p.parse_args(); a.f(a)


if __name__ == "__main__":
    main()
