#!/usr/bin/env python3
"""Draws MatPilot's app icons (ADR 0024) from the same shape as src/app/icon.svg: a blue rounded
square with a white arrow, on a 32-unit grid. Run it again after changing icon.svg:

    python3 scripts/app-icons.py

It writes public/icons/icon-192.png and icon-512.png (the rounded icon, for "any"),
public/icons/maskable-512.png (a full square, the arrow inside the middle 80 % that every mask
keeps) and src/app/apple-icon.png (180 px, a full square: iOS rounds the corners itself).
Needs Pillow.
"""
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
BLUE = (0x1F, 0x5F, 0xBF, 255)
WHITE = (255, 255, 255, 255)
ARROW = [(16, 6), (24, 24), (16, 20), (8, 24)]  # icon.svg's path, in its 32-unit viewBox
SUPER = 8  # drawn this many times larger, then scaled down, for smooth edges


def icon(size, rounded, arrow_scale):
    big = size * SUPER
    unit = big / 32
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if rounded:
        draw.rounded_rectangle([0, 0, big - 1, big - 1], radius=7 * unit, fill=BLUE)
    else:
        draw.rectangle([0, 0, big - 1, big - 1], fill=BLUE)
    points = [((16 + (x - 16) * arrow_scale) * unit, (16 + (y - 16) * arrow_scale) * unit) for x, y in ARROW]
    draw.polygon(points, fill=WHITE)
    return image.resize((size, size), Image.LANCZOS)


def main():
    outputs = [
        ("public/icons/icon-192.png", 192, True, 1.0),
        ("public/icons/icon-512.png", 512, True, 1.0),
        ("public/icons/maskable-512.png", 512, False, 0.85),
        ("src/app/apple-icon.png", 180, False, 0.85),
    ]
    for path, size, rounded, scale in outputs:
        icon(size, rounded, scale).save(os.path.join(ROOT, path), optimize=True)
        print(path)


if __name__ == "__main__":
    main()
