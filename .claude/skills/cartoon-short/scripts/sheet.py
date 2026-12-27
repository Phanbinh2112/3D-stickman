"""Tile stills out/t_<frame>.jpg into one picture. Run from the Remotion project: sheet.py OUT.png 0,60,120"""
import sys
from PIL import Image, ImageDraw

out, frames = sys.argv[1], sys.argv[2].split(",")
W, H, C = 330, 587, min(6, len(frames))
s = Image.new("RGB", (W * C, H * ((len(frames) + C - 1) // C)))
for i, f in enumerate(frames):
    im = Image.open(f"out/t_{f}.jpg").resize((W, H), Image.LANCZOS)
    ImageDraw.Draw(im).text((8, 6), f, fill="red")
    s.paste(im, (i % C * W, i // C * H))
s.save(out)
print("wrote", out)
