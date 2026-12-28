import { english } from '../i18n/phrase';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkMoving, filesFromPacked, type FileSource } from './connections';
import { readLdraw } from './model';
import type { MovingPart } from './moving';
import { packModel, readShapeLibrary } from './pack';
import { libraryFiles, partHoles, shaftConnections } from './test-connections';
import { realBoxTable } from './test-models';

const LDRAW = join(process.cwd(), 'third_party', 'ldraw');
const claw = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures/claw-bot.ldr'), 'utf8');
const FINGERS: readonly MovingPart[] = [
  { submodel: 'claw-right.ldr', port: 'E', axis: 'y', ratio: 1 },
  { submodel: 'claw-left.ldr', port: 'E', axis: 'y', ratio: -1 },
];
const check = (text: string, source: FileSource = libraryFiles) => {
  const read = readLdraw(text, 'claw-bot.ldr');
  if (!read.ok) throw new Error(read.message);
  return checkMoving(read.model, FINGERS, source);
};
/** The example with one line changed. */
const changed = (from: string, to: string) => {
  expect(claw).toContain(from);
  return claw.replace(from, to);
};

describe('the moving parts’ axle check (ADR 0020, 2026-12-01)', () => {
  it('finds nothing wrong with the example claw robot', () => {
    expect(check(claw)).toEqual([
      { submodel: 'claw-right.ldr', problems: [], unchecked: 0 },
      { submodel: 'claw-left.ldr', problems: [], unchecked: 0 },
    ]);
  });

  it('reads the same from the model packed for the 3D view, as the page has it', async () => {
    const shapes = readShapeLibrary(JSON.parse(readFileSync(join(LDRAW, 'shapes.json'), 'utf8')))!;
    const packed = await packModel(claw, 'claw-bot.ldr', shapes, realBoxTable(), (path) =>
      Promise.resolve(readFileSync(join(LDRAW, 'library', path), 'latin1')),
    );
    expect(check(claw, filesFromPacked(packed.text))).toEqual(check(claw));
  });

  it('says when a finger sits on its axle by a round hole', () => {
    // The right finger's 2-hole beam, with its axle hole, swapped for a 3-hole beam, which has
    // round holes only: nothing locks the finger to its axle any more.
    const [right, left] = check(
      changed(
        '1 322 0 -5 0 0 0 -1 0 1 0 1 0 0 60483.dat',
        '1 322 -20 -5 0 0 0 -1 0 1 0 1 0 0 32523.dat',
      ),
    );
    expect(right!.problems.map(english)).toEqual([
      'Technic Beam 3 (32523) sits on its axle by a round hole, so the axle turns inside it. Use an axle hole (+).',
      'Technic Beam 3 x 5 Bent 90 (32526) sits on its axle by a round hole, so the axle turns inside it. Use an axle hole (+).',
    ]);
    expect(left!.problems).toEqual([]);
  });

  it('says when a part that does not turn locks both axles', () => {
    // A thin liftarm with axle holes at its ends, across both axles under the gears.
    const jammed = changed(
      '1 16 -20 -45 -220 0.978148 0 0.207912 0 1 0 -0.207912 0 0.978148 claw-right.ldr',
      '1 72 -20 -100 -220 0 0 1 0 1 0 -1 0 0 6632.dat\n1 16 -20 -45 -220 0.978148 0 0.207912 0 1 0 -0.207912 0 0.978148 claw-right.ldr',
    );
    for (const finger of check(jammed)) {
      expect(finger.problems.map(english)).toEqual([
        'Its axle is locked in Technic Beam 3 x 0.5 Liftarm (6632), which is held still, so the axle cannot turn.',
      ]);
    }
  });

  it('says when nothing turns the axle', () => {
    // The right axle one stud shorter, so it stops at the motor's turning hub.
    const short = changed(
      '1 0 0 -55 0 0 1 0 1 0 0 0 0 -1 3707.dat',
      '1 71 0 -45 0 0 1 0 1 0 0 0 0 -1 44294.dat',
    );
    for (const finger of check(short)) {
      expect(finger.problems.map(english)).toEqual([
        'Nothing turns its axle: it is not in a motor’s turning hub, and its gears do not reach one that is.',
      ]);
    }
  });

  it('says nothing about what turns an axle when a worm or a rack could', () => {
    // The right axle a stud shorter, and a worm gear in front of the gears.
    const short = changed(
      '1 0 0 -55 0 0 1 0 1 0 0 0 0 -1 3707.dat',
      '1 71 0 -45 0 0 1 0 1 0 0 0 0 -1 44294.dat',
    ).replace(
      '1 16 -20 -45 -220 0.978148 0 0.207912 0 1 0 -0.207912 0 0.978148 claw-right.ldr',
      '1 71 0 -130 -270 1 0 0 0 1 0 0 0 1 4716.dat\n1 16 -20 -45 -220 0.978148 0 0.207912 0 1 0 -0.207912 0 0.978148 claw-right.ldr',
    );
    for (const finger of check(short)) expect(finger.problems).toEqual([]);
  });

  it('does not check parts whose holes it does not have, and says how many', () => {
    // Without the motor's and the gears' files: one part of each finger is not checked, and it
    // cannot see the turning hub or the gears, so it says nothing about what turns the axles.
    const none: FileSource = (name) =>
      /^(54696|94925)\.dat$/.test(name) ? null : libraryFiles(name);
    expect(check(claw, none)).toEqual([
      { submodel: 'claw-right.ldr', problems: [], unchecked: 1 },
      { submodel: 'claw-left.ldr', problems: [], unchecked: 1 },
    ]);
  });
});

describe('the axle pin 43093, whose two halves differ', () => {
  /** How far a file's drawing reaches along its own X axis, through its sub-parts. */
  const reach = (name: string, m: readonly number[] = [1, 0, 0], at = 0): [number, number] => {
    let [low, high] = [Infinity, -Infinity];
    const take = (from: number, to = from) => {
      low = Math.min(low, from);
      high = Math.max(high, to);
    };
    for (const line of libraryFiles(name) ?? []) {
      const words = line.trim().split(/\s+/);
      const n = words.slice(2).map(Number);
      const x = (p: readonly number[]) => m[0]! * p[0]! + m[1]! * p[1]! + m[2]! * p[2]!;
      if (words[0] === '1') {
        const row = [0, 1, 2].map((c) => x([n[3 + c]!, n[6 + c]!, n[9 + c]!]));
        take(...reach(words.slice(14).join(' '), row, at + x(n)));
      } else if (words[0] === '3' || words[0] === '4') {
        for (let i = 0; i + 2 < n.length; i += 3) take(at + x(n.slice(i, i + 3)));
      }
    }
    return [low, high];
  };
  /** The X row of the matrix, and the X place, with which the pin's file places a sub-part. */
  const placed = (subpart: string): [number, number] => {
    const line = libraryFiles('43093.dat')!.find((each) => each.trim().endsWith(subpart))!;
    const n = line.trim().split(/\s+/).slice(2).map(Number);
    return reach(subpart, n.slice(3, 6), n[0]);
  };

  it('is drawn with its round half on −X and its axle half on +X', () => {
    const [roundFrom, roundTo] = placed('confric4.dat');
    const [axleFrom, axleTo] = placed('axleend20.dat');
    expect(roundFrom).toBeCloseTo(-20, 0);
    expect(roundTo).toBeLessThanOrEqual(0.5);
    expect(axleFrom).toBeGreaterThanOrEqual(-0.5);
    expect(axleTo).toBeCloseTo(19.5, 0);
  });

  it('locks the part on its axle half, and only pins the part on its round half', () => {
    // A 2-hole beam's axle hole on one half, a 3-hole beam's round hole on the other.
    const cross = partHoles('60483').find((hole) => hole.kind === 'axle')!;
    const round = partHoles('32523').find((hole) => hole.kind === 'round')!;
    const middle = (hole: typeof cross, axis: 0 | 1 | 2) => (hole.a[axis] + hole.b[axis]) / 2;
    /** A beam whose given hole (along its own Y) lies on the pin's X axis, `x` from its middle. */
    const beam = (part: string, hole: typeof cross, x: number) =>
      `1 0 ${x - middle(hole, 1)} ${middle(hole, 0)} ${-middle(hole, 2)} 0 1 0 -1 0 0 0 0 1 ${part}.dat`;
    const howOf = (crossAt: number) => {
      const read = readLdraw(
        ['1 19 0 0 0 1 0 0 0 1 0 0 0 1 43093.dat', beam('60483', cross, crossAt)]
          .concat(beam('32523', round, -crossAt))
          .join('\n'),
        'pin.ldr',
      );
      if (!read.ok) throw new Error(read.message);
      return Object.fromEntries(
        shaftConnections(read.model).flatMap((s) => s.through.map((t) => [t.name, t.how])),
      );
    };
    expect(howOf(10)).toEqual({ '60483': 'locked', '32523': 'pin' });
    // The other way round it could not be pushed together: neither half fits its hole.
    expect(howOf(-10)).toEqual({ '60483': 'pin in an axle hole', '32523': 'turns' });
  });
});
