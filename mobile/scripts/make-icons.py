"""Draws the app's icons from the same mark as client/public/favicon.svg.

Run from mobile/ after changing the mark:  python scripts/make-icons.py   (needs Pillow)
"""
from pathlib import Path

from PIL import Image, ImageDraw

SIZE = 1024
SCALE = 4  # drawn larger, then reduced, for smooth edges
DARK, LIGHT = "#111111", "#FFFFFF"
ASSETS = Path(__file__).resolve().parent.parent / "assets"


def mark(draw, unit, color):
    """The V from the favicon's 32 by 32 grid, centred on the canvas."""
    half = SIZE * SCALE / 2
    at = lambda x, y: (half + (x - 16) * unit, half + (y - 16.5) * unit)
    left, tip, right = at(8, 9), at(16, 24), at(24, 9)
    width = round(3 * unit)
    draw.line([left, tip], fill=color, width=width)
    draw.line([tip, right], fill=color, width=width)
    r = 1.5 * unit
    draw.ellipse([tip[0] - r, tip[1] - r, tip[0] + r, tip[1] + r], fill=color)


def save(name, color, background=None, corner=0, visible=1.0):
    """visible: how much of the canvas the 32-unit grid covers."""
    full = SIZE * SCALE
    clear = (*Image.new("RGB", (1, 1), color).getpixel((0, 0)), 0)
    image = Image.new("RGBA", (full, full), clear)
    draw = ImageDraw.Draw(image)
    if background:
        draw.rounded_rectangle([0, 0, full - 1, full - 1], radius=corner * full / 32, fill=background)
    mark(draw, full * visible / 32, color)
    image.resize((SIZE, SIZE), Image.LANCZOS).save(ASSETS / name, optimize=True)


# Android shows only the middle 72 of an adaptive icon's 108 units.
save("icon.png", LIGHT, background=DARK)
save("android-icon-foreground.png", LIGHT, visible=72 / 108)
save("android-icon-monochrome.png", LIGHT, visible=72 / 108)
# The splash uses the in-app logo, which swaps its colours in dark mode.
save("splash-icon.png", LIGHT, background=DARK, corner=6)
save("splash-icon-dark.png", "#0A0A0A", background="#F2F2F2", corner=6)
