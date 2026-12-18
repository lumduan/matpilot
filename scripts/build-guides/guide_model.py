#!/usr/bin/env python3
"""The claw robot's building-guide model, made from the robot's own model.

    python3 scripts/build-guides/guide_model.py

reads src/lib/ldraw/fixtures/claw-bot.ldr and writes scripts/build-guides/claw-bot/claw-bot-guide.ldr,
the model BrickLink Studio's Instruction Maker lays the guide out from.

Why a second model: in claw-bot.ldr each finger is one submodel (axle, gear, bushes and finger),
because the simulation turns it as one part about its axle (ADR 0020, D4). Studio builds a
submodel on its own and then puts it on, but a gear already on its axle cannot pass through the
beams. The maintainer, building guide v6's draft on 2026-12-18, asked for this order instead: the
claw motor and its bracing, then each axle, then its gear (with a bush on the right), then the
5-hole beams over the axles (on the long pins put in earlier, before the colour sensors, which
would be in their way), locked by the yellow 3-hole beam, then the bushes, and the fingers
last, so nothing has to be taken off again. Here the axles, gears and bushes are steps on the
robot; only the finger (the 2-hole beam, its pin and the L-shaped beam) is built on its own, and
the left axle takes its gear before it goes in (the left 13-hole beam's hole is round: on its own
the axle would fall through).

Every part is the same part, in the same colour, at the same place as in claw-bot.ldr: a
submodel's parts are moved into the model by the submodel's own placement.
src/lib/ldraw/guide-model.test.ts checks that, and that every pin can go in when its step comes.
Do not edit claw-bot-guide.ldr by hand: change claw-bot.ldr, or the plan below, and run this again.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'src/lib/ldraw/fixtures/claw-bot.ldr'
TARGET = ROOT / 'scripts/build-guides/claw-bot/claw-bot-guide.ldr'


def files_of(text: str) -> dict[str, list[str]]:
    """Each `0 FILE` of the document: its lines, without the FILE and NOFILE lines."""
    files: dict[str, list[str]] = {}
    name = None
    for line in text.splitlines():
        if line.startswith('0 FILE '):
            name = line[7:].strip()
            files[name] = []
        elif line.startswith('0 NOFILE'):
            name = None
        elif name is not None:
            files[name].append(line)
    return files


def steps_of(lines: list[str]) -> tuple[list[str], list[list[str]]]:
    """A file's header (the lines before its first step's comment) and its steps."""
    first = next(i for i, line in enumerate(lines) if line.startswith('0 // ') or line.startswith('1 '))
    steps: list[list[str]] = [[]]
    for line in lines[first:]:
        if line.strip() == '0 STEP':
            steps.append([])
        else:
            steps[-1].append(line)
    return lines[:first], [step for step in steps if any(line.startswith('1 ') for line in step)]


def parse(line: str):
    """A part line: colour, position, matrix (row by row) and file."""
    fields = line.split()
    colour = int(fields[1])
    t = [float(v) for v in fields[2:5]]
    m = [float(v) for v in fields[5:14]]
    return colour, t, [m[0:3], m[3:6], m[6:9]], fields[14]


def number(v: float) -> str:
    v = round(v, 6)
    if v == 0:
        return '0'
    text = f'{v:.6f}'.rstrip('0').rstrip('.')
    return text


def line_of(colour: int, t, m, part: str) -> str:
    values = [*t, *m[0], *m[1], *m[2]]
    return ' '.join(['1', str(colour), *(number(v) for v in values), part])


def moved(line: str, ref: str) -> str:
    """A submodel's part line, moved into the model by the submodel's placement `ref`."""
    _, rt, rm, _ = parse(ref)
    colour, t, m, part = parse(line)
    t2 = [sum(rm[i][k] * t[k] for k in range(3)) + rt[i] for i in range(3)]
    m2 = [[sum(rm[i][k] * m[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
    return line_of(colour, t2, m2, part)


def parts(step: list[str]) -> list[str]:
    return [line for line in step if line.startswith('1 ')]


def pick(lines: list[str], part: str, y: str | None = None) -> str:
    """The one line of `part` (at height `y` in its file, when given)."""
    found = [
        line
        for line in lines
        if line.startswith('1 ') and line.split()[14] == part and (y is None or line.split()[3] == y)
    ]
    if len(found) != 1:
        sys.exit(f'Expected one {part} at y={y}, found {len(found)}: the source model changed; update the plan.')
    return found[0]


def submodel(name: str, title: str, steps: list[list[str]]) -> list[str]:
    count = sum(len(parts(step)) for step in steps)
    out = [f'0 FILE {name}', f'0 {title}', f'0 Name: {name}', '0 Author: MatPilot', f'0 NumOfBricks:  {count}']
    for i, step in enumerate(steps):
        out += step
        out.append('0 STEP')
    out.append('0 NOFILE')
    return out


def main() -> None:
    files = files_of(SOURCE.read_text(encoding='utf8'))
    main_name = next(iter(files))
    header, steps = steps_of(files[main_name])
    if len(steps) != 37:
        sys.exit(f'{SOURCE.name} has {len(steps)} steps, not 37: update the plan.')
    step = {n: s for n, s in enumerate(steps, 1)}
    right_ref = pick(parts(step[36]), 'claw-right.ldr')
    left_ref = pick(parts(step[37]), 'claw-left.ldr')
    right = files['claw-right.ldr']
    left = files['claw-left.ldr']

    def comment(text: str) -> str:
        return f'0 // {text}'

    def retitled(n: int, text: str) -> list[str]:
        return [comment(text), *parts(step[n])]

    # The holder's four long pins keep their place before the colour sensors: once the sensors
    # are on, two of them cannot come up from below past them (guide-model.test.ts, pinOrder).
    plan: list[list[str]] = [step[n] for n in range(1, 19)]
    plan += [
        retitled(19, "The claw's axle holder: four long pins up into the 13-hole beams from below, short end first: holes 1 and 2 of the right one, holes 3 and 4 of the left one"),
    ]
    plan += [step[n] for n in range(23, 28)]
    plan += [step[n] for n in range(28, 36)]
    plan += [
        [
            comment("The claw's right axle: the black 8-long axle up into the claw motor's turning hub, from below"),
            moved(pick(right, '3707.dat'), right_ref),
        ],
        [
            comment('A bush, then a 16-tooth gear, up onto the right axle: the bush against the motor'),
            moved(pick(right, '3713.dat', '-105'), right_ref),
            moved(pick(right, '94925.dat'), right_ref),
        ],
        [
            comment(
                "The left axle with its gear: the gear on the yellow 7-long axle a stud from its end, "
                "then that end up into the left 13-hole beam's first hole, the gear against the beam "
                'and in mesh with the right gear'
            ),
            re.sub(r' claw-left\.ldr$', ' left-axle.ldr', left_ref),
        ],
        retitled(20, 'Two magenta 5-hole beams up onto those long pins and over the axles, under the gears: each on two pins, so it cannot swing'),
        retitled(21, "Two pins up into the 5-hole beams' middle holes, from below"),
        retitled(22, 'A yellow 3-hole beam across under them, on those pins: it ties the two 5-hole beams together, so the axles stay 2 holes apart'),
        [
            comment('Two bushes on each axle, under the 5-hole beams, to bring the fingers down'),
            moved(pick(right, '3713.dat', '-45'), right_ref),
            moved(pick(right, '3713.dat', '-25'), right_ref),
            moved(pick(left, '3713.dat', '-45'), left_ref),
            moved(pick(left, '3713.dat', '-25'), left_ref),
        ],
        [
            comment("The right finger last, on the right axle's end: its 2-hole beam locked on the axle, its long arm forward"),
            re.sub(r' claw-right\.ldr$', ' finger-right.ldr', right_ref),
        ],
        [
            comment("The left finger last, on the left axle's end, the same way"),
            re.sub(r' claw-left\.ldr$', ' finger-left.ldr', left_ref),
        ],
    ]

    def finger(lines: list[str], side: str) -> list[list[str]]:
        return [
            [comment('An azure 2-hole beam with an axle hole'), pick(lines, '60483.dat')],
            [comment(f'A pin up into its other hole, out to the {side}'), pick(lines, '2780.dat')],
            [comment("The L-shaped beam on the pin: its short arm's end under the axle hole, its long arm forward"), pick(lines, '32526.dat')],
        ]

    count = sum(len(parts(s)) for s in plan)
    refs = sum(1 for s in plan for line in parts(s) if line.endswith('.ldr'))
    bricks = count - refs + 2 + 3 + 3
    out = [
        '0 FILE claw-bot-guide.ldr',
        '0 Claw bot, in the building guide\'s order (MatPilot; made by scripts/build-guides/guide_model.py, do not edit)',
        '0 Name: claw-bot-guide.ldr',
        '0 Author: MatPilot',
        f'0 NumOfBricks:  {bricks}',
        '0 The same parts at the same places as src/lib/ldraw/fixtures/claw-bot.ldr, in the order of the building guide: the claw motor first, then each axle and its gear, the 5-hole beams over them, the bushes, and the fingers last. Front is -Z, up is -Y.',
    ]
    for s in plan:
        out += s
        out.append('0 STEP')
    out.append('0 NOFILE')
    out += submodel(
        'left-axle.ldr',
        'The left axle and its gear, built before the axle goes into the robot',
        [
            [comment('The yellow 7-long axle'), pick(left, '44294.dat')],
            [comment('A 16-tooth gear on it, a stud from its end'), pick(left, '94925.dat')],
        ],
    )
    out += submodel('finger-right.ldr', 'Right finger, built before it goes on its axle', finger(right, 'right'))
    out += submodel('finger-left.ldr', 'Left finger, built before it goes on its axle', finger(left, 'left'))
    TARGET.write_text('\n'.join(out) + '\n', encoding='utf8')
    print(f'{TARGET.relative_to(ROOT)}: {len(plan)} steps, {bricks} parts ({refs} of the steps place a callout)')


if __name__ == '__main__':
    main()
