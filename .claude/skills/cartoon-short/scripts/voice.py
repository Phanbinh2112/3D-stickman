"""voice.py STORY SCRIPT.txt [--voice am_adam] [--speed 1.12]: one Kokoro clip per line in public/STORY + word timing in src/STORY/timing.json (30 fps)."""
import argparse
import difflib
import json
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[4]
HERE = ROOT / "experiments/cartoon_test"
sys.path.insert(0, str(ROOT / "scripts"))
from common import MODELS_DIR  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("story")
ap.add_argument("script", type=Path)
ap.add_argument("--voice", default="am_adam")
ap.add_argument("--speed", type=float, default=1.12)
arg = ap.parse_args()
SCRIPT = arg.script
VOICE, SPEED, PAUSE, FPS = arg.voice, arg.speed, 0.16, 30
OUT = HERE / "public" / arg.story
(HERE / "src" / arg.story).mkdir(exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)

from faster_whisper import WhisperModel  # noqa: E402
from kokoro_onnx import Kokoro  # noqa: E402

kokoro = Kokoro(str(MODELS_DIR / "kokoro-v1.0.onnx"), str(MODELS_DIR / "voices-v1.0.bin"))
whisper = WhisperModel("base.en", device="cpu", compute_type="int8")
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())

lines = [l.strip() for l in SCRIPT.read_text(encoding="utf-8").splitlines() if l.strip()]
frame, scenes, words = 0, [], []
for i, text in enumerate(lines, 1):
    sid = f"a{i:02d}"
    x, sr = kokoro.create(text, voice=VOICE, speed=SPEED, lang="en-us")
    loud = np.flatnonzero(np.abs(x) > 0.01)      # trim the silence round the clip
    x = x[max(0, loud[0] - int(0.03 * sr)): loud[-1] + int(0.08 * sr)]
    sf.write(str(OUT / f"{sid}.wav"), x, sr)
    dur = len(x) / sr
    x16 = np.interp(np.linspace(0, len(x) - 1, round(dur * 16000)), np.arange(len(x)), x).astype(np.float32)
    heard = [w for s in whisper.transcribe(x16, word_timestamps=True, initial_prompt=text)[0] for w in (s.words or [])]
    # the script supplies the spelling, whisper the times; words it misheard are spread between their neighbours
    toks = text.split()
    at = [None] * len(toks)
    for b in difflib.SequenceMatcher(None, [norm(t) for t in toks], [norm(w.word) for w in heard], autojunk=False).get_matching_blocks():
        for k in range(b.size):
            at[b.a + k] = float(heard[b.b + k].start)
    miss = sum(a is None for a in at)
    known = [(-1e-6, 0.0)] + [(k, a) for k, a in enumerate(at) if a is not None] + [(len(toks), dur)]
    st = np.interp(range(len(toks)), [k for k, _ in known], [a for _, a in known])
    scenes.append({"id": sid, "a": frame})
    for k, t in enumerate(toks):
        e = st[k + 1] if k + 1 < len(toks) else dur
        words.append({"w": t, "s": round(frame / FPS + float(st[k]), 3), "e": round(frame / FPS + float(e), 3), "scene": sid})
    print(f"{sid} {dur:5.2f}s frame {frame:4d} guessed {miss}  {text}")
    frame += round((dur + PAUSE) * FPS)
total = frame + 24
(HERE / "src" / arg.story / "timing.json").write_text(json.dumps({"total": total, "scenes": scenes, "words": words}), encoding="utf-8")
print(f"total {total} frames = {total / FPS:.1f}s, {len(words)} words")
