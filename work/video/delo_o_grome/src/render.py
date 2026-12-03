"""«Дело о громе» — 30-секундный познавательный детектив, 9:16, стиль reference_frame_01.
python render.py frame <t> <out.png>   |   python render.py video
"""
import json, math, os, random, re, subprocess, sys, wave
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, SS, FPS = 1080, 1920, 2, 30
OUT, LW = (17, 17, 20), 7
FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
_f = {}
def font(sz):
    k = int(sz * SS)
    if k not in _f: _f[k] = ImageFont.truetype(FONT_B, k)
    return _f[k]

SKIN, HAIR, GREEN = (236, 190, 152), (112, 64, 32), (74, 150, 72)
NAVY, NIGHT, WALL, WALL2, FLOOR = (34, 46, 92), (12, 18, 38), (44, 58, 96), (38, 50, 84), (70, 52, 44)
GOLD, YEL, SKY = (214, 168, 52), (255, 226, 90), (120, 190, 255)
clamp = lambda v, a=0.0, b=1.0: max(a, min(b, v))
ease = lambda x: 0.5 - 0.5 * math.cos(math.pi * clamp(x))

# ---------------- тайминг из озвучки ----------------
TM = json.load(open("audio/vo.timings.json"))
LINES, TOTAL = TM["lines"], TM["duration"]
def at(i, frag=None, frac=0.0):
    """Время начала фрагмента в реплике i: точно по таймингам слов из модели, иначе по доле символов."""
    L = LINES[i]; txt = L["text"]
    if frag and L.get("words"):
        w0 = re.findall(r"[а-яё]+", frag.lower())[0]
        for w, t0, t1 in L["words"]:
            if w == w0: return t0
    p = txt.find(frag) / max(1, len(txt)) if frag else frac
    return L["start"] + (L["end"] - L["start"]) * p
def speaker(t):
    for L in LINES:
        if L["start"] <= t <= L["end"]: return L["who"]
    return None

# громкость голоса по кадрам -> открытие рта
with wave.open("audio/vo.raw.wav" if os.path.exists("audio/vo.raw.wav") else "audio/vo.wav") as w:
    sr = w.getframerate(); n = w.getnframes(); raw = w.readframes(n)
    a = np.frombuffer(raw, dtype=np.int16 if w.getsampwidth() == 2 else np.int32).astype(np.float32)
    if w.getnchannels() > 1: a = a.reshape(-1, w.getnchannels()).mean(1)
hop = sr // FPS
ENV = np.array([np.sqrt(np.mean(a[i * hop:(i + 1) * hop] ** 2) + 1e-9) for i in range(max(1, len(a) // hop))])
ENV = np.clip(ENV / np.percentile(ENV, 95), 0, 1)
def mouth(t, who):
    if speaker(t) != who: return 0.0
    return float(ENV[min(len(ENV) - 1, int(t * FPS))])

# ---------------- субтитры из srt ----------------
SUBS = []
for blk in open("audio/vo.srt", encoding="utf-8").read().strip().split("\n\n"):
    ls = blk.split("\n")
    m = re.findall(r"(\d+):(\d+):(\d+),(\d+)", ls[1])
    s, e = [int(h) * 3600 + int(mi) * 60 + int(se) + int(ms) / 1000 for h, mi, se, ms in m]
    SUBS.append((s, e, " ".join(ls[2:])))

# ---------------- холст ----------------
class Cv:
    def __init__(s, bg):
        s.im = Image.new("RGB", (W * SS, H * SS), bg); s.d = ImageDraw.Draw(s.im)
    def P(s, *v): return [int(x * SS) for x in v]
    def ell(s, cx, cy, rx, ry, fill, ol=OUT, w=LW):
        s.d.ellipse(s.P(cx - rx, cy - ry, cx + rx, cy + ry), fill=fill, outline=ol if w else None, width=int(w * SS))
    def rect(s, x0, y0, x1, y1, fill, ol=OUT, w=LW, r=0):
        s.d.rounded_rectangle(s.P(x0, y0, x1, y1), radius=int(r * SS), fill=fill, outline=ol if w else None, width=int(w * SS))
    def poly(s, pts, fill, ol=OUT, w=LW):
        pp = [(x * SS, y * SS) for x, y in pts]
        s.d.polygon(pp, fill=fill)
        if w and ol: s.d.line(pp + [pp[0]], fill=ol, width=int(w * SS), joint="curve")
    def line(s, pts, col, w=LW):
        s.d.line([(x * SS, y * SS) for x, y in pts], fill=col, width=int(w * SS), joint="curve")
    def arc(s, cx, cy, rx, ry, a0, a1, col=OUT, w=5):
        s.d.arc(s.P(cx - rx, cy - ry, cx + rx, cy + ry), a0, a1, fill=col, width=int(w * SS))
    def text(s, x, y, txt, sz, fill=(255, 255, 255), stroke=0, sc=OUT, anchor="mm"):
        s.d.text((x * SS, y * SS), txt, font=font(sz), fill=fill, anchor=anchor, stroke_width=int(stroke * SS), stroke_fill=sc)
    def overlay(s, color, alpha):
        if alpha <= 0.01: return
        s.im = Image.blend(s.im, Image.new("RGB", s.im.size, color), clamp(alpha)); s.d = ImageDraw.Draw(s.im)

# ---------------- окружение ----------------
def bolt(cv, x, y, h, w=LW, col=(255, 255, 230), seed=3):
    rnd = random.Random(seed); pts = [(x, y)]; cx = x
    for k in range(1, 7):
        cx += rnd.uniform(-h * 0.12, h * 0.12); pts.append((cx, y + h * k / 6))
    cv.line(pts, (255, 240, 160), w * 3); cv.line(pts, col, w)

def rain(cv, t, box, n=70, col=(150, 180, 230), seed=1):
    x0, y0, x1, y1 = box; rnd = random.Random(seed)
    for _ in range(n):
        x = rnd.uniform(x0, x1); sp = rnd.uniform(900, 1400); ph = rnd.uniform(0, 1)
        y = y0 + ((t * sp + ph * (y1 - y0)) % (y1 - y0))
        cv.line([(x, y), (x - 10, y + 38)], col, 3)

def window(cv, x0, y0, x1, y1, t, flash=0.0, show_bolt=False):
    sky = tuple(int(c + (235 - c) * flash) for c in (24, 34, 66))
    cv.rect(x0, y0, x1, y1, sky, w=LW * 1.3)
    # дома-силуэты
    cv.poly([(x0, y1), (x0, y1 - 120), (x0 + 90, y1 - 120), (x0 + 90, y1 - 190), (x0 + 200, y1 - 190), (x0 + 200, y1 - 90),
             (x1, y1 - 90), (x1, y1)], (16, 22, 44), w=0)
    if show_bolt and flash > 0.05: bolt(cv, (x0 + x1) / 2 + 30, y0 + 10, (y1 - y0) * 0.6, 6)
    rain(cv, t, (x0 + 8, y0 + 8, x1 - 8, y1 - 8), n=26)
    cv.line([((x0 + x1) / 2, y0), ((x0 + x1) / 2, y1)], (90, 62, 46), 16)
    cv.line([(x0, (y0 + y1) / 2), (x1, (y0 + y1) / 2)], (90, 62, 46), 16)
    cv.rect(x0, y0, x1, y1, None, w=LW * 1.3)

def frame_pic(cv, x, y, w, h, empty=True):
    cv.rect(x - w / 2 - 26, y - h / 2 - 26, x + w / 2 + 26, y + h / 2 + 26, GOLD, w=LW)
    cv.rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, (52, 60, 92) if empty else (120, 170, 210), w=LW * 0.8)
    if empty:
        cv.text(x, y, "?", h * 0.55, (210, 210, 230), stroke=6)
    else:  # картина: солнце над морем
        cv.rect(x - w / 2, y, x + w / 2, y + h / 2, (40, 90, 160), w=0)
        cv.ell(x + w * 0.15, y - h * 0.12, w * 0.14, w * 0.14, (255, 200, 60), w=LW * 0.6)
        cv.rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, None, w=LW * 0.8)

# ---------------- персонажи ----------------
def head_common(cv, x, y, R, m, brow="calm", eyes="open"):
    L = LW
    for sd in (-1, 1): cv.ell(x + sd * R * 0.95, y + R * 0.08, R * 0.2, R * 0.24, SKIN, w=L)
    cv.ell(x, y, R, R * 1.05, SKIN, w=L)
    return L

def face(cv, x, y, R, m, brow="calm", look=0.0, sweat=0.0):
    ew = LW * 0.8
    if brow == "sly":
        cv.line([(x - R * 0.55, y - R * 0.3), (x - R * 0.18, y - R * 0.26)], OUT, ew * 1.7)
        cv.line([(x + R * 0.55, y - R * 0.42), (x + R * 0.18, y - R * 0.28)], OUT, ew * 1.7)
    elif brow == "worry":
        cv.line([(x - R * 0.55, y - R * 0.24), (x - R * 0.18, y - R * 0.38)], OUT, ew * 1.6)
        cv.line([(x + R * 0.55, y - R * 0.24), (x + R * 0.18, y - R * 0.38)], OUT, ew * 1.6)
    else:
        cv.arc(x - R * 0.37, y - R * 0.24, R * 0.2, R * 0.1, 200, 340, OUT, ew * 1.4)
        cv.arc(x + R * 0.37, y - R * 0.24, R * 0.2, R * 0.1, 200, 340, OUT, ew * 1.4)
    for sd in (-1, 1):
        ex, ey = x + sd * R * 0.37, y + R * 0.02
        cv.ell(ex, ey, R * 0.13, R * 0.15, (255, 255, 255), w=ew)
        cv.ell(ex + look * R * 0.06, ey + R * 0.02, R * 0.065, R * 0.08, OUT, w=0)
    cv.arc(x + R * 0.02, y + R * 0.2, R * 0.08, R * 0.12, 100, 280, OUT, ew)
    oy = R * (0.03 + 0.2 * m)
    cv.ell(x, y + R * 0.56, R * (0.2 + 0.05 * m), oy, (90, 20, 30), w=ew)
    if sweat > 0:
        sx, sy = x + R * 0.95, y - R * 0.55 + sweat * R * 0.5
        cv.poly([(sx, sy - R * 0.2), (sx + R * 0.1, sy), (sx, sy + R * 0.08), (sx - R * 0.1, sy)], (150, 210, 255), w=ew)

def boy(cv, x, y, R, t, m=0.0, brow="calm", look=0.0, glass=True, point=0.0):
    """Детектив: тот же мальчик, что на референсе (колючие каштановые волосы, зелёная кофта)."""
    tw, ty0 = R * 1.5, y + R * 0.85
    # рука с лупой (правая) / указывающая
    sx, sy = x + tw * 0.85, ty0 + R * 0.4
    a = math.radians(-80 + 45 * point + 4 * math.sin(t * 3))
    ex, ey = sx + math.cos(a) * R * 1.5, sy + math.sin(a) * R * 1.5
    cv.line([(sx, sy), (ex, ey)], OUT, R * 0.46 + 2 * LW); cv.line([(sx, sy), (ex, ey)], GREEN, R * 0.46)
    cv.ell(ex, ey, R * 0.24, R * 0.24, SKIN)
    if glass and point < 0.5:
        gx, gy = ex + R * 0.35, ey - R * 0.55
        cv.line([(ex, ey), (gx, gy)], (96, 60, 30), R * 0.14)
        cv.ell(gx + R * 0.25, gy - R * 0.38, R * 0.42, R * 0.42, (190, 225, 245), w=LW * 1.4)
        cv.arc(gx + R * 0.15, gy - R * 0.48, R * 0.25, R * 0.25, 200, 260, (255, 255, 255), 6)
    # туловище
    cv.rect(x - tw, ty0, x + tw, ty0 + R * 2.2, GREEN, r=R * 0.7)
    cv.ell(x, ty0 + 4, R * 0.5, R * 0.2, (60, 128, 60))
    head_common(cv, x, y, R, m)
    pts = [(x - R, y - R * .05), (x - R * .98, y - R * .7), (x - R * .5, y - R * 1.05), (x - R * .15, y - R * 1.6), (x + R * .05, y - R * 1.05),
           (x + R * .35, y - R * 1.55), (x + R * .45, y - R), (x + R * .95, y - R * .75), (x + R, y - R * .05), (x + R * .8, y - R * .4),
           (x + R * .55, y - R * .32), (x + R * .35, y - R * .55), (x + R * .1, y - R * .35), (x - R * .12, y - R * .58), (x - R * .35, y - R * .36),
           (x - R * .6, y - R * .55), (x - R * .8, y - R * .3)]
    cv.poly(pts, HAIR)
    face(cv, x, y, R, m, brow, look)

def guard(cv, x, y, R, t, m=0.0, brow="calm", look=0.0, sweat=0.0, arms=0.0):
    tw, ty0 = R * 1.85, y + R * 0.85
    for sd in (-1, 1):  # руки: arms=1 — разводит руками
        sx, sy = x + sd * tw * 0.85, ty0 + R * 0.4
        a = math.radians(90 - sd * (15 + 75 * arms + 8 * arms * math.sin(t * 7)))
        ex, ey = sx + math.cos(a) * R * 1.6, sy + math.sin(a) * R * 1.6
        cv.line([(sx, sy), (ex, ey)], OUT, R * 0.55 + 2 * LW); cv.line([(sx, sy), (ex, ey)], NAVY, R * 0.55)
        cv.ell(ex, ey, R * 0.27, R * 0.27, SKIN)
    cv.rect(x - tw, ty0, x + tw, ty0 + R * 2.4, NAVY, r=R * 0.8)
    cv.poly([(x - R * 0.3, ty0), (x + R * 0.3, ty0), (x, ty0 + R * 0.5)], (235, 235, 240), w=LW * 0.7)
    cv.poly([(x - R * 0.09, ty0 + R * 0.1), (x + R * 0.09, ty0 + R * 0.1), (x + R * 0.12, ty0 + R * 0.9), (x, ty0 + R * 1.05), (x - R * 0.12, ty0 + R * 0.9)], (160, 30, 40), w=LW * 0.6)
    cv.poly([(x - tw * 0.6, ty0 + R * 0.55), (x - tw * 0.3, ty0 + R * 0.5), (x - tw * 0.38, ty0 + R * 0.85)], GOLD, w=LW * 0.6)  # жетон
    head_common(cv, x, y, R, m)
    face(cv, x, y, R, m, brow, look, sweat)
    # усы
    cv.poly([(x - R * 0.45, y + R * 0.42), (x, y + R * 0.3), (x + R * 0.45, y + R * 0.42), (x + R * 0.2, y + R * 0.47), (x, y + R * 0.4), (x - R * 0.2, y + R * 0.47)], (70, 50, 40), w=LW * 0.6)
    # фуражка
    cv.poly([(x - R * 1.05, y - R * 0.45), (x + R * 1.05, y - R * 0.45), (x + R * 0.85, y - R * 1.15), (x - R * 0.85, y - R * 1.15)], NAVY)
    cv.rect(x - R * 1.15, y - R * 0.55, x + R * 1.15, y - R * 0.38, (20, 26, 50), r=10)
    cv.ell(x, y - R * 0.82, R * 0.16, R * 0.14, GOLD, w=LW * 0.6)

# ---------------- сцены ----------------
def hall(cv, t, flash, bolt_on):
    cv.rect(-10, -10, W + 10, 1380, WALL, w=0)
    for k in range(9): cv.rect(k * 130 - 10, -10, k * 130 + 50, 1380, WALL2, w=0)
    cv.rect(-10, 1380, W + 10, H + 10, FLOOR, w=0)
    for k in range(-4, 12): cv.line([(k * 160, 1380), (k * 160 - 300, H)], (60, 44, 38), 5)
    window(cv, 90, 260, 470, 900, t, flash, bolt_on)
    # луч света из окна, как на референсе
    beam = Image.new("L", cv.im.size, 0)
    ImageDraw.Draw(beam).polygon([(470 * SS, 260 * SS), (470 * SS, 900 * SS), (900 * SS, 1900 * SS), (1080 * SS, 1500 * SS)], fill=int(26 + 110 * flash))
    cv.im.paste(Image.new("RGB", cv.im.size, (180, 200, 255)), (0, 0), beam); cv.d = ImageDraw.Draw(cv.im)

def S1(cv, t):  # 0 – 7: зал музея, вспышка -> через 1.2 с гром; пустая рама
    T0 = 1.1
    fl = math.exp(-(t - T0) * 7) if t >= T0 else 0.0
    hall(cv, t, fl, True)
    cv.rect(640, 520, 760, 560, (30, 30, 40), w=0)
    frame_pic(cv, 800, 640, 300, 380, True)
    cv.rect(700, 900, 900, 950, (230, 220, 190), w=LW * 0.6, r=6); cv.text(800, 925, "№ 17", 26, OUT)
    # охранник входит справа на «Охранник сказал…»
    tg = at(0, "Охранник")
    k = ease((t - tg + 0.3) / 0.7)
    if k > 0: guard(cv, 1300 - 520 * k, 1120, 120, t, 0, "calm", -1)
    # заголовок
    a = ease((t - 0.2) / 0.5)
    cv.rect(140, 110 - 40 * (1 - a), 940, 220 - 40 * (1 - a), (190, 30, 40), w=LW, r=18)
    cv.text(540, 165 - 40 * (1 - a), "ДЕЛО О ГРОМЕ", 64, (255, 255, 255), stroke=4)
    cv.overlay((255, 255, 255), fl * 0.55)
    return 1.0 + 0.06 * t / 7

def S2(cv, t):  # охранник рассказывает «сначала гром»
    tfl = at(1, "сверкнула")
    fl = math.exp(-(t - tfl) * 6) if t >= tfl else 0.0
    cv.rect(-10, -10, W + 10, H + 10, WALL, w=0)
    window(cv, 120, 200, 960, 900, t, fl, True)
    guard(cv, 540, 1050, 200, t, mouth(t, "Охранник"), "worry" if t > tfl else "calm", 0.5 * math.sin(t * 2), 0, clamp((t - LINES[1]["start"]) / 0.6))
    cv.overlay((255, 255, 255), fl * 0.35)
    # надпись-улика
    if t > at(1, "Я выглянул"):
        cv.rect(80, 300, 1000, 410, (250, 240, 200), w=LW, r=14)
        cv.text(540, 355, "ГРОМ  →  МОЛНИЯ ?", 54, (170, 30, 40))
    return 1.0 + 0.05 * (t - LINES[1]["start"])

def S3(cv, t):  # крупный план детектива
    cv.rect(-10, -10, W + 10, H + 10, (40, 70, 70), w=0)
    for k in range(14): cv.line([(540, 900), (540 + 1600 * math.cos(k * 0.45 + 0.1 * t), 900 + 1600 * math.sin(k * 0.45 + 0.1 * t))], (50, 84, 84), 60)
    boy(cv, 400, 900, 240, t, mouth(t, "Детектив"), "sly", 0.6)
    return 1.0 + 0.04 * (t - LINES[2]["start"])

def S4(cv, t):  # гонка света и звука
    t0 = LINES[3]["start"]
    cv.rect(-10, -10, W + 10, H + 10, NIGHT, w=0)
    cv.rect(-10, 1180, W + 10, H + 10, (26, 40, 34), w=0)
    # туча и молния слева
    for dx, dy, r in ((-60, 0, 120), (60, -30, 140), (170, 10, 110), (-150, 30, 90)):
        cv.ell(250 + dx, 300 + dy, r, r * 0.7, (70, 78, 104), w=0)
    tf = t0 + 0.4
    fl = math.exp(-(t - tf) * 5) if t >= tf else 0.0
    if 0 < t - tf < 0.6: bolt(cv, 260, 360, 800, 9)
    # домик-наблюдатель справа
    hx = 860
    cv.poly([(hx - 140, 1180), (hx - 140, 980), (hx, 860), (hx + 140, 980), (hx + 140, 1180)], (200, 120, 80))
    cv.rect(hx - 50, 1020, hx + 50, 1100, (255, 230, 140) if t > tf + 0.1 else (40, 50, 80))
    # свет: мгновенно
    if t > tf:
        k = clamp((t - tf) / 0.12)
        cv.line([(280, 500), (280 + (hx - 330) * k, 500 + 520 * k)], YEL, 16)
        cv.rect(60, 560, 560, 650, (60, 50, 10), ol=YEL, w=4, r=12)
        cv.text(310, 605, "СВЕТ ≈ 300 000 км/с", 36, YEL)
    # звук: медленные дуги
    tsnd = tf + 3.4
    if t > tf:
        k = clamp((t - tf) / (tsnd - tf))
        for j in range(4):
            r = 140 + (hx - 280) * k - j * 55
            if r > 60: cv.arc(280, 700, r, r, -20, 60, SKY, 10)
        cv.rect(60, 1240, 560, 1330, (14, 30, 54), ol=SKY, w=4, r=12)
        cv.text(310, 1285, "ЗВУК ≈ 0,34 км/с", 36, SKY)
    if t > tsnd:
        a = ease((t - tsnd) / 0.3)
        cv.text(hx, 760 - 30 * a, "БУМ!", 90 * a + 1, (255, 255, 255), stroke=6)
    if t > at(3, "почти") + 0.2:
        cv.text(540, 180, "в 900 000 раз", 76, YEL, stroke=5)
        cv.text(540, 270, "быстрее", 56, (255, 255, 255), stroke=4)
    cv.overlay((255, 255, 255), fl * 0.4)
    return 1.0

def S5(cv, t):  # считаем секунды
    t0 = LINES[4]["start"]
    cv.rect(-10, -10, W + 10, H + 10, (30, 36, 70), w=0)
    tf = t0 + 0.25
    fl = math.exp(-(t - tf) * 6) if t >= tf else 0.0
    if 0 < t - tf < 0.4: bolt(cv, 180, 120, 380, 7, seed=9)
    # секундомер
    cx, cy = 540, 760
    cv.rect(cx - 40, cy - 330, cx + 40, cy - 270, (200, 200, 210))
    cv.ell(cx, cy, 270, 270, (240, 240, 245), w=LW * 1.5)
    cv.ell(cx, cy, 225, 225, (255, 255, 255), w=LW * 0.6)
    tcount_end = at(4, "до грома") + 0.2
    secs = 3 * clamp((t - tf) / max(0.1, tcount_end - tf))
    ang = -90 + 360 * secs / 12
    cv.line([(cx, cy), (cx + 190 * math.cos(math.radians(ang)), cy + 190 * math.sin(math.radians(ang)))], (200, 30, 40), 12)
    cv.ell(cx, cy, 22, 22, OUT, w=0)
    cv.text(cx, cy + 110, f"{min(3, int(secs + 0.0001))} с" if secs < 3 else "3 с", 70, OUT)
    if secs >= 3 or t > tcount_end:
        a = ease((t - tcount_end) / 0.3)
        cv.text(160 + 80 * a, 340, "БУМ!", 64 * a + 1, (255, 255, 255), stroke=5)
    td = at(4, "Это")
    if t > td - 0.6:
        a = ease((t - td + 0.6) / 0.4)
        cv.rect(110, 1150, 970, 1320, (250, 240, 200), w=LW, r=20)
        cv.text(540, 1235, "3 с : 3 = 1 км", 84 * a + 1, (40, 40, 60))
    cv.overlay((255, 255, 255), fl * 0.35)
    return 1.0

def S6(cv, t):  # разоблачение: картина за спиной
    t0 = LINES[5]["start"]
    tr = at(5, "картиной")
    cv.rect(-10, -10, W + 10, H + 10, WALL, w=0)
    cv.rect(-10, 1400, W + 10, H + 10, FLOOR, w=0)
    k = ease((t - tr) / 0.5)
    # картина выглядывает из-за спины охранника
    guard(cv, 640, 900, 150, t, mouth(t, "Охранник"), "worry", -1, clamp((t - t0) / 1.5), 0)
    boy(cv, 200, 1020, 130, t, mouth(t, "Детектив"), "sly", 1, True, clamp((t - t0) / 0.4))
    if k > 0:
        frame_pic(cv, 700 + 160 * k, 1150 - 70 * k, 200, 260, False)
        cv.ell(860, 1080, 190 * k + 1, 175 * k + 1, None, ol=(255, 230, 90), w=10)
        cv.text(840, 1330, "УЛИКА!", 56 * k + 1, (255, 230, 90), stroke=5)
    return 1.0 + 0.08 * ease((t - tr) / 1.2)

def S7(cv, t):  # дело закрыто
    t0 = LINES[6]["start"]
    cv.rect(-10, -10, W + 10, H + 10, (40, 32, 30), w=0)
    cv.rect(140, 360, 940, 1360, (214, 184, 120), w=LW, r=20)
    cv.rect(140, 300, 460, 380, (214, 184, 120), w=LW, r=14)
    cv.text(540, 470, "ДЕЛО № 1", 64, (80, 50, 30))
    cv.text(540, 560, "«Гром после молнии»", 44, (80, 50, 30))
    cv.rect(240, 640, 600, 1000, (240, 240, 240), w=LW * 0.8)
    guard(cv, 420, 780, 80, t, 0, "worry", 0, 1.0, 0)
    cv.text(780, 700, "Свет:", 34, (60, 40, 20)); cv.text(780, 750, "300 000 км/с", 34, (60, 40, 20))
    cv.text(780, 860, "Звук:", 34, (60, 40, 20)); cv.text(780, 910, "340 м/с", 34, (60, 40, 20))
    ts = at(6, "закрыто")
    if t > ts:
        k = clamp((t - ts) / 0.15); s = 1.8 - 0.8 * k
        stamp = Image.new("RGBA", (int(760 * SS), int(220 * SS)), (0, 0, 0, 0)); sd = ImageDraw.Draw(stamp)
        sd.rounded_rectangle([8 * SS, 8 * SS, 752 * SS, 212 * SS], radius=24 * SS, outline=(200, 30, 40, 230), width=14 * SS)
        sd.text((380 * SS, 112 * SS), "ДЕЛО ЗАКРЫТО", font=font(84), fill=(200, 30, 40, 230), anchor="mm")
        stamp = stamp.rotate(-12, expand=True, resample=Image.BICUBIC)
        stamp = stamp.resize((int(stamp.width * s), int(stamp.height * s)), Image.BICUBIC)
        cv.im.paste(stamp, (int(540 * SS - stamp.width / 2), int(1150 * SS - stamp.height / 2)), stamp); cv.d = ImageDraw.Draw(cv.im)
    return 1.0 + 0.03 * (t - t0)

CUTS = [(0, S1), (LINES[1]["start"] - 0.2, S2), (LINES[2]["start"] - 0.2, S3), (LINES[3]["start"] - 0.15, S4),
        (LINES[4]["start"] - 0.2, S5), (LINES[5]["start"] - 0.2, S6), (LINES[6]["start"] - 0.2, S7)]

def subtitle(im, t):
    for s, e, txt in SUBS:
        if s - 0.05 <= t <= e + 0.1:
            d = ImageDraw.Draw(im); f = ImageFont.truetype(FONT_B, 62)
            rows, cur = [], ""
            for w_ in txt.split():
                if cur and d.textlength(cur + " " + w_, font=f) > 930: rows.append(cur); cur = w_
                else: cur = (cur + " " + w_).strip()
            rows.append(cur)
            for k, r in enumerate(rows):
                d.text((W / 2, 1600 + (k - (len(rows) - 1) / 2) * 78), r, font=f, fill="white", anchor="mm",
                       stroke_width=7, stroke_fill=OUT)
            break
    return im

def render(t):
    fn = CUTS[0][1]
    for c0, f in CUTS:
        if t >= c0: fn = f
    cv = Cv(NIGHT)
    z = fn(cv, t) or 1.0
    im = cv.im
    if z != 1.0:
        cw, ch = im.width / z, im.height / z
        im = im.crop((int((im.width - cw) / 2), int((im.height - ch) / 2), int((im.width + cw) / 2), int((im.height + ch) / 2)))
    im = im.resize((W, H), Image.LANCZOS)
    return subtitle(im, t)

def job(i):
    p = f"build/f{i:05d}.png"
    if not os.path.exists(p): render(i / FPS).save(p, compress_level=1)
    return i

if __name__ == "__main__":
    if sys.argv[1] == "frame":
        render(float(sys.argv[2])).save(sys.argv[3])
    else:
        N = int(TOTAL * FPS)
        with Pool(6) as p:
            for k, _ in enumerate(p.imap_unordered(job, range(N), chunksize=8)):
                if k % 150 == 0: print(k, "/", N, flush=True)
        print("frames done")
