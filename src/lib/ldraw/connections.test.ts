import { english } from '../i18n/phrase';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkMoving, filesFromPacked, type FileSource } from './connections';
import { readLdraw } from './model';
import type { MovingPart } from './moving';
import { packModel, readShapeLibrary } from './pack';
import { libraryFiles } from './test-connections';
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
