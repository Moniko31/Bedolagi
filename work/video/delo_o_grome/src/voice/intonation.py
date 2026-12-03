"""Интонация для Silero v5: русские интонационные конструкции (ИК, по Брызгуновой) на уровне символов.

Silero сам почти не реагирует на знаки препинания (после «?» тон даже падает). Но внутри
FastPitch-модели есть коэффициенты высоты (pitch_coefs) и темпа (durs_rate) для КАЖДОГО символа,
а на выходе — длительность каждого символа. Мы:
  1) делим реплику на синтагмы по знакам препинания;
  2) находим центр ИК — слово, помеченное *звёздочками*, иначе последнее знаменательное слово;
  3) выбираем тип ИК по пунктуации/вопросительным словам или по явной метке *слово:3*;
  4) рисуем контур в полутонах по символам и передаём его в модель;
  5) по точным длительностям символов проверяем результат через Praat (F0) и отдаём тайминги слов.
"""
import re
import numpy as np

QWORDS = {"кто", "что", "где", "когда", "почему", "зачем", "как", "какой", "какая", "какое", "какие", "сколько",
          "куда", "откуда", "чей", "чья", "чьё", "чьи", "который", "которая", "отчего", "каким", "кому", "кого", "чем", "чего"}
CLITICS = {"и", "а", "но", "в", "во", "на", "до", "по", "за", "из", "к", "ко", "с", "со", "у", "о", "об", "от", "не", "ни",
           "же", "ли", "бы", "то", "вы", "я", "ты", "он", "мы", "их", "его", "её", "ей", "им", "так", "тут", "там"}
WRE = re.compile(r"[а-яёa-z+]+(?:-[а-яёa-z+]+)*", re.I)
VOW = set("аеёиоуыэюяaeiouy")

# Целевые контуры ИК в полутонах ОТНОСИТЕЛЬНО МЕДИАНЫ ГОЛОСА (абсолютные, не добавки).
# FastPitch задаёт одну высоту на символ, поэтому контур — значения по символам:
# pre — предцентр (наклон от/до), co — согласные ударного слога, cv — ударная гласная центра,
# post — заударная часть до конца синтагмы (от/до). rate — темп слова-центра (<1 = протяжнее).
IK = {
    1:    dict(pre=(1.0, 0.5), co=0.0, cv=-2.0, post=(-4.0, -6.0), rate=0.95),  # утверждение: спад на центре
    2:    dict(pre=(0.5, 0.0), co=1.0, cv=3.0, post=(-4.0, -6.0), rate=0.85),   # вопрос с вопр. словом, требование, акцент
    3:    dict(pre=(0.0, -1.0), co=1.0, cv=7.0, post=(-1.0, -4.0), rate=0.92),  # вопрос «да/нет»: резкий подъём на центре
    "3c": dict(pre=(0.5, 0.0), co=1.0, cv=4.0, post=(2.0, 1.5), rate=1.0),     # незавершённость (запятая, тире)
    4:    dict(pre=(0.5, 0.0), co=-2.0, cv=-3.0, post=(1.0, 5.0), rate=0.95),   # «А вы?», недосказанность «…»
    5:    dict(pre=(0.0, 0.0), co=3.0, cv=5.0, post=(5.0, 5.0), rate=0.9),     # оценка «Какой день!»: 1-й центр высоко
}
KEEP = 0.5        # доля естественной мелодики модели, которая остаётся поверх контура


def strip_markup(text):
    """'*гроз+ы:3*' -> 'гроз+ы'. Возвращает чистый текст и список (индекс слова, тип ИК или None)."""
    focus, clean, k = [], [], 0
    pos = 0
    for m in re.finditer(r"\*([^*]+?)(?::(\d|3c))?\*", text):
        clean.append(text[pos:m.start()])
        before = re.sub(r"\[[^\]]*\]", " ", "".join(clean))
        idx = len(WRE.findall(before))
        clean.append(m.group(1))
        focus.append((idx, (m.group(2) if m.group(2) == "3c" else int(m.group(2))) if m.group(2) else None))
        pos = m.end()
    clean.append(text[pos:])
    return "".join(clean), focus


def syntagmas(text):
    """Делит чистый текст на синтагмы: [(номера слов, конечный знак)]."""
    out, cur, widx = [], [], 0
    tokens = re.findall(r"[а-яёa-z+]+(?:-[а-яёa-z+]+)*|\.\.\.|…|[,.!?;:—]+|\[[^\]]*\]", text, re.I)
    for t in tokens:
        if t.startswith("["):              # пауза [п N] тоже граница синтагмы (незавершённость)
            if cur:
                out.append((cur, ",")); cur = []
            continue
        if WRE.fullmatch(t):
            cur.append(widx); widx += 1
        else:
            p = "..." if t in ("...", "…") else ("?" if "?" in t else ("!" if "!" in t else t[0]))
            if cur:
                out.append((cur, p)); cur = []
    if cur:
        out.append((cur, "."))
    return out


def plain(w):
    return w.replace("+", "").lower()


def choose_center(words, idxs, focus_map):
    marked = [i for i in idxs if i in focus_map]
    if marked:
        return marked
    for i in reversed(idxs):
        w = plain(words[i])
        if w not in CLITICS and sum(c in VOW for c in w) >= 1:
            return [i]
    return [idxs[-1]]


def choose_ik(words, idxs, punct, explicit):
    if explicit is not None:
        return explicit
    if punct == "?":
        return 2 if any(plain(words[i]) in QWORDS for i in idxs) else 3
    if punct == "!":
        return 2
    if punct == "...":
        return 4
    if punct in (",", "—", ":", ";"):
        return "3c"
    return 1


def stressed_vowel(word):
    """Индекс ударной гласной внутри слова (по '+', по ё, иначе единственная/первая гласная)."""
    w = word.lower()
    if "+" in w:
        j = w.index("+")
        return len(w[:j].replace("+", ""))
    p = plain(word)
    if "ё" in p:
        return p.index("ё")
    vs = [k for k, c in enumerate(p) if c in VOW]
    return vs[0] if vs else 0


def plan(text_with_marks):
    """-> (чистый текст для TTS, план: список синтагм с центрами и типами ИК)."""
    clean, focus = strip_markup(text_with_marks)
    words = WRE.findall(re.sub(r"\[[^\]]*\]", " ", clean))
    fm = {i: ik for i, ik in focus}
    P = []
    for idxs, punct in syntagmas(clean):
        centers = choose_center(words, idxs, fm)
        ik = choose_ik(words, idxs, punct, next((fm[c] for c in centers if fm.get(c) is not None), None))
        if ik == 5 and len(centers) < 2:
            ik = 2
        P.append(dict(words=idxs, centers=centers, ik=ik, punct=punct))
    return clean, words, P


def map_symbols(syms, words):
    """Сопоставляет слова текста позициям символов в последовательности модели.
    -> список (start, end) индексов символов для каждого слова (по порядку)."""
    s = "".join(syms)
    spans = [(m.start(), m.end()) for m in WRE.finditer(s)]
    if len(spans) != len(words):
        return None
    return spans


def contour(syms, words, spans, P, emphasis_rate=True):
    """-> (полутоны на символ, множитель темпа на символ)."""
    n = len(syms)
    st = np.full(n, np.nan); rate = np.ones(n)
    s = "".join(syms)
    for sg in P:
        w0, w1 = sg["words"][0], sg["words"][-1]
        a, b = spans[w0][0], spans[w1][1]
        # хвостовая пунктуация синтагмы тоже относится к ней
        while b < n and not s[b].isalpha() and s[b] not in " ":
            b += 1
        spec = IK[sg["ik"]]
        if sg["ik"] == 5:
            c1, c2 = sg["centers"][0], sg["centers"][-1]
            _paint(st, s, spans, words, a, b, c1, dict(spec, post=(4.0, 4.0)), only_pre_center=True)
            _paint(st, s, spans, words, spans[c1][1], b, c2, IK[1])
            centers = [c1, c2]
        else:
            c = sg["centers"][-1]
            _paint(st, s, spans, words, a, b, c, spec)
            centers = [c]
        if emphasis_rate:
            for c in centers:
                rate[spans[c][0]:spans[c][1]] *= spec["rate"]
    return st, rate


def symbol_f0(audio, sr, durs):
    """Медианная F0 (полутона относительно медианы реплики) на каждом символе; NaN — глухие/паузы."""
    import parselmouth
    p = parselmouth.Sound(audio.astype(np.float64), sr).to_pitch(time_step=0.005, pitch_floor=60, pitch_ceiling=550)
    T, F = p.xs(), p.selected_array["frequency"]
    ok = F > 0
    ref = np.median(F[ok]) if ok.sum() else 1.0
    cum = np.concatenate([[0], np.cumsum(durs)])
    out = np.full(len(durs), np.nan)
    for i in range(len(durs)):
        m = (T >= cum[i]) & (T < cum[i + 1]) & ok
        if m.sum():
            out[i] = 12 * np.log2(np.median(F[m]) / ref)
    return out


def _fill(x, fallback=0.0):
    x = x.copy(); idx = np.arange(len(x)); g = ~np.isnan(x)
    if g.sum() >= 2:
        x[~g] = np.interp(idx[~g], idx[g], x[g])
    else:
        x[:] = fallback
    return x


def wanted(target, natural, expr=1.0):
    """Желаемая высота по символам: доля естественной мелодики + контур ИК."""
    nat = _fill(natural)
    tgt = target.copy()
    if (~np.isnan(tgt)).sum() >= 2:
        tgt = _fill(tgt)
    else:
        tgt = nat.copy()
    return KEEP * nat + expr * tgt


def smooth_clip(delta):
    k = np.array([0.2, 0.6, 0.2])
    d = np.convolve(np.pad(delta, 1, mode="edge"), k, mode="valid")
    return np.clip(d, -10, 10)


def _paint(st, s, spans, words, a, b, c, spec, only_pre_center=False):
    cs, ce = spans[c]
    w = s[cs:ce]
    v_plain = stressed_vowel(w)
    k = -1; pos = cs
    for j, ch in enumerate(w):
        if ch == "+":
            continue
        k += 1
        if k == v_plain:
            pos = cs + j; break
    v0 = pos                                     # начало ударного слога: согласные перед гласной
    while v0 > cs and (s[v0 - 1] == "+" or s[v0 - 1].lower() not in VOW):
        v0 -= 1
    # конец букв синтагмы (без хвостовой пунктуации)
    e = b
    while e > pos + 1 and not s[e - 1].isalpha():
        e -= 1
    L = max(1, v0 - a)
    for i in range(a, v0):
        st[i] = spec["pre"][0] + (spec["pre"][1] - spec["pre"][0]) * (i - a) / L
    for i in range(v0, pos):
        st[i] = spec["co"]
    st[pos] = spec["cv"]
    if only_pre_center:
        for i in range(pos + 1, b):
            st[i] = spec["post"][1]
        return
    Lp = max(1, e - (pos + 1))
    for i in range(pos + 1, e):
        st[i] = spec["post"][0] + (spec["post"][1] - spec["post"][0]) * (i - pos - 1) / max(1, Lp - 1)
    for i in range(max(e, pos + 1), b):
        st[i] = spec["post"][1]


# ---------------------------------------------------------------- проверка по F0
EXPECT = {1: "центр ниже предцентра, конец низкий", 2: "конец ниже предцентра", 3: "центр выше предцентра ≥3 пт",
          "3c": "центр выше предцентра", 4: "конец выше центра", 5: "1-й центр высоко, конец ниже"}


def verify(audio, sr, syms, durs, words, spans, P):
    """F0 по синтагмам: предцентр/центр/постцентр в полутонах относительно медианы реплики."""
    import parselmouth
    snd = parselmouth.Sound(audio.astype(np.float64), sr)
    p = snd.to_pitch(time_step=0.005, pitch_floor=60, pitch_ceiling=550)
    T, F = p.xs(), p.selected_array["frequency"]
    ok = F > 0
    if ok.sum() < 5:
        return []
    ref = np.median(F[ok])
    cum = np.concatenate([[0], np.cumsum(durs)])
    def med(t0, t1):
        m = (T >= t0) & (T < t1) & ok
        return 12 * np.log2(np.median(F[m]) / ref) if m.sum() >= 2 else None
    def peak(t0, t1):
        m = (T >= t0) & (T < t1) & ok
        return 12 * np.log2(np.max(F[m]) / ref) if m.sum() >= 2 else None
    res = []
    for sg in P:
        c = sg["centers"][-1] if sg["ik"] != 5 else sg["centers"][0]
        a, b = spans[sg["words"][0]][0], spans[sg["words"][-1]][1]
        cs, ce = spans[c]
        pre = med(cum[a], cum[cs]) if cs > a else None
        cen = peak(cum[cs], cum[ce]) if sg["ik"] in (3, "3c", 5) else med(cum[cs], cum[ce])
        tail_t0 = cum[ce] if ce < b else cum[cs] + (cum[ce] - cum[cs]) * 0.6
        post = med(tail_t0, cum[b] + 0.02)
        ik = sg["ik"]; good = None
        if ik == 1:
            good = (pre is None or cen is None or cen <= pre + 0.5) and (post is None or pre is None or post < pre)
        elif ik == 2:
            good = post is None or pre is None or post < pre
        elif ik == 3:
            good = cen is not None and pre is not None and cen - pre >= 3
            if pre is None and cen is not None: good = cen >= 2
        elif ik == "3c":
            good = cen is not None and (pre is None or cen > pre)
        elif ik == 4:
            good = post is not None and cen is not None and post > cen
        elif ik == 5:
            good = cen is not None and post is not None and cen > post
        res.append(dict(ik=ik, center=plain(words[c]), pre=pre, cen=cen, post=post, ok=bool(good)))
    return res


def word_times(syms, durs, spans, words):
    cum = np.concatenate([[0], np.cumsum(durs)])
    return [(plain(words[i]), float(cum[a]), float(cum[b])) for i, (a, b) in enumerate(spans)]
