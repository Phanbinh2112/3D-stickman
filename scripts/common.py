"""Shared helpers and binary discovery for the 3D Stickman Shorts pipeline."""

import json
import os
import shutil
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECTS_DIR = ROOT / "projects"
ASSETS_DIR = ROOT / "assets"
MODELS_DIR = ASSETS_DIR / "models"
MUSIC_DIR = ASSETS_DIR / "music"
BLENDER_SCRIPT = ROOT / "blender" / "build_scene.py"


def project_dir(slug: str) -> Path:
    return PROJECTS_DIR / slug


def load_json(path: Path) -> dict:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def wav_duration(path: Path) -> float:
    with wave.open(str(path), "rb") as w:
        frames = w.getnframes()
        rate = w.getframerate()
        return frames / float(rate) if rate else 0.0


def find_ffmpeg() -> str | None:
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    winget_root = Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft" / "WinGet" / "Packages"
    if winget_root.exists():
        matches = list(winget_root.rglob("ffmpeg.exe"))
        if matches:
            return str(matches[0])
    return None


def find_blender() -> str | None:
    exe = shutil.which("blender")
    if exe:
        return exe
    candidates = [
        Path(r"C:\Program Files\Blender Foundation"),
        Path(r"C:\Program Files (x86)\Blender Foundation"),
    ]
    for base in candidates:
        if base.exists():
            matches = sorted(base.rglob("blender.exe"), reverse=True)
            if matches:
                return str(matches[0])
    return None
