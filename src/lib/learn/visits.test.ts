import { describe, expect, it } from 'vitest';
import type { Frame } from '../sim/engine';
import type { SimResult } from '../sim/runner';
import {
  VISIT_FADE_MS,
  checkRun,
  firstVisit,
  visitFades,
  visitReached,
  visitZones,
  visitsOf,
  type Visit,
} from './check';
import { levelTrials, type Goal, type Trial } from './level';
import { findLevel } from './projects';
import {
  FADED_SHARE,
  MAT_RGB,
  SCENE_RGB,
  fadedRgb,
  scenePixels,
  sceneUnder,
  type Scene,
} from './scene';
import { flag, town, zone } from './units/town';

/** A run through these places, one frame every 20 ms, as the simulation records them. */
const run = (points: readonly (readonly [number, number])[]): SimResult => {
  const frames: Frame[] = points.map(([xMm, yMm], i) => ({
    t: i * 20,
    pose: { xMm, yMm, headingDeg: 0 },
  }));
  return {
    frames,
    events: [],
    end: { reason: 'finished' },
    timeMs: frames.at(-1)?.t ?? 0,
    sensorsMissing: [],
    wallContacts: [],
    physics: null,
    programDrive: null,
  };
};

/** Flag 1 around (300, 300), flag 2 around (500, 300), flag 3 around (900, 700): 100 mm squares. */
const SCENE: Scene = town([
  flag('flag-1', 'flag 1', 300, 300),
  flag('flag-2', 'flag 2', 500, 300),
  flag('flag-3', 'flag 3', 900, 700),
  zone('green', 'Green house', 'goal', 'green', 1000, 100, 150, 150),
  { ...zone('line', 'the line', 'plain', 'red', 0, 600, 1200, 10), hidden: true },
]);

const trial = (goals: readonly Goal[]): Trial => ({ label: 'The mat', scene: SCENE, goals });

const FLAG_1 = SCENE.zones[0]!;

describe('a flag’s first visit', () => {
  it('is the first frame with the robot’s middle over it, its edge counting', () => {
    // Up to the flag's left edge (x 250) at the third frame, then on through it.
    const through = run([
      [200, 300],
      [230, 300],
      [250, 300],
      [280, 300],
    ]);
    expect(firstVisit(FLAG_1, through.frames)).toBe(40);
  });

  it('stays the first time when the robot leaves and comes back', () => {
    const back = run([
      [200, 300],
      [300, 300],
      [420, 300],
      [300, 300],
      [300, 320],
    ]);
    expect(firstVisit(FLAG_1, back.frames)).toBe(20);
  });

  it('is null for a flag the robot never reached', () => {
    expect(firstVisit(FLAG_1, run([[200, 300]]).frames)).toBeNull();
    // Its outline may brush the flag: only its middle counts.
    expect(firstVisit(FLAG_1, run([[240, 300]]).frames)).toBeNull();
  });
});

describe('the flags a level shows as visited', () => {
  const goals: Goal[] = [
    { kind: 'visit', zone: 'flag-1' },
    { kind: 'visit', zone: 'flag-2' },
    { kind: 'robot-in', zone: 'green' },
    { kind: 'visit', zone: 'flag-3' },
    { kind: 'visit', zone: 'line' },
    { kind: 'visit', zone: 'flag-1' },
  ];

  it('are the zones its "visit" goals name, each once, and not a hidden place', () => {
    expect(visitZones(trial(goals)).map((each) => each.id)).toEqual(['flag-1', 'flag-2', 'flag-3']);
    expect(visitZones(trial([{ kind: 'robot-in', zone: 'green' }]))).toEqual([]);
  });

  it('each have the time of their first visit, or null for one never reached', () => {
    const visits = visitsOf(trial(goals), [
      run([
        [150, 300],
        [300, 300],
        [400, 300],
        [500, 300],
        [300, 300],
      ]),
    ]);
    expect(visits.map(({ zone, at }) => [zone.id, at])).toEqual([
      ['flag-1', 20],
      ['flag-2', 60],
      ['flag-3', null],
    ]);
  });

  it('may be reached at the same moment: two flags under the robot’s middle at once', () => {
    // A fourth flag lying over most of flag 1: the robot's middle reaches both in one frame.
    const scene: Scene = { ...SCENE, zones: [...SCENE.zones, flag('flag-4', 'flag 4', 320, 300)] };
    const both = visitsOf(
      {
        label: 'The mat',
        scene,
        goals: [
          { kind: 'visit', zone: 'flag-1' },
          { kind: 'visit', zone: 'flag-4' },
        ],
      },
      [
        run([
          [200, 300],
          [310, 300],
        ]),
      ],
    );
    expect(both.map(({ at }) => at)).toEqual([20, 20]);
    expect(visitReached(both, 0, 20)).toBe(true);
  });

  it('in a level with two robots, are visited by the robot each goal is about', () => {
    const teamGoals: Goal[] = [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2', robot: 'B' },
      // Both robots must pass flag 3.
      { kind: 'visit', zone: 'flag-3' },
      { kind: 'visit', zone: 'flag-3', robot: 'B' },
    ];
    // Robot A passes flags 1 and 3 (and flag 2, which is robot B's to pass).
    const a = run([
      [300, 300],
      [500, 300],
      [900, 700],
    ]);
    // Robot B passes flag 3 later, and never flag 1 (robot A's).
    const b = run([
      [1100, 700],
      [1000, 700],
      [950, 700],
      [900, 700],
      [500, 300],
    ]);
    const visits = visitsOf(trial(teamGoals), [a, b]);
    expect(visits.map(({ zone, at }) => [zone.id, at])).toEqual([
      ['flag-1', 0],
      ['flag-2', 80],
      // Robot A at 40 ms, robot B at 40 ms (x 950 is flag 3's edge): both by then.
      ['flag-3', 40],
    ]);
    // Robot B never at flag 3: it is not visited, though robot A was there.
    const late = visitsOf(trial(teamGoals), [a, run([[1100, 700]])]);
    expect(late.map(({ at }) => at)).toEqual([0, null, null]);
    // One robot: its run meets every goal, as checkRun checks a level without a partner.
    expect(visitsOf(trial(teamGoals), [a]).map(({ at }) => at)).toEqual([0, 20, 40]);
  });

  it('agree with the check of every "visit" goal on a level’s mat', () => {
    // Level 1-10, Bonus: Zigzag, driven a little short of flag 3.
    const level = findLevel('moves-10')!;
    const [shown] = levelTrials(level);
    const zigzag = run([
      [150, 250],
      [250, 350],
      [350, 450],
      [450, 350],
      [550, 250],
      [650, 350],
      [690, 390],
    ]);
    const verdict = checkRun(
      level,
      zigzag,
      { blocks: [], loose: 0, hasStart: true },
      { minX: -70, maxX: 110, minY: -65, maxY: 65 },
      shown,
    );
    const visits = visitsOf(shown!, [zigzag]);
    const checked = verdict.goals.filter((each) => each.goal.kind === 'visit');
    expect(checked.map((each) => each.ok)).toEqual([true, true, false]);
    expect(visits.map(({ at }) => at !== null)).toEqual(checked.map((each) => each.ok));
  });
});

describe('a visited flag on the page', () => {
  const visits: Visit[] = [
    { zone: FLAG_1, at: 1000 },
    { zone: SCENE.zones[1]!, at: 1000 },
    { zone: SCENE.zones[2]!, at: null },
  ];

  it('is bright before its visit and faded from then on, scrubbed back too', () => {
    expect(visitFades(visits, 999, false)).toEqual([0, 0, 0]);
    expect(visitFades(visits, 1000, false)).toEqual([1, 1, 0]);
    expect(visitFades(visits, 5000, false)).toEqual([1, 1, 0]);
    // Back to the start (Watch again): bright again.
    expect(visitFades(visits, 0, false)).toEqual([0, 0, 0]);
  });

  it('fades in as the run plays, over a moment of the run’s time', () => {
    expect(visitFades(visits, 1000 + VISIT_FADE_MS / 2, true)).toEqual([0.5, 0.5, 0]);
    expect(visitFades(visits, 1000 + VISIT_FADE_MS, true)).toEqual([1, 1, 0]);
  });

  it('chimes once as the run plays on past its first visit, never going back', () => {
    // Two flags at once: one chime.
    expect(visitReached(visits, 980, 1000)).toBe(true);
    expect(visitReached(visits, 1000, 1020)).toBe(false);
    expect(visitReached(visits, 0, 999)).toBe(false);
    // Watch again: the time goes back to 0, past the visit, and nothing chimes.
    expect(visitReached(visits, 5000, 0)).toBe(false);
    // A flag never reached never chimes.
    expect(visitReached([visits[2]!], 0, 1e9)).toBe(false);
  });
});

describe('a faded flag’s picture', () => {
  it('keeps about 2 in 5 of its colour over the mat’s white', () => {
    const [r, g, b] = fadedRgb('yellow');
    const kept = (value: number, k: 0 | 1 | 2) =>
      (value - MAT_RGB[k]) / (SCENE_RGB.yellow[k] - MAT_RGB[k]);
    expect(kept(g, 1)).toBeCloseTo(FADED_SHARE, 1);
    expect(kept(b, 2)).toBeCloseTo(FADED_SHARE, 1);
    expect(r).toBeGreaterThanOrEqual(SCENE_RGB.yellow[0]);
  });

  it('is the mat’s picture under the flag, the flag alone faded', () => {
    // A road across a flag, and a zone over its corner: all drawn as on the whole mat.
    const scene: Scene = {
      ...SCENE,
      zones: [...SCENE.zones, zone('corner', 'corner', 'plain', 'blue', 330, 330, 60, 60)],
      roads: [
        {
          points: [
            [200, 280],
            [420, 310],
          ],
          widthMm: 20,
        },
      ],
    };
    const perMm = 2;
    const whole = scenePixels(scene, perMm);
    const under = scenePixels(sceneUnder(scene, FLAG_1), perMm);
    const fadedUnder = scenePixels(sceneUnder(scene, FLAG_1), perMm, new Set([FLAG_1.id]));
    expect([under.width, under.height]).toEqual([FLAG_1.widthMm * perMm, FLAG_1.heightMm * perMm]);
    const left = FLAG_1.xMm * perMm;
    const top = (scene.heightMm - FLAG_1.yMm - FLAG_1.heightMm) * perMm;
    let unlikeTheMat = 0;
    let unlikeFaded = 0;
    const seen = new Set<string>();
    for (let row = 0; row < under.height; row += 1) {
      for (let col = 0; col < under.width; col += 1) {
        const i = (row * under.width + col) * 4;
        const j = ((top + row) * whole.width + left + col) * 4;
        const pixel = [0, 1, 2].map((k) => under.data[i + k]!);
        if (pixel.some((value, k) => value !== whole.data[j + k])) unlikeTheMat += 1;
        const faded = [0, 1, 2].map((k) => fadedUnder.data[i + k]!);
        seen.add(pixel.join(',')).add(faded.join(','));
        // Where the flag was yellow it is faded; the road and the corner zone are as they were.
        const wasYellow = pixel.every((value, k) => value === SCENE_RGB.yellow[k]);
        const want = wasYellow ? fadedRgb('yellow') : pixel;
        if (faded.some((value, k) => value !== want[k])) unlikeFaded += 1;
      }
    }
    expect(unlikeTheMat).toBe(0);
    expect(unlikeFaded).toBe(0);
    for (const colour of [SCENE_RGB.yellow, fadedRgb('yellow'), SCENE_RGB.blue, [24, 24, 27]]) {
      expect(seen).toContain(colour.join(','));
    }
  });
});
