#!/usr/bin/env python3
"""Draws MatPilot's own example mat, "Harbour Town", for the README's pictures: an SVG in
millimetres (2362 x 1143 mm, the size of a common robot competition table), written beside this
script as harbour-town.svg. ../readme_pictures.py prints it to harbour-town.pdf at its real size,
which the Mats page reads like any mat's printing PDF.

Everything on it is drawn here, from plain shapes: no outside pictures, fonts or text, and no
competition's art. The missions it suggests: take a coloured parcel from the warehouse to the
house with the same colour, follow the black line along the white roads, keep out of the pond,
and park back in the garage. The delivery pads use the colours the colour sensor knows (red,
yellow, green, blue), and the black line is 20 mm wide on a white road, as on competition mats.

Usage: python3 scripts/docs-pictures/readme-mat/make_mat.py
"""

import math
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 2362, 1143
# The places other code needs, in the SVG's frame (x right, y DOWN, mm). The Mats page's frame
# has y up: y_mat = H - y. src/lib/mats/example.ts marks the garage, the pads and the pond on the
# Mats page's example (its test reads them in harbour-town.svg).
GARAGE = (40, 800, 330, 303)  # x, y, width, height
ROAD = 110  # the white road's width
LINE = 20  # the black line's width
# The main road's centre, from the garage up and across to the harbour.
MAIN = "M 205 800 L 205 700 Q 205 610 295 610 L 1960 610"
# Branches from the main road to the four delivery pads and down to the warehouse.
PADS = [(470, "#e4312b"), (820, "#ffd23f"), (1430, "#2fa84f"), (1780, "#2367c9")]
PAD_TOP, PAD_SIZE = 260, 130
WAREHOUSE_X = 1190

random.seed(7)


def tree(x, y, r):
    """A tree from above: a shadow, a round crown with a lighter top."""
    return (f'<circle cx="{x + r * 0.18:.0f}" cy="{y + r * 0.22:.0f}" r="{r:.0f}" fill="#3f7a35" opacity="0.35"/>'
            f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.0f}" fill="url(#crown)"/>'
            f'<circle cx="{x - r * 0.3:.0f}" cy="{y - r * 0.32:.0f}" r="{r * 0.38:.0f}" fill="#9fdc7c" opacity="0.55"/>')


def flowers(x0, y0, x1, y1, count):
    colours = ["#ff8fb1", "#ffd23f", "#ffffff", "#c48bff"]
    out = []
    for _ in range(count):
        x, y = random.uniform(x0, x1), random.uniform(y0, y1)
        out.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="7" fill="{random.choice(colours)}"/>')
    return "".join(out)


def house(cx, colour):
    """A house from above, its roof in its colour, with its delivery pad in front."""
    roof = 230
    x = cx - roof / 2
    shade = {"#e4312b": "#b8241f", "#ffd23f": "#d9ac1c", "#2fa84f": "#21813b", "#2367c9": "#194f9e"}[colour]
    return (
        # The garden and the house's shadow.
        f'<rect x="{x - 25}" y="40" width="{roof + 50}" height="190" rx="18" fill="#bfe6a4"/>'
        f'<rect x="{x + 12}" y="66" width="{roof}" height="140" rx="6" fill="#000" opacity="0.18"/>'
        # A gable roof: two halves, lit and in shade, and its ridge.
        f'<rect x="{x}" y="56" width="{roof}" height="70" rx="4" fill="{colour}"/>'
        f'<rect x="{x}" y="126" width="{roof}" height="70" rx="4" fill="{shade}"/>'
        f'<rect x="{x}" y="121" width="{roof}" height="10" fill="#ffffff" opacity="0.45"/>'
        # A chimney and a path to the pad.
        f'<rect x="{x + roof - 60}" y="70" width="28" height="28" fill="#8a5a44"/>'
        f'<rect x="{cx - 14}" y="196" width="28" height="64" fill="#e9dcc3"/>'
        # The delivery pad, in the colour the colour sensor reads, with a white edge.
        f'<rect x="{cx - PAD_SIZE / 2 - 10}" y="{PAD_TOP - 10}" width="{PAD_SIZE + 20}" height="{PAD_SIZE + 20}" fill="#ffffff"/>'
        f'<rect x="{cx - PAD_SIZE / 2}" y="{PAD_TOP}" width="{PAD_SIZE}" height="{PAD_SIZE}" fill="{colour}"/>'
    )


def parcel(x, y, colour):
    """A parcel from above: a box with its tape."""
    s = 70
    return (f'<rect x="{x + 6}" y="{y + 8}" width="{s}" height="{s}" fill="#000" opacity="0.2"/>'
            f'<rect x="{x}" y="{y}" width="{s}" height="{s}" rx="5" fill="{colour}"/>'
            f'<rect x="{x + s / 2 - 6}" y="{y}" width="12" height="{s}" fill="#ffffff" opacity="0.55"/>')


def svg():
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}mm" height="{H}mm" viewBox="0 0 {W} {H}">',
             """<defs>
  <linearGradient id="grass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#a6dc84"/><stop offset="1" stop-color="#7fc66b"/>
  </linearGradient>
  <radialGradient id="crown" cx="0.4" cy="0.35" r="0.75">
    <stop offset="0" stop-color="#6cc25a"/><stop offset="1" stop-color="#3f8f3a"/>
  </radialGradient>
  <linearGradient id="sea" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#5fd0e6"/><stop offset="1" stop-color="#1f7fc4"/>
  </linearGradient>
  <radialGradient id="pond" cx="0.45" cy="0.4" r="0.7">
    <stop offset="0" stop-color="#8fe3f0"/><stop offset="1" stop-color="#2f9fd0"/>
  </radialGradient>
  <pattern id="stripes" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="40" height="40" fill="#f4f1e8"/><rect width="20" height="40" fill="#e6e1d2"/>
  </pattern>
  <pattern id="boards" width="30" height="60" patternUnits="userSpaceOnUse">
    <rect width="30" height="60" fill="#c99a62"/><rect width="3" height="60" fill="#a67a45"/>
  </pattern>
</defs>"""]
    # Grass, and a meadow's lighter patches.
    parts.append(f'<rect width="{W}" height="{H}" fill="url(#grass)"/>')
    for _ in range(14):
        parts.append(f'<ellipse cx="{random.uniform(80, 1950):.0f}" cy="{random.uniform(420, 1100):.0f}" '
                     f'rx="{random.uniform(60, 140):.0f}" ry="{random.uniform(30, 70):.0f}" fill="#b9e69a" opacity="0.5"/>')

    # The beach and the sea on the right, with a wavy shore.
    shore = "M 2040 0 " + " ".join(
        f"Q {2040 + (40 if i % 2 else -30)} {i * 95 + 47} {2040 + (10 if i % 2 else 0)} {(i + 1) * 95}" for i in range(13)) + f" L {W} {H} L {W} 0 Z"
    parts.append(f'<path d="{shore}" fill="#f3dfa6" transform="translate(-60 0)"/>')
    parts.append(f'<path d="{shore}" fill="url(#sea)"/>')
    for i in range(9):
        y = 60 + i * 120
        parts.append(f'<path d="M 2120 {y} q 25 -18 50 0 t 50 0" stroke="#ffffff" stroke-width="6" fill="none" opacity="0.6" stroke-linecap="round"/>')
        parts.append(f'<path d="M 2230 {y + 55} q 25 -18 50 0 t 50 0" stroke="#ffffff" stroke-width="6" fill="none" opacity="0.45" stroke-linecap="round"/>')
    # The pier, its boat, and the lighthouse on the rocks.
    parts.append('<rect x="1960" y="560" width="300" height="100" fill="url(#boards)"/>')
    parts.append('<rect x="1960" y="556" width="300" height="8" fill="#8a6234"/><rect x="1960" y="656" width="300" height="8" fill="#8a6234"/>')
    parts.append('<path d="M 2160 700 L 2300 700 Q 2340 735 2300 770 L 2160 770 Q 2140 735 2160 700 Z" fill="#ffffff"/>'
                 '<path d="M 2175 712 L 2270 712 L 2270 758 L 2175 758 Z" fill="#e4312b"/>'
                 '<circle cx="2222" cy="735" r="14" fill="#ffd23f"/>')
    parts.append('<path d="M 2210 430 L 2280 430 Q 2320 465 2280 500 L 2210 500 Q 2190 465 2210 430 Z" fill="#ffd23f"/>'
                 '<rect x="2225" y="445" width="45" height="40" rx="6" fill="#ffffff"/>')
    parts.append('<ellipse cx="2200" cy="1020" rx="110" ry="80" fill="#9a9a9a"/><ellipse cx="2170" cy="1000" rx="70" ry="50" fill="#b7b7b7"/>'
                 '<circle cx="2190" cy="1010" r="46" fill="#ffffff"/><circle cx="2190" cy="1010" r="46" fill="none" stroke="#e4312b" stroke-width="16" stroke-dasharray="36 36"/>'
                 '<circle cx="2190" cy="1010" r="20" fill="#ffd23f"/>')

    # The forest in the top left corner, and trees along the edges.
    for x, y, r in [(70, 120, 55), (150, 60, 48), (60, 260, 50), (160, 190, 62), (250, 90, 45), (120, 360, 42), (300, 230, 38)]:
        parts.append(tree(x, y, r))

    # The roads: white bands with the black line along their middle.
    branches = [f"M {x} 610 L {x} {PAD_TOP + PAD_SIZE}" for x, _ in PADS] + [f"M {WAREHOUSE_X} 610 L {WAREHOUSE_X} 860"]
    for d in [MAIN, *branches]:
        parts.append(f'<path d="{d}" stroke="#000" stroke-opacity="0.12" stroke-width="{ROAD + 16}" fill="none" stroke-linejoin="round"/>')
    for d in [MAIN, *branches]:
        parts.append(f'<path d="{d}" stroke="#ffffff" stroke-width="{ROAD}" fill="none" stroke-linejoin="round"/>')
    for d in [MAIN, *branches]:
        parts.append(f'<path d="{d}" stroke="#151515" stroke-width="{LINE}" fill="none" stroke-linejoin="round"/>')

    # The town: four houses, each with its delivery pad.
    for x, colour in PADS:
        parts.append(house(x, colour))
    # A town square with a fountain in the middle of the top row.
    parts.append('<rect x="1010" y="50" width="300" height="300" rx="40" fill="#e9dcc3"/>'
                 '<circle cx="1160" cy="200" r="95" fill="#d4c4a5"/><circle cx="1160" cy="200" r="72" fill="url(#pond)"/>'
                 '<circle cx="1160" cy="200" r="18" fill="#ffffff"/>')
    for x, y in [(1040, 80), (1280, 80), (1040, 320), (1280, 320)]:
        parts.append(tree(x, y, 30))

    # The start garage: stripes, a green frame, and a robot's parking bay.
    gx, gy, gw, gh = GARAGE
    parts.append(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" fill="url(#stripes)"/>'
                 f'<rect x="{gx + 10}" y="{gy + 10}" width="{gw - 20}" height="{gh - 20}" fill="none" stroke="#2fa84f" stroke-width="20"/>'
                 f'<rect x="{gx + 85}" y="{gy + 60}" width="160" height="200" rx="14" fill="none" stroke="#2fa84f" stroke-width="8" stroke-dasharray="26 16"/>')

    # The warehouse: its roof on the bottom edge, and four parcels waiting in their bays.
    parts.append('<rect x="880" y="960" width="620" height="183" fill="#7b5c4a"/><rect x="880" y="960" width="620" height="18" fill="#5e4335"/>')
    for i in range(6):
        parts.append(f'<rect x="{900 + i * 100}" y="1000" width="70" height="143" fill="#8f6c58"/>')
    parts.append('<rect x="880" y="840" width="620" height="120" fill="#e6e1d2"/>')
    for i, colour in enumerate(["#e4312b", "#ffd23f", "#2fa84f", "#2367c9"]):
        bx = 905 + i * 150
        parts.append(f'<rect x="{bx}" y="855" width="110" height="90" fill="none" stroke="#9c9480" stroke-width="5" stroke-dasharray="14 10"/>')
        parts.append(parcel(bx + 20, 865, colour))

    # The park: the pond to keep out of, with lily pads, a bridge and trees.
    parts.append('<ellipse cx="1755" cy="905" rx="215" ry="135" fill="#6db25b"/>'
                 '<ellipse cx="1750" cy="900" rx="185" ry="110" fill="url(#pond)"/>')
    for x, y in [(1690, 860), (1820, 930), (1760, 960), (1660, 940)]:
        parts.append(f'<circle cx="{x}" cy="{y}" r="22" fill="#4caf50"/><circle cx="{x + 6}" cy="{y - 4}" r="6" fill="#ff8fb1"/>')
    for x, y, r in [(1560, 760), (1950, 800), (1960, 1040), (1550, 1060), (1720, 1090)] and [(1560, 760, 40), (1950, 800, 36), (1550, 1060, 44), (1720, 1100, 34)]:
        parts.append(tree(x, y, r))
    parts.append(flowers(1520, 700, 1990, 1110, 40))
    parts.append(flowers(420, 700, 840, 1110, 50))
    # A playground of stepping stones between the garage and the warehouse.
    for i in range(5):
        parts.append(f'<circle cx="{470 + i * 80}" cy="{900 + (i % 2) * 60}" r="28" fill="#d9d0bd"/>')
    for x, y, r in [(470, 1060, 46), (760, 1080, 40), (640, 780, 34)]:
        parts.append(tree(x, y, r))

    # The table's edge.
    parts.append(f'<rect x="5" y="5" width="{W - 10}" height="{H - 10}" fill="none" stroke="#2b2b2b" stroke-width="10"/>')
    parts.append("</svg>")
    return "\n".join(parts)


if __name__ == "__main__":
    path = os.path.join(HERE, "harbour-town.svg")
    with open(path, "w", encoding="utf-8") as out:
        out.write(svg())
    print(path)
