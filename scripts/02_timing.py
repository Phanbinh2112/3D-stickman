"""
Stage 2: Build timeline.json + YouTube Shorts captions.ass from audio/*.wav.
Uses faster-whisper for exact word-level timestamps if installed, otherwise
falls back to proportional word timing inside each scene's real WAV duration.

Usage:
  py -3.12 scripts/02_timing.py <slug>
"""

import argparse
import re
import sys
from pathlib import Path

from common import load_json, project_dir, save_json, wav_duration


def fmt_ass_time(seconds: float) -> str:
    seconds = max(0.0, seconds)
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = seconds % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def load_wav_16k_mono(wav_path: Path):
    """Load WAV as 16kHz mono float32 numpy array without going through PyAV."""
    import numpy as np
    import soundfile as sf

    audio, sr = sf.read(str(wav_path), dtype="float32")
    if audio.ndim > 1:
        audio = audio.mean(axis=1)
    if sr != 16000 and len(audio) > 0:
        new_len = max(1, round(len(audio) * 16000 / float(sr)))
        audio = np.interp(
            np.linspace(0, len(audio) - 1, new_len),
            np.arange(len(audio)),
            audio,
        ).astype(np.float32)
    return audio


def whisper_word_timestamps(wav_path: Path, model_obj):
    try:
        audio_input = load_wav_16k_mono(wav_path)
    except Exception:
        audio_input = str(wav_path)
    segments, _ = model_obj.transcribe(audio_input, word_timestamps=True, vad_filter=False)
    words = []
    for seg in segments:
        for w in (seg.words or []):
            token = w.word.strip()
            if token:
                words.append({"word": token, "start": float(w.start), "end": float(w.end)})
    return words


def fallback_word_timestamps(text: str, duration: float):
    tokens = [t for t in re.split(r"\s+", text.strip()) if t]
    if not tokens:
        return []
    weights = [max(2, len(re.sub(r"[^a-zA-Z0-9]", "", t))) for t in tokens]
    total_w = float(sum(weights))
    # Leave a tiny tail pad so captions finish right with the audio
    usable = max(0.2, duration - 0.05)
    t = 0.0
    words = []
    for tok, w in zip(tokens, weights):
        dt = usable * (w / total_w)
        words.append({"word": tok, "start": t, "end": t + dt})
        t += dt
    return words


def rgb_to_ass_bgr(rgb):
    r = int(max(0, min(255, round(rgb[0] * 255))))
    g = int(max(0, min(255, round(rgb[1] * 255))))
    b = int(max(0, min(255, round(rgb[2] * 255))))
    return f"&H00{b:02X}{g:02X}{r:02X}"


def write_ass(out_ass: Path, words_timeline: list, width: int, height: int, accent_rgb):
    accent_bgr = rgb_to_ass_bgr(accent_rgb)
    margin_v = int(height * 0.16)
    font_size = int(height * 0.044)
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Shorts,Arial Black,{font_size},&H00FFFFFF,{accent_bgr},&H00000000,&H64000000,-1,0,0,0,100,100,1,0,1,6,2,2,80,80,{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    # Group words into crisp 3-word Shorts chunks with active-word highlight
    events = []
    chunk_size = 3
    for i in range(0, len(words_timeline), chunk_size):
        chunk = words_timeline[i : i + chunk_size]
        for active_idx, w in enumerate(chunk):
            parts = []
            for j, tok in enumerate(chunk):
                safe = tok["word"].replace("{", "").replace("}", "").upper()
                if j == active_idx:
                    parts.append(f"{{\\c{accent_bgr}}}{safe}{{\\c&H00FFFFFF}}")
                else:
                    parts.append(safe)
            line = " ".join(parts)
            start_s = fmt_ass_time(w["start"])
            end_s = fmt_ass_time(w["end"])
            events.append(f"Dialogue: 0,{start_s},{end_s},Shorts,,0,0,0,,{line}")

    out_ass.write_text(header + "\n".join(events) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("slug")
    parser.add_argument("--no-whisper", action="store_true")
    args = parser.parse_args()

    pdir = project_dir(args.slug)
    sb = load_json(pdir / "storyboard.json")
    proj = sb["project"]
    fps = int(proj.get("fps", 30))
    width, height = proj.get("resolution", [1080, 1920])
    accent_rgb = proj.get("accent_color", [1.0, 0.42, 0.16])

    whisper_model = None
    if not args.no_whisper:
        try:
            from faster_whisper import WhisperModel
            print("[timing] Loading faster-whisper (base.en, cpu int8)...")
            whisper_model = WhisperModel("base.en", device="cpu", compute_type="int8")
        except ImportError:
            print("[timing] faster-whisper not installed -> using proportional word timing.")

    timeline_scenes = []
    all_words = []
    cursor_t = 0.0
    cursor_f = 1

    for sc in sb["scenes"]:
        sid = sc["id"]
        wav_path = pdir / "audio" / f"{sid}.wav"
        if not wav_path.exists():
            print(f"ERROR: Missing audio file {wav_path}. Run stage 01_tts.py first.", file=sys.stderr)
            sys.exit(1)

        audio_dur = wav_duration(wav_path)
        pause = float(sc.get("pause_after", 0.18))
        scene_dur = audio_dur + pause
        scene_frames = max(1, round(scene_dur * fps))
        start_f = cursor_f
        end_f = start_f + scene_frames - 1

        if whisper_model is not None:
            words = whisper_word_timestamps(wav_path, whisper_model)
            script_words = sc["narration"].split()
            if not words:
                words = fallback_word_timestamps(sc["narration"], audio_dur)
            elif len(words) == len(script_words):
                # Whisper supplies the timing; the script supplies the spelling
                for w, script_word in zip(words, script_words):
                    w["word"] = script_word
        else:
            words = fallback_word_timestamps(sc["narration"], audio_dur)

        for w in words:
            all_words.append({
                "word": w["word"],
                "start": round(cursor_t + w["start"], 3),
                "end": round(cursor_t + w["end"], 3),
                "scene": sid,
            })

        timeline_scenes.append({
            "id": sid,
            "audio_file": str(wav_path),
            "audio_duration": round(audio_dur, 3),
            "pause_after": round(pause, 3),
            "scene_duration": round(scene_dur, 3),
            "start_time": round(cursor_t, 3),
            "end_time": round(cursor_t + scene_dur, 3),
            "start_frame": start_f,
            "end_frame": end_f,
            "character": sc.get("character", {}),
            "camera": sc.get("camera", {}),
            "props": sc.get("props", []),
        })

        cursor_t += scene_dur
        cursor_f = end_f + 1

    timeline = {
        "slug": proj["slug"],
        "fps": fps,
        "total_duration": round(cursor_t, 3),
        "total_frames": cursor_f - 1,
        "scenes": timeline_scenes,
        "words": all_words,
    }
    save_json(pdir / "timeline.json", timeline)
    write_ass(pdir / "captions.ass", all_words, width, height, accent_rgb)
    print(f"[timing] Total duration: {cursor_t:.2f}s ({cursor_f - 1} frames @ {fps}fps)")
    print(f"[timing] Wrote timeline.json and captions.ass ({len(all_words)} words)")


if __name__ == "__main__":
    main()
