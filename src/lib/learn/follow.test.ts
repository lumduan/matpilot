/**
 * Project 2's goals (ADR 0033, "As built: project 2's levels"): `stop-gently`, the robot was
 * slow each time it stopped, and `keep-gap`, robot A follows robot B without touching it or
 * falling too far behind. Here on runs made by hand; levels.test.ts runs the levels' own.
 */
import { describe, expect, it } from 'vitest';
import type { Frame } from '../sim/engine';
import type { SimResult } from '../sim/runner';
import type { TeamResult } from '../sim/team';
import { checkRun, checkTeamRun, stopsOf, widestGap, type Outline } from './check';
import type { Goal, Level } from './level';
import { findLevel } from './projects';

/** A run along x at these speeds, mm/s, one frame every 20 ms, as the simulation records. */
function run(speeds: readonly number[], end: 'finished' | 'time' = 'finished', from = 0) {
  let x = from;
  const frames: Frame[] = [{ t: 0, pose: { xMm: x, yMm: 0, headingDeg: 0 } }];
  speeds.forEach((mmS, i) => {
    x += (mmS * 20) / 1000;
    frames.push({ t: (i + 1) * 20, pose: { xMm: x, yMm: 0, headingDeg: 0 } });
  });
  const result: SimResult = {
    frames,
    events: [],
    end: { reason: end },
    timeMs: frames.at(-1)!.t,
    sensorsMissing: [],
    wallContacts: [],
    physics: null,
    programDrive: null,
  };
  return result;
}

const times = (count: number, mmS: number) => Array.from({ length: count }, () => mmS);

describe('stopsOf', () => {
  it('finds a stop at once, from the speed the robot was going', () => {
    const stops = stopsOf(run([...times(10, 195), ...times(5, 0)]));
    expect(stops).toEqual([{ at: 220, fromMmS: expect.closeTo(195, 6) }]);
  });

  it('takes the fastest of the 40 ms before, so a stop between two frames counts in full', () => {
    // The brake came half-way through a frame: that frame moved half as far.
    const stops = stopsOf(run([...times(10, 300), 150, ...times(5, 0)]));
    expect(stops.map((stop) => Math.round(stop.fromMmS))).toEqual([300]);
  });

  it('finds a slow stop after slowing down, and the program’s end while moving', () => {
    const slowed = [...times(5, 400), 300, 200, 100, 50, ...times(10, 24)];
    expect(
      stopsOf(run([...slowed, ...times(5, 0)])).map((stop) => Math.round(stop.fromMmS)),
    ).toEqual([24]);
    // The program ended while the robot crept on: its end stopped it.
    expect(stopsOf(run(slowed)).map((stop) => [stop.at, Math.round(stop.fromMmS)])).toEqual([
      [380, 24],
    ]);
  });

  it('finds none when the time limit stopped the run, nor while the robot stood still', () => {
    expect(stopsOf(run(times(20, 195), 'time'))).toEqual([]);
    expect(stopsOf(run(times(20, 0)))).toEqual([]);
  });

  it('finds every stop of a robot that stops and goes again', () => {
    const stops = stopsOf(run([...times(5, 24), ...times(5, 0), ...times(5, 195), ...times(5, 0)]));
    expect(stops.map((stop) => [stop.at, Math.round(stop.fromMmS)])).toEqual([
      [120, 24],
      [320, 195],
    ]);
  });
});

/** The claw robot's outline, mm (../robots/shape.ts). */
const OUTLINE: Outline = { minX: -92, maxX: 91.6, minY: -63, maxY: 63 };

describe('the stop-gently goal', () => {
  const level = findLevel('cruise-2')!;
  const goal: Goal = { kind: 'stop-gently', mmS: 60 };
  const trial = { label: 'The mat', scene: level.scene, goals: [goal] };
  const shape = { blocks: [], loose: 0, hasStart: true };

  it('passes a robot that slowed down to under the limit before it stopped', () => {
    const verdict = checkRun(
      level,
      run([...times(5, 200), ...times(5, 24)]),
      shape,
      OUTLINE,
      trial,
    );
    expect(verdict.goals.map((each) => [each.ok, each.message])).toEqual([
      [true, 'The robot slowed down before it stopped.'],
    ]);
  });

  it('says when and from how fast a robot stopped hard', () => {
    const verdict = checkRun(
      level,
      run([...times(60, 195), ...times(3, 0)]),
      shape,
      OUTLINE,
      trial,
    );
    expect(verdict.goals.map((each) => [each.ok, each.message])).toEqual([
      [
        false,
        'The robot stopped hard at 1.2 s, from 195 mm/s: slow down to under 60 mm/s before it stops.',
      ],
    ]);
  });
});

/** A team's run: robot A and robot B along x, at these speeds, B starting `ahead` mm on. */
function team(
  a: readonly number[],
  b: readonly number[],
  ahead: number,
  touches: TeamResult['touches'] = [],
): TeamResult {
  const robot = (name: string, result: SimResult) => ({
    name,
    result,
    endedAt: null,
    waitingSince: null,
  });
  return {
    robots: [robot('A', run(a, 'time')), robot('B', run(b, 'time', ahead))],
    timeMs: Math.max(a.length, b.length) * 20,
    touches,
    messages: [],
  };
}

describe('the keep-gap goal', () => {
  const level: Level = findLevel('cruise-3')!;
  const goal: Goal = { kind: 'keep-gap', maxMm: 200 };
  const trial = { label: 'The mat', scene: level.scene, goals: [goal] };
  const shapes = {
    a: { blocks: [], loose: 0, hasStart: true },
    b: { blocks: [], loose: 0, hasStart: true },
  };
  // B starts 300 mm ahead: 300 − 91.6 − 92 = 116.4 mm between A's front and B's back.
  const START_GAP = 300 - 91.6 - 92;

  it('measures the widest gap between the two outlines, and when', () => {
    expect(widestGap(team(times(50, 0), times(50, 0), 300), OUTLINE).mm).toBeCloseTo(START_GAP, 6);
    // B drives off at 195 mm/s for half a second while A waits: 97.5 mm more.
    const widest = widestGap(
      team(times(50, 0), [...times(25, 195), ...times(25, 0)], 300),
      OUTLINE,
    );
    expect(widest.mm).toBeCloseTo(START_GAP + 97.5, 6);
    expect(widest.at).toBe(500);
  });

  it('passes robot A when it follows, never touching and never too far behind', () => {
    const verdict = checkTeamRun(
      level,
      team(times(50, 195), times(50, 195), 300),
      shapes,
      OUTLINE,
      trial,
    );
    expect(verdict.goals.map((each) => [each.ok, each.message])).toEqual([
      [true, 'Robot A kept its gap: it never touched robot B, nor fell more than 20 cm behind.'],
    ]);
  });

  it('says when robot A fell too far behind', () => {
    const verdict = checkTeamRun(
      level,
      team(times(50, 0), times(50, 195), 300),
      shapes,
      OUTLINE,
      trial,
    );
    expect(verdict.goals.map((each) => [each.ok, each.message])).toEqual([
      [false, 'Robot A fell 31 cm behind robot B at 1.0 s: speed up while the gap is big.'],
    ]);
  });

  it('says when robot A ran into robot B, before anything else', () => {
    const verdict = checkTeamRun(
      level,
      team(times(50, 195), times(50, 0), 300, [{ at: 620, robots: ['A', 'B'] }]),
      shapes,
      OUTLINE,
      trial,
    );
    expect(verdict.goals.map((each) => [each.ok, each.message])).toEqual([
      [false, 'Robot A ran into robot B at 0.6 s: slow down sooner as the gap closes.'],
    ]);
  });
});
