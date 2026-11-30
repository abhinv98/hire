"""
Builds the face sheets the page flips through, from the 20 hand-drawn frames in the animate-portfolio repo
(assets/face-animation-light: tl, tr, bl, br, five frames each, 1920x1080, black line on transparent).

    python scripts/make-face.py <path to face-animation-light>

Each frame is cut to the same box so the head does not jump, and only the line's opacity is kept:
the page paints the line in its own text colour, so one sheet serves the light and the dark theme.
Sheet layout: 5 columns (how far the head has turned) by 4 rows (top left, top right, bottom left, bottom right).
Two sizes: a large one for wide screens and a small one with a heavier line for phones, where the face is drawn small.
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "public" / "img"
BOX = (500, 100, 1340, 1070)  # holds every frame's drawing; stray dots outside it are dropped
ROWS = ["tl", "tr", "bl", "br"]
SHEETS = [("face.webp", 560, 5), ("face-small.webp", 300, 9)]  # name, frame width, line thickening (odd, in source pixels)

for name, width, thicken in SHEETS:
    height = round(width * (BOX[3] - BOX[1]) / (BOX[2] - BOX[0]))
    sheet = Image.new("L", (width * 5, height * 4), 0)
    for r, row in enumerate(ROWS):
        for c in range(5):
            alpha = Image.open(SRC / f"{row}-{c + 1}.png").convert("RGBA").getchannel("A").crop(BOX)
            alpha = alpha.filter(ImageFilter.MaxFilter(thicken)).filter(ImageFilter.GaussianBlur(0.6))
            sheet.paste(alpha.resize((width, height), Image.LANCZOS), (c * width, r * height))
    white = Image.new("L", sheet.size, 255)
    Image.merge("RGBA", (white, white, white, sheet)).save(OUT / name, "WEBP", quality=50, alpha_quality=60, method=6)
    print(name, sheet.size, f"{(OUT / name).stat().st_size / 1024:.0f} KB", f"frame {width}x{height}")
