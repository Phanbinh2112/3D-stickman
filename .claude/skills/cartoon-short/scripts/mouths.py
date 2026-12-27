"""mouths.py STORY: talking-mouth track for every spoken frame.
Reads src/STORY/timing.json and public/STORY/<line>.wav, writes src/STORY/mouth.json {frame: [open, wide, teeth, accent]}.
Recipe adapted from the Rick kit's rig/lipsync.py: vowel shapes per syllable, opened by the voice's own loudness."""
import json
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parents[4] / "experiments/cartoon_test"
FPS = 30
VOWELS = {"a": (.88, 1.05, .7), "o": (.7, .6, .35), "u": (.46, .48, .2), "e": (.56, 1.25, 1.), "i": (.44, 1.2, 1.), "y": (.44, 1.15, 1.)}


def syllables(word):
    """'crazy' -> [('cr', 'a'), ('z', 'y')]; a silent final e is dropped"""
    w = re.sub(r"[^a-z]", "", word.lower())
    out = [(m[1], m[2]) for m in re.finditer(r"(^y?[^aeiouy]*|[^aeiouy]*)([aeiouy]+)", w)]
    if len(out) > 1 and out[-1][1] == "e" and w.endswith("e"):
        out.pop()
    return out or [(w, "a")]


def main(story):
    T = json.loads((HERE / "src" / story / "timing.json").read_text(encoding="utf-8"))
    env = np.zeros(T["total"] + 2)
    for s in T["scenes"]:                                   # loudness of the voice on every frame
        x, sr = sf.read(HERE / "public" / story / f"{s['id']}.wav", dtype="float32", always_2d=True)
        x = x.mean(1)
        for k in range(int(len(x) / sr * FPS) + 1):
            seg = x[max(0, int((k - .5) / FPS * sr)): int((k + 1.5) / FPS * sr)]
            if len(seg) and s["a"] + k < len(env):
                env[s["a"] + k] = np.sqrt(np.mean(seg ** 2))
    track = {}
    for w in T["words"]:
        sy, keys, peaks = syllables(w["w"]), [], []
        d = max(.05, w["e"] - w["s"]) / len(sy)
        for k, (on, v) in enumerate(sy):
            t, (o, wi, te) = w["s"] + k * d, VOWELS[v[0]]
            keys.append((t, 0, .85, 0) if re.search("[mbp]", on) else (t, .1, 1, 1) if re.search("[fv]", on) else (t, .22 * o, wi, te))
            keys += [(t + .42 * d, o, wi, te), (t + .9 * d, .28 * o, wi * .95, te)]
        peaks = w["s"] + .42 * d
        keys = np.array(keys, float)
        fr = range(round(w["s"] * FPS), max(round(w["s"] * FPS) + 1, round(w["e"] * FPS)))
        top = max(1e-6, max(env[f] for f in fr if f < len(env)))
        for f in fr:
            ts = f / FPS + np.array([-.3, 0, .3]) / FPS
            o, wi, te = (float(np.interp(ts, keys[:, 0], keys[:, j]).mean()) for j in (1, 2, 3))
            loud = min(1, env[f] / top)
            o *= (.45 + .75 * loud) * min(1, loud / .12)     # shut in the silent tail of a word
            track[f] = [round(min(1, o), 3), round(wi, 3), round(te, 3), round(float(np.exp(-((f / FPS - peaks) / .07) ** 2)), 3)]
    out = HERE / "src" / story / "mouth.json"
    out.write_text(json.dumps(track, separators=(",", ":")), encoding="utf-8")
    o = np.array([v[0] for v in track.values()])
    print(f"{len(track)} talking frames of {T['total']}, open {o.min():.2f}-{o.max():.2f}, shut or nearly shut on {(o < .12).mean():.0%} -> {out}")


if __name__ == "__main__":
    main(sys.argv[1])
