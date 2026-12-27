"""Synthesized sound effects for the Short, timed to src/timing.json -> public/sfx.wav (48 kHz mono)."""
import json
import wave
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
T = json.loads((HERE / "src" / "timing.json").read_text(encoding="ascii"))
SR = 48000
out = np.zeros(int(T["total"] / 30 * SR) + 1)
rng = np.random.default_rng(7)
start = {s["id"]: s["a"] for s in T["scenes"]}


def word(scene, n):
    return round([w for w in T["words"] if w["scene"] == scene][n]["s"] * 30)


def t(d):
    return np.arange(int(d * SR)) / SR


def add(frame, x, db):
    """Mix x in at a frame, with its peak at `db` dBFS and soft edges."""
    x = x / max(1e-9, np.abs(x).max()) * 10 ** (db / 20)
    n = min(len(x) // 2, 240)
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    i = int(frame / 30 * SR)
    j = min(len(out), i + len(x))
    if j > i:
        out[i:j] += x[: j - i]


def sweep(f):
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def band(n, lo, hi):
    """White noise limited to lo..hi Hz."""
    s = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    s *= np.exp(-((np.log(np.maximum(f, 1)) - np.log((lo * hi) ** 0.5)) / (np.log(hi / lo) / 2)) ** 2)
    return np.fft.irfft(s, n)


def whoosh(d):
    x, u = t(d), np.linspace(0, 1, int(d * SR))
    k = np.sin(np.pi * u) ** 2
    return (band(len(x), 250, 900) * (1 - u) + 0.8 * band(len(x), 700, 2600) * u) * k


def pop(f0=420, f1=980):
    x = t(0.11)
    return sweep(f0 + (f1 - f0) * (x / 0.11) ** 0.6) * np.exp(-x * 26)


def pluck(f, d=0.9):
    x = t(d)
    return sum(np.sin(2 * np.pi * f * k * x) * np.exp(-x * (4 + 3 * k)) / k ** 1.3 for k in range(1, 7))


def chirp():
    x = t(0.34)
    return np.sin(2 * np.pi * 4300 * x) * (np.sin(2 * np.pi * 26 * x) > 0) * np.sin(np.pi * x / 0.34)


# 1-2: the wave, the reveal, the realisation
add(word("s01", 5) - 8, whoosh(0.3), -24)
add(start["s02"] + 11, whoosh(0.95), -17)
x = t(0.62)
add(word("s02", 7), sweep(430 * 2 ** (-1.5 * x / 0.62) * (1 + 0.03 * np.sin(2 * np.pi * 9 * x))) * np.exp(-x * 2.4), -17)

# 3: rubbery stretch, awkward cricket
add(start["s03"], whoosh(0.28), -23)
for f, d in ((start["s03"] + 13, 0.5), (word("s03", 6), 0.6)):
    x = t(d)
    squeak = sweep(300 + 420 * (x / d) ** 1.5 + 25 * np.sin(2 * np.pi * 31 * x))
    add(f, squeak * (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * (34 + 20 * x / d) * x))) * np.sin(np.pi * x / d), -25)
add(word("s03", 8) + 9, chirp(), -29)

# 4: panicked footsteps, lamp post, dizzy birds
add(start["s04"], whoosh(0.35), -20)
hit = start["s04"] + (word("s04", 8) - start["s04"])
f = start["s04"] + 2.5
while f < hit - 2:
    x = t(0.09)
    add(f, band(len(x), 120, 900) * np.exp(-x * 55) + 0.8 * np.sin(2 * np.pi * 95 * x) * np.exp(-x * 45), -20)
    f += np.pi / 0.62
x = t(1.1)
clang = sum(a * np.sin(2 * np.pi * q * x) * np.exp(-x * k) for q, a, k in ((311, 1, 5), (742, 0.7, 6), (1190, 0.5, 8), (1873, 0.3, 11)))
add(hit, clang + 1.6 * np.sin(2 * np.pi * 88 * x) * np.exp(-x * 22), -10)
for k in range(3):
    x = t(0.13)
    add(hit + 11 + k * 5, sweep(2500 + 900 * np.sin(np.pi * x / 0.13) + 200 * k) * np.sin(np.pi * x / 0.13), -27)

# 5: crickets, thought bubble, dramatic low note
f = start["s05"] + 4
while f < start["s06"] - 10:
    add(f, chirp(), -33)
    f += 17
add(word("s05", 3) - 3, pop(), -17)
x = t(0.9)
add(word("s05", 8), (np.sin(2 * np.pi * 65 * x) + 0.6 * np.sin(2 * np.pi * 98 * x) + 0.3 * np.sin(2 * np.pi * 130 * x)) * np.exp(-x * 3.2), -13)

# 6-7: surf, a sunny strum, name-tag ding, shades sliding down
d = (T["total"] - start["s06"]) / 30
x = t(d)
add(start["s06"], band(len(x), 300, 2200) * (0.45 + 0.55 * np.sin(np.pi * x / 2.1) ** 2), -30)
for k, q in enumerate((261.6, 329.6, 392.0, 523.3)):
    add(start["s06"] + 1 + k * 1.2, pluck(q), -22)
add(word("s06", 7) - 5, whoosh(0.4), -22)
add(word("s06", 8), pluck(1046.5, 0.8) + 0.6 * pluck(1568, 0.8), -21)
x = t(0.3)
add(word("s07", 2), sweep(1250 - 800 * x / 0.3) * np.sin(np.pi * x / 0.3) ** 0.5, -23)
add(word("s07", 5), whoosh(0.32), -24)

peak = np.abs(out).max()
pcm = (np.clip(out, -1, 1) * 32767).astype("<i2")
with wave.open(str(HERE / "public" / "sfx.wav"), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print(f"sfx.wav {len(out) / SR:.2f}s, peak {20 * np.log10(peak):.1f} dBFS")
