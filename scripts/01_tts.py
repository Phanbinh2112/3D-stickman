"""
Stage 1: Local TTS generator.
Prefers Kokoro ONNX (if installed + model files in assets/models/),
and falls back cleanly to Windows built-in System.Speech local TTS.

Usage:
  py -3.12 scripts/01_tts.py <slug> [--scene s02] [--engine auto|kokoro|sapi]
"""

import argparse
import subprocess
import sys
from pathlib import Path

from common import MODELS_DIR, load_json, project_dir, wav_duration


def try_kokoro_tts(text: str, out_wav: Path, voice: str, speed: float) -> bool:
    onnx_path = MODELS_DIR / "kokoro-v1.0.onnx"
    voices_path = MODELS_DIR / "voices-v1.0.bin"
    if not (onnx_path.exists() and voices_path.exists()):
        return False
    try:
        import soundfile as sf
        from kokoro_onnx import Kokoro
    except ImportError:
        return False

    kokoro = Kokoro(str(onnx_path), str(voices_path))
    samples, sample_rate = kokoro.create(text, voice=voice, speed=speed, lang="en-us")
    sf.write(str(out_wav), samples, sample_rate)
    return True


def sapi_tts(text: str, out_wav: Path, speed: float = 1.0) -> None:
    # Map speech_speed (~0.8..1.3) to SAPI Rate (-3..3)
    rate = max(-5, min(5, round((speed - 1.0) * 10)))
    safe_text = text.replace("'", "''")
    safe_out = str(out_wav).replace("'", "''")
    ps_cmd = (
        "Add-Type -AssemblyName System.Speech; "
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        f"$s.Rate = {rate}; "
        f"$s.SetOutputToWaveFile('{safe_out}'); "
        f"$s.Speak('{safe_text}'); "
        "$s.Dispose();"
    )
    res = subprocess.run(
        ["powershell", "-NoProfile", "-Command", ps_cmd],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        raise RuntimeError(f"Windows SAPI TTS failed: {res.stderr.strip()}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("slug")
    parser.add_argument("--scene", help="Re-generate only a specific scene id")
    parser.add_argument("--engine", choices=["auto", "kokoro", "sapi"], default="auto")
    args = parser.parse_args()

    pdir = project_dir(args.slug)
    sb_path = pdir / "storyboard.json"
    if not sb_path.exists():
        print(f"ERROR: Missing storyboard: {sb_path}", file=sys.stderr)
        sys.exit(1)

    sb = load_json(sb_path)
    proj = sb["project"]
    voice = proj.get("voice", "am_adam")
    speed = float(proj.get("speech_speed", 1.05))
    audio_dir = pdir / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)

    use_kokoro = False
    if args.engine in ("auto", "kokoro"):
        onnx_ok = (MODELS_DIR / "kokoro-v1.0.onnx").exists() and (MODELS_DIR / "voices-v1.0.bin").exists()
        if onnx_ok:
            try:
                import kokoro_onnx  # noqa: F401
                import soundfile  # noqa: F401
                use_kokoro = True
            except ImportError:
                pass
        if args.engine == "kokoro" and not use_kokoro:
            print("ERROR: Kokoro requested but kokoro-onnx/soundfile or model files missing.", file=sys.stderr)
            sys.exit(1)

    engine_name = "kokoro-onnx" if use_kokoro else "windows-sapi"
    print(f"[tts] Using local engine: {engine_name}")

    for sc in sb["scenes"]:
        sid = sc["id"]
        if args.scene and sid != args.scene:
            continue
        text = sc["narration"].strip()
        out_wav = audio_dir / f"{sid}.wav"
        if use_kokoro:
            ok = try_kokoro_tts(text, out_wav, voice, speed)
            if not ok:
                sapi_tts(text, out_wav, speed)
        else:
            sapi_tts(text, out_wav, speed)
        dur = wav_duration(out_wav)
        print(f"  - {sid}: {dur:.2f}s -> {out_wav.name}")

    print("[tts] Done! Listen to the clips in projects/" + args.slug + "/audio/ before moving on.")


if __name__ == "__main__":
    main()
