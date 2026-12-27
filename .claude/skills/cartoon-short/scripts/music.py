"""music.py VIDEO.mp4 MUSIC OUT.mp4 [--level -31] [--start 0] [--swell SECONDS]
Lay one quiet music track under a finished Short. The picture is copied untouched and VIDEO is never overwritten.
--level: music loudness in LUFS (voice is about -14). --start: where in the music to begin. --swell: raise the music 3 dB from this time (the reveal)."""
import argparse
import os
import re
import subprocess
import sys

ap = argparse.ArgumentParser()
ap.add_argument("video")
ap.add_argument("music")
ap.add_argument("out")
ap.add_argument("--level", type=float, default=-31)
ap.add_argument("--start", type=float, default=0)
ap.add_argument("--swell", type=float)
a = ap.parse_args()
if os.path.exists(a.out):
    sys.exit(f"{a.out} already exists: choose a new name")


def ff(*args):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *args], stderr=subprocess.PIPE, text=True, errors="replace")
    if r.returncode:
        sys.exit(r.stderr[-800:])
    return r.stderr


def loud(*src):
    log = ff(*src, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-")
    log = log[log.rfind("Summary:"):]
    return float(re.search(r"I:\s+(-?[\d.]+)", log)[1]), float(re.search(r"Peak:\s+(-?[\d.]+)", log)[1])


dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.video], capture_output=True, text=True).stdout)
src = ["-stream_loop", "-1", "-ss", str(a.start), "-t", f"{dur:.3f}", "-i", a.music]
was, _ = loud(*src)
swell = f",volume='1+0.41*clip((t-{a.swell})/1.5,0,1)':eval=frame" if a.swell is not None else ""
graph = (f"[1:a]aresample=48000,aformat=channel_layouts=stereo,volume={a.level - was:.2f}dB{swell},afade=t=in:d=0.6,afade=t=out:st={dur - 1.2:.3f}:d=1.2[m];"
         "[0:a]aresample=48000,aformat=channel_layouts=stereo[v];[v][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.8:level=false[o]")
ff("-i", a.video, *src, "-filter_complex", graph, "-map", "0:v", "-map", "[o]", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", a.out)
print(f"music {was} -> {a.level} LUFS; before {loud('-i', a.video)}, after {loud('-i', a.out)} (LUFS, peak dB) -> {a.out}")
