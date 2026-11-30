"""
Traces a clip of a handshake into line drawings, one per frame, for the deal section to scrub through on scroll.

    python scripts/make-hands.py <clip.mp4> <line-model.pth> [--start 1.6] [--end 4.6] [--fps 8] [--plate 0.5] [--look DIR]

How it works:
  1. The first --plate seconds of the clip, before any hand enters, give a clean picture of the background.
  2. Each later frame is compared with that picture; what differs is the hands and arms. That cut-out is put on white.
  3. A small neural net that turns photographs into line drawings (the "informative drawings" generator by
     Chan, Durand and Isola, MIT licence; weights sk_model.pth from huggingface.co/lllyasviel/Annotators) draws it.
  4. Every stroke is thinned to its centre line and redrawn with one pen width, like the face sketch.
  5. Only the line is kept, as opacity, so the page can paint it in ink. Frames are written to public/img/hands/
     in two sizes (wide screens and phones), with frames.json saying how many there are.

To use your own hands: film two hands coming together against a still background, with a second of empty
background at the start, and run this on it.
"""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path

import cv2
import numpy as np
import torch
from torch import nn

ap = argparse.ArgumentParser()
ap.add_argument("clip")
ap.add_argument("model")
ap.add_argument("--start", type=float, default=1.6)
ap.add_argument("--end", type=float, default=4.6)
ap.add_argument("--fps", type=float, default=8)
ap.add_argument("--plate", type=float, default=0.5)
ap.add_argument("--scale", type=float, default=1.5)
ap.add_argument("--floor", type=float, default=0.12, help="how strong a line must be to be kept; higher drops hair and faint shading")
ap.add_argument("--thick", type=int, default=3, help="pen width, in pixels of the clip")
ap.add_argument("--speck", type=int, default=34, help="strokes shorter than this many pixels are dropped")
ap.add_argument("--busy-top", type=float, default=0.42, help="share of the frame, from the top, where the background flickers")
ap.add_argument("--only", default="", help="comma list of frame numbers to do, for trying settings")
ap.add_argument("--look", default="", help="also write step-by-step pictures here, for checking by eye")
args = ap.parse_args()

OUT = Path(__file__).resolve().parent.parent / "public" / "img" / "hands"
OUT.mkdir(parents=True, exist_ok=True)
SIZES = [("w", 1280), ("s", 720)]


class Res(nn.Module):
    def __init__(self, n):
        super().__init__()
        self.conv_block = nn.Sequential(nn.ReflectionPad2d(1), nn.Conv2d(n, n, 3), nn.InstanceNorm2d(n), nn.ReLU(True), nn.ReflectionPad2d(1), nn.Conv2d(n, n, 3), nn.InstanceNorm2d(n))

    def forward(self, x):
        return x + self.conv_block(x)


class Lines(nn.Module):
    def __init__(self, blocks=3):
        super().__init__()
        self.model0 = nn.Sequential(nn.ReflectionPad2d(3), nn.Conv2d(3, 64, 7), nn.InstanceNorm2d(64), nn.ReLU(True))
        self.model1 = nn.Sequential(nn.Conv2d(64, 128, 3, 2, 1), nn.InstanceNorm2d(128), nn.ReLU(True), nn.Conv2d(128, 256, 3, 2, 1), nn.InstanceNorm2d(256), nn.ReLU(True))
        self.model2 = nn.Sequential(*[Res(256) for _ in range(blocks)])
        self.model3 = nn.Sequential(nn.ConvTranspose2d(256, 128, 3, 2, 1, 1), nn.InstanceNorm2d(128), nn.ReLU(True), nn.ConvTranspose2d(128, 64, 3, 2, 1, 1), nn.InstanceNorm2d(64), nn.ReLU(True))
        self.model4 = nn.Sequential(nn.ReflectionPad2d(3), nn.Conv2d(64, 1, 7), nn.Sigmoid())

    def forward(self, x):
        return self.model4(self.model3(self.model2(self.model1(self.model0(x)))))


def frames(start, end, fps):
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-to", str(end), "-i", args.clip, "-vf", f"fps={fps}", f"{tmp}/%04d.png"], check=True)
        return [cv2.imread(str(p)) for p in sorted(Path(tmp).glob("*.png"))]


def draw(net, bgr):
    """Photograph on white in, line strength out (0 to 1, 1 is line). Torch is fed bytes because its numpy bridge may be missing."""
    rgb = np.ascontiguousarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0)
    h, w = rgb.shape[:2]
    x = torch.frombuffer(bytearray(rgb.tobytes()), dtype=torch.float32).reshape(h, w, 3).permute(2, 0, 1).unsqueeze(0)
    with torch.no_grad():
        y = net(x)[0, 0]
    return 1.0 - np.array(y.tolist(), dtype=np.float32)


plate = np.median(np.stack(frames(0, args.plate, 12)), axis=0).astype(np.uint8)
shots = frames(args.start, args.end, args.fps)
print(len(shots), "frames", shots[0].shape)

net = Lines()
net.load_state_dict(torch.load(args.model, map_location="cpu"))
net.eval()

plate_lab = cv2.cvtColor(cv2.GaussianBlur(plate, (0, 0), 3), cv2.COLOR_BGR2LAB).astype(np.float32)
look = Path(args.look) if args.look else None
if look:
    look.mkdir(parents=True, exist_ok=True)

only = {int(n) for n in args.only.split(",")} if args.only else None
for i, shot in enumerate(shots):
    if only and i not in only:
        continue
    # 2. what differs from the empty background
    lab = cv2.cvtColor(cv2.GaussianBlur(shot, (0, 0), 3), cv2.COLOR_BGR2LAB).astype(np.float32)
    diff = np.sqrt(((lab - plate_lab) ** 2 * np.array([0.6, 1.4, 1.4], dtype=np.float32)).sum(axis=2))
    # A hand differs from the street behind it by a lot; a light that came on or a passing reflection by a little.
    # So: take everything that differs a little, but keep a patch only if part of it differs a lot. Near the top of
    # this kind of shot the background is all out-of-focus lights, which flicker, so there the bar is the high one.
    weak = diff > 11
    weak[: int(diff.shape[0] * args.busy_top)] &= diff[: int(diff.shape[0] * args.busy_top)] > 30
    count, labels = cv2.connectedComponents(weak.astype(np.uint8))
    strong = np.unique(labels[diff > 36])
    mask = np.isin(labels, strong[strong > 0]).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
    keep = np.zeros_like(mask)
    # Arms come in from outside the picture, so a real one always touches the left, right or bottom edge.
    # Patches of background that merely changed (a light coming on) float free, and are dropped.
    h, w = mask.shape
    for n in range(1, count):
        x, y, bw, bh, area = stats[n]
        if area > 0.004 * mask.size and (x <= 1 or x + bw >= w - 1 or y + bh >= h - 1):
            keep[labels == n] = 1
    filled = np.zeros_like(keep)
    contours, _ = cv2.findContours(keep, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(filled, contours, -1, 1, -1)
    soft = cv2.GaussianBlur(filled.astype(np.float32), (0, 0), 2.2)

    # Lift the shadows so that a dark hand and a light hand are both drawn as line, not as a dark mass.
    l, a, b = cv2.split(cv2.cvtColor(shot, cv2.COLOR_BGR2LAB))
    l = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(l)
    l = (255.0 * (l.astype(np.float32) / 255.0) ** 0.62).astype(np.uint8)
    lifted = cv2.cvtColor(cv2.merge([l, a, b]), cv2.COLOR_LAB2BGR)
    # Smooth skin twice over, keeping edges: forearm hair would otherwise be drawn as a dark thicket.
    lifted = cv2.bilateralFilter(cv2.bilateralFilter(lifted, 9, 60, 9), 9, 60, 9)
    on_white = (lifted.astype(np.float32) * soft[..., None] + 255.0 * (1 - soft[..., None])).astype(np.uint8)

    # 3. draw the cut-out at one and a half times its size (crisper line), and keep the line only where the hands are
    big = cv2.resize(on_white, None, fx=args.scale, fy=args.scale, interpolation=cv2.INTER_LANCZOS4)
    line = cv2.resize(draw(net, big), (w, h), interpolation=cv2.INTER_AREA)
    near = cv2.GaussianBlur(cv2.dilate(filled, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))).astype(np.float32), (0, 0), 2)
    line = line * near
    # 4. ink it: reduce every stroke to its centre line, drop the specks, and redraw with one pen width,
    # the way the face sketch is drawn. Shading turns into a few lines instead of a black patch.
    strokes = cv2.ximgproc.thinning(((line > args.floor) * 255).astype(np.uint8))
    count, labels, stats, _ = cv2.connectedComponentsWithStats(strokes, connectivity=8)
    long_enough = np.isin(labels, [n for n in range(1, count) if stats[n, cv2.CC_STAT_AREA] >= args.speck])
    pen = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (args.thick, args.thick))
    line = cv2.GaussianBlur(cv2.dilate((long_enough * 255).astype(np.uint8), pen), (0, 0), 0.8).astype(np.float32) / 255.0
    line = np.clip(line * 1.25, 0, 1)

    for tag, width in ([] if only else SIZES):
        height = round(width * line.shape[0] / line.shape[1])
        small = cv2.resize(line, (width, height), interpolation=cv2.INTER_AREA)
        if tag == "s":  # heavier line where the drawing is shown small
            small = np.clip(small * 1.6, 0, 1)
        alpha = (small * 255).astype(np.uint8)
        ink = np.dstack([np.full_like(alpha, 0x15), np.full_like(alpha, 0x17), np.full_like(alpha, 0x18), alpha])  # BGR of #181715
        cv2.imwrite(str(OUT / f"{tag}-{i:02d}.webp"), ink, [cv2.IMWRITE_WEBP_QUALITY, 82])
    if look:
        cv2.imwrite(str(look / f"{i:02d}-cut.jpg"), on_white)
        cv2.imwrite(str(look / f"{i:02d}-line.png"), (255 - line * 255).astype(np.uint8))
    print("frame", i, "hands cover", f"{filled.mean() * 100:.0f}%")

if not only:
    (OUT / "frames.json").write_text(json.dumps({"count": len(shots), "width": shots[0].shape[1], "height": shots[0].shape[0]}))
print("wrote", len(shots), "frames to", OUT, f"{sum(p.stat().st_size for p in OUT.glob('*.webp')) / 1024:.0f} KB in all")
