"""finish.py VIDEO.mp4 TIMING.json [--check-only]
Raise the sound to about -14 LUFS (picture copied untouched), then look for black, frozen and glitchy frames."""
import json
import os
import re
import subprocess
import sys

import numpy as np

video, timing = sys.argv[1], sys.argv[2]
ff = lambda *a: subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *a], stderr=subprocess.PIPE, text=True, errors="replace")


def loudness():
    log = ff("-i", video, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
    log = log[log.rfind("Summary:"):]
    return float(re.search(r"I:\s+(-?[\d.]+)", log)[1]), float(re.search(r"Peak:\s+(-?[\d.]+)", log)[1])


lufs, peak = loudness()
print(f"sound {lufs} LUFS, peak {peak} dB")
if "--check-only" not in sys.argv and lufs < -15:
    tmp = video + ".tmp.mp4"
    r = ff("-y", "-i", video, "-c:v", "copy", "-af", f"volume={-14 - lufs:.1f}dB,alimiter=limit=0.8:attack=3:release=60:level=false",
           "-ar", "48000", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", tmp)
    if r.returncode:
        sys.exit("could not change the sound:\n" + r.stderr[-800:])
    os.replace(tmp, video)
    print("raised to %s LUFS, peak %s dB" % loudness())

log = ff("-i", video, "-an", "-vf", "scale=270:-2,blackdetect=d=0.03:pix_th=0.1,freezedetect=n=0.0005:d=0.4", "-f", "null", "-").stderr
print("\n".join(l for l in log.splitlines() if re.search(r"black_start|freeze_(start|dur)", l)) or "no black or frozen sections")

T = json.load(open(timing, encoding="utf-8"))
cuts = {s["a"] for s in T["scenes"]}
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-vf", "scale=135:240", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], capture_output=True).stdout
x = np.frombuffer(raw, np.uint8).reshape(-1, 240, 135, 3).astype(np.int16)
print("frames", len(x), "expected", T["total"], "OK" if len(x) == T["total"] else "MISMATCH")
d = np.abs(x[1:] - x[:-1]).mean((1, 2, 3))
d2 = np.abs(x[2:] - x[:-2]).mean((1, 2, 3))
where = lambda f: next(s["id"] for s in reversed(T["scenes"]) if f >= s["a"])
odd = [i + 1 for i in range(len(d2)) if min(d[i], d[i + 1]) > 10 and d2[i] < 0.6 * min(d[i], d[i + 1])]
print("one-frame flickers to look at:", [(f, where(f)) for f in odd] or "none")
print("sudden jumps away from cuts:", [(i + 1, where(i + 1)) for i, v in enumerate(d) if v > 22 and i + 1 not in cuts] or "none")
