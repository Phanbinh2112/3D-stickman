"""measure.py VIDEO.mp4 TIMING.json: compare a Short with the ranges measured on 31 successful cartoon Shorts, and find jerky camera moves.
Targets are guides from one channel, not proof of what gets views. Changes nothing."""
import json
import subprocess
import sys

import cv2
import numpy as np

video, T = sys.argv[1], json.load(open(sys.argv[2], encoding="utf-8"))
FPS, W, H = 30, 135, 240
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-vf", f"scale={W}:{H}", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
where = lambda f: next(s["id"] for s in reversed(T["scenes"]) if f >= s["a"])

# new framings: tiny frames 0.2 s apart that differ a lot more than their neighbours (kit's cuts.py)
s = np.stack([cv2.resize(f, (18, 32), interpolation=cv2.INTER_AREA) for f in x[::3]]).astype(np.int16)
d = np.r_[0, 0, np.abs(s[2:] - s[:-2]).mean((1, 2, 3))]
marks = []
for i in range(2, len(d)):
    if d[i] < 14 or d[i] < d[max(0, i - 6):i + 7].max():
        continue
    near = np.r_[d[max(2, i - 15):max(2, i - 6)], d[i + 7:i + 16]]
    if d[i] > 1.8 * max(np.median(near) if len(near) else 0, 4) and (not marks or (i - 1) / 10 - marks[-1] > .6):
        marks.append((i - 1) / 10)
dur = len(x) / FPS
edges = np.array([0, *marks, dur])
hold = np.diff(edges)

hsv = np.stack([cv2.cvtColor(cv2.resize(f, (90, 160)), cv2.COLOR_RGB2HSV) for f in x[::FPS]])
n, last = len(T["words"]), T["words"][-1]["e"]
rows = [("length, s", dur, 55, 66), ("words", n, 200, 245), ("words per second", n / last, 3.6, 3.8),
        ("words in first 3 s", sum(w["s"] < 3 for w in T["words"]), 11, 13), ("speech starts, s", T["words"][0]["s"], 0, .1),
        ("picture after last word, s", dur - last, .4, 1.05), ("new framings per minute", len(marks) / dur * 60, 20, 28),
        ("middle framing length, s", float(np.median(hold)), 1.8, 2.5), ("longest framing, s", hold.max(), 0, 6),
        ("brightness 0-255", hsv[..., 2].mean(), 130, 170), ("colour strength 0-255", hsv[..., 1].mean(), 95, 130)]
for name, v, a, b in rows:
    print(f"{'ok  ' if a <= round(v, 2) <= b else 'LOOK'} {name:28s}{v:8.2f}   guide {a}-{b}")
print("framings over 4 s:", [(f"{a:.1f}-{b:.1f}s", where(int(a * FPS))) for a, b in zip(edges, edges[1:]) if b - a > 4] or "none")

# camera: middle value of the picture's movement, in frame widths a second
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_ULTRAFAST)
g = [cv2.cvtColor(f, cv2.COLOR_RGB2GRAY) for f in x]
v = np.array([np.median(dis.calc(a, b, None).reshape(-1, 2), 0) for a, b in zip(g, g[1:])]) * FPS / W
jump = np.abs(x[1:].astype(np.int16) - x[:-1]).mean((1, 2, 3))
cut = np.zeros(len(v), bool)
for f in [c["a"] for c in T["scenes"][1:]] + list(np.flatnonzero(jump > 22) + 1):
    cut[max(0, f - 2):f + 2] = True
sp = np.linalg.norm(v, axis=1)
sm = np.array([np.median(sp[max(0, i - 1):i + 2]) for i in range(len(sp))])
ok = ~cut


def runs(mask):
    out = []
    for i in np.flatnonzero(mask):
        if out and i - out[-1][1] <= 4:
            out[-1][1] = i
        else:
            out.append([i, i])
    return [(f"{a / FPS:.2f}s", where(a)) for a, _ in out]


print(f"camera speed: middle {np.median(sm[ok]):.2f}, fast moments {np.percentile(sm[ok], 90):.2f} (guide 0.04-0.08 and about 0.44)")
pair = np.r_[False, ok[1:] & ok[:-1]]
print("dead stops or starts to look at:", runs(pair & (((np.r_[0, sm[:-1]] >= .15) & (sm < .05)) | ((np.r_[0, sm[:-1]] < .05) & (sm >= .15)))) or "none")
print("too fast to follow (over 1.0):", runs(ok & (sm > 1.0)) or "none")
