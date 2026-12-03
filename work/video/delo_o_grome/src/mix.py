"""Звук: голос + дождь + гром (всегда ПОСЛЕ вспышки, как в жизни) + удар печати -> build/mix.wav; затем mp4."""
import subprocess, wave
import numpy as np
import render as R

SR = 48000
rng = np.random.default_rng(7)
N = int(R.TOTAL * SR)

def load(p):
    with wave.open(p) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        if w.getnchannels() == 2: a = a.reshape(-1, 2).mean(1)
        assert w.getframerate() == SR
    return a

def lowpass(x, k):
    return np.convolve(x, np.ones(k) / k, mode="same")

vo = np.zeros(N, np.float32); v = load("audio/vo.wav"); vo[:min(N, len(v))] = v[:N]

# дождь: шум с фильтрацией, тихо, чуть «дышит»
rain = lowpass(rng.standard_normal(N).astype(np.float32), 6) - lowpass(rng.standard_normal(N).astype(np.float32), 400)
rain *= 0.05 * (1 + 0.2 * np.sin(np.arange(N) / SR * 0.7))

def thunder(at, dur=2.6, gain=0.6):
    n = int(dur * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n).astype(np.float32)
    x = lowpass(lowpass(x, 60), 30)                         # глухой рокот
    crack = lowpass(rng.standard_normal(n).astype(np.float32), 4) * np.exp(-t * 18) * 0.4
    env = (1 - np.exp(-t * 30)) * np.exp(-t * 1.6) * (1 + 0.5 * np.sin(t * 9) ** 2)
    y = (x / (np.abs(x).max() + 1e-9) * env + crack) * gain
    i = int(at * SR); e = min(N, i + n)
    if i < N: fx[i:e] += y[:e - i]

def thud(at, gain=0.7):
    n = int(0.35 * SR); t = np.arange(n) / SR
    y = (np.sin(2 * np.pi * 70 * t) * np.exp(-t * 14) + lowpass(rng.standard_normal(n), 8) * np.exp(-t * 40) * 0.5) * gain
    i = int(at * SR); e = min(N, i + n); fx[i:e] += y[:e - i]

fx = np.zeros(N, np.float32)
L = R.LINES
thunder(1.1 + 1.2, gain=0.55)                                   # S1: вспышка 1.1 -> гром позже
thunder(R.at(1, "сверкнула") + 1.0, dur=2.0, gain=0.35)          # S2
thunder(L[3]["start"] + 0.4 + 3.4, dur=1.6, gain=0.5)            # S4: звук догнал домик
thunder(R.at(4, "до грома") + 0.2, dur=1.5, gain=0.4)            # S5: «бум» после счёта до трёх
thud(R.at(6, "закрыто"))                                         # печать

# голос важнее: приглушаем фон под речью
duck = np.ones(N, np.float32)
for ln in L:
    duck[int(ln["start"] * SR):int(ln["end"] * SR)] = 0.45
duck = lowpass(duck, 4800)
mix = vo + (rain + fx) * duck
mix = np.clip(mix / max(1.0, np.abs(mix).max() / 0.95), -1, 1)
with wave.open("build/mix.raw.wav", "w") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "build/mix.raw.wav", "-af", "loudnorm=I=-15:TP=-1.5:LRA=11",
                "-ar", "48000", "build/mix.wav"], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(R.FPS), "-i", "build/f%05d.png", "-i", "build/mix.wav",
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-preset", "medium", "-c:a", "aac", "-b:a", "192k",
                "-shortest", "-movflags", "+faststart", "delo_o_grome.mp4"], check=True)
print("delo_o_grome.mp4")
