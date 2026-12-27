"""Synthesised sound effects for the Atlantic letter, timed to src/atlantic/timing.json -> public/atlantic/sfx.wav."""
import json
import wave
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
T = json.loads((HERE / "src/atlantic/timing.json").read_text(encoding="utf-8"))
SR = 48000
out = np.zeros(int(T["total"] / 30 * SR) + 1)
rng = np.random.default_rng(11)
A = {s["id"]: s["a"] for s in T["scenes"]}
A["end"] = T["total"]
W = lambda s, n: round([w for w in T["words"] if w["scene"] == s][n]["s"] * 30)
t = lambda d: np.arange(int(d * SR)) / SR
sweep = lambda f: np.sin(2 * np.pi * np.cumsum(f) / SR)


def add(frame, x, db, fade=0.005):
    x = x / max(1e-9, np.abs(x).max()) * 10 ** (db / 20)
    n = min(len(x) // 2, int(fade * SR))
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    i = max(0, int(frame / 30 * SR))
    j = min(len(out), i + len(x))
    if j > i:
        out[i:j] += x[: j - i]


def band(n, lo, hi):
    s = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(s * np.exp(-((np.log(np.maximum(f, 1)) - np.log((lo * hi) ** 0.5)) / (np.log(hi / lo) / 2)) ** 2), n)


def whoosh(d):
    n = int(d * SR)
    u = np.linspace(0, 1, n)
    return (band(n, 250, 900) * (1 - u) + 0.8 * band(n, 700, 2600) * u) * np.sin(np.pi * u) ** 2


def pop(f0=420, f1=980):
    x = t(0.11)
    return sweep(f0 + (f1 - f0) * (x / 0.11) ** 0.6) * np.exp(-x * 26)


def pluck(f, d=0.9):
    x = t(d)
    return sum(np.sin(2 * np.pi * f * k * x) * np.exp(-x * (4 + 3 * k)) / k ** 1.3 for k in range(1, 7))


def splash(d=0.7):
    x = t(d)
    return band(len(x), 500, 5000) * np.exp(-x * 7) + 0.8 * sweep(420 * np.exp(-x * 9) + 70) * np.exp(-x * 9)


def thud(f=90):
    x = t(0.25)
    return np.sin(2 * np.pi * f * x) * np.exp(-x * 20) + 0.4 * band(len(x), 150, 1200) * np.exp(-x * 45)


def gull():
    x = t(0.42)
    f = 1350 + 500 * np.sin(np.pi * x / 0.42) - 250 * x / 0.42
    return (sweep(f) + 0.5 * sweep(2 * f)) * np.sin(np.pi * x / 0.42) ** 0.7


def sea(a, b, db, lo=250, hi=1900):
    x = t((b - a) / 30)
    add(a, band(len(x), lo, hi) * (0.55 + 0.45 * np.sin(2 * np.pi * x / 3.3) ** 2), db, 0.12)


# beds
for a, b, db in (("a01", "a05", -31), ("a05", "a06", -34), ("a10", "a14", -31), ("a15", "end", -31)):
    sea(A[a], A[b], db)
sea(A["a06"], A["a08"], -22, 180, 1300)
x = t((A["a08"] - A["a06"]) / 30)
add(A["a06"], band(len(x), 2500, 9000), -31, 0.1)                       # rain
x = t((A["a10"] - A["a08"]) / 30)
crackle = band(len(x), 900, 5000) * (rng.random(len(x) // 900 + 1).repeat(900)[: len(x)] > 0.93)
add(A["a08"], crackle, -33, 0.1)                                        # hearth
for f in (A["a01"] + 60, A["a02"] + 20, A["a03"] + 90, A["a03"] + 104, A["a12"] + 12, A["a16"] + 40, A["a18"] + 8, A["a20"] + 26):
    add(f, gull(), -30)

th = W("a01", 8)
add(th - 14, whoosh(0.3), -26)
add(th, whoosh(0.8), -17)
add(th + 26, splash(), -15)
add(W("a02", 5), sweep(700 + 260 * np.sin(2 * np.pi * 5 * t(0.7))) * np.exp(-t(0.7) * 2), -25)   # cuckoo wobble
add(W("a03", 6), whoosh(1.5), -16)
add(W("a03", 11) + 4, pop(), -19)
for n in (1, 4, 7):
    add(W("a04", n) + 4, thud(), -11)
j = W("a05", 5) - 8
for k in range(7):
    add(j + 2.6 * k, band(2400, 1500, 6000) * np.exp(-np.arange(2400) / 500), -22)
x = t(1.3)
add(j + 12, band(len(x), 350, 900) * np.sin(np.pi * x / 1.3), -23)      # cold wind
for f in (A["a06"] + 8, A["a06"] + 66):
    x = t(1.7)
    add(f, band(len(x), 40, 300) * np.exp(-x * 2.2) * (1 + 0.5 * np.sin(2 * np.pi * 7 * x)), -10)
for k in range(3):
    add(W("a06", 10) + k * 1.5, pluck((392, 494, 587)[k], 0.7), -21)
for k in range(9):
    add(A["a07"] + k * 3.2, pop(300 + 45 * k, 620 + 60 * k), -23)
x = t(0.8)
add(W("a07", 6), sweep(330 * 2 ** (-1.3 * x / 0.8)) * np.exp(-x * 2), -19)   # deflating slide
for k in range(5):
    add(A["a08"] + 6 + k * 16, pluck((1900, 2300)[k % 2], 0.15), -31)   # cutlery
add(W("a09", 7) - 6, whoosh(0.5), -23)
x = t(1.0)
add(W("a09", 9), (np.sin(2 * np.pi * 65 * x) + 0.6 * np.sin(2 * np.pi * 98 * x)) * np.exp(-x * 3), -14)
for k in range(5):
    add(A["a10"] + 3 + k * 7.5, thud(120), -25)
for k, q in enumerate((523, 659, 784, 1046)):
    add(W("a10", 11) + 2 + k * 1.6, pluck(q), -21)
for n, p in ((5, (300, 700)), (9, (420, 980)), (13, (600, 1300)), (15, (250, 900))):
    add(W("a11", n) - 3, pop(*p), -16)
add(A["a12"], splash(0.5), -21)
for f in (W("a13", 4), W("a13", 4) + 9):
    add(f, splash(0.35), -26)
x = t(0.24)
for k in (0, 9):
    add(W("a13", 7) + k, sweep(330 + 90 * np.sin(np.pi * x / 0.24)) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 55 * x))) * np.sin(np.pi * x / 0.24), -25)   # seals
x = t(1.2)
add(W("a13", 11), sweep(130 + 70 * np.sin(np.pi * x / 1.2)) * np.sin(np.pi * x / 1.2), -14)
add(W("a13", 11), splash(1.0), -20)
add(W("a13", 12), pop(), -19)
add(W("a14", 10), whoosh(2.0), -19)
add(W("a15", 6) - 7, splash(0.9), -18)
for k in (0, 5):
    add(W("a15", 9) - 2 + k, pluck(1568, 0.9), -19)                      # postman's bell
add(W("a16", 6) + 3, splash(0.6), -22)
add(W("a16", 12) + 6, pop(200, 900), -17)                               # cork
x = t(1.5)
horn = sum(np.sign(np.sin(2 * np.pi * q * x)) * 0.5 + np.sin(2 * np.pi * q * x) for q in (147, 185)) * np.minimum(1, x * 14)
kern = np.ones(40) / 40
add(W("a17", 6), np.convolve(horn, kern, "same"), -17, 0.08)
for k, q in enumerate((392, 523, 659, 784)):
    add(A["a18"] + k * 2.5, pluck(q, 1.1), -18)
x = t(0.5)
add(W("a19", 4) + 7, sweep(520 * 2 ** (-x / 0.5)) * np.exp(-x * 3), -20)
for k in range(9):
    add(A["a20"] + k * 5.2, whoosh(0.3), -27)
    add(A["a20"] + 14 + k * 5.2, splash(0.3), -26)
add(W("a20", 8), pluck(784, 1.2) + pluck(1046, 1.2), -17)

peak = np.abs(out).max()
pcm = (np.clip(out, -1, 1) * 32767).astype("<i2")
with wave.open(str(HERE / "public/atlantic/sfx.wav"), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print(f"sfx.wav {len(out) / SR:.2f}s, peak {20 * np.log10(peak):.1f} dBFS")
