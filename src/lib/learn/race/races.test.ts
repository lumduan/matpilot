import { describe, expect, it } from 'vitest';
import { EN } from '../../i18n/en';
import { TWO_PLANS } from '../projects/two-plans';
import { JOBS, type JobId } from './jobs';
import { PICTURES } from './pictures';
import { column, holds, jobsOf, place, plan, WAIT, type Plan } from './plan';
import { boxesOf, placesFor, RACE_IDS, RACES, type RaceId } from './races';
import {
  chartTime,
  decidingJobs,
  isBest,
  PRESSES,
  run,
  slackOf,
  sparedJobs,
  versionMissed,
  winner,
} from './run';
import { sceneOf } from './scenes';

/** Every plan a child can make in an act, by the places the page shows and no others. */
function everyPlan(race: RaceId, act: number, from: Plan): Plan[] {
  const found = new Map<string, Plan>([[JSON.stringify(from.levels), from]]);
  const next = [from];
  while (next.length > 0) {
    const at = next.pop()!;
    for (const job of boxesOf(race, act, at)) {
      for (const where of placesFor(race, act, at, job)) {
        const made = place(at, job, where);
        const key = JSON.stringify(made.levels);
        if (found.has(key)) continue;
        found.set(key, made);
        next.push(made);
      }
    }
  }
  const plans = [...found.values()];
  if (RACES[race].control === 'choose') {
    const machines = boxesOf(race, act, from);
    return plans.flatMap((each) => [null, ...machines].map((fast) => ({ ...each, fast })));
  }
  if (RACES[race].acts[act]!.spare !== 'wait') return plans;
  return plans.flatMap((each) =>
    holds(each, 'wait')
      ? Array.from({ length: WAIT.max - WAIT.min + 1 }, (_, i) => ({ ...each, wait: WAIT.min + i }))
      : [each],
  );
}

const start = (race: RaceId) => RACES[race].acts[0].start;
const ai = (race: RaceId, act = 0) => RACES[race].acts[act]!.ai;

/** A plan as good as there is, for each race: what the videos end with. */
const BEST: Readonly<Record<RaceId, Plan>> = {
  eggs: plan([['pot']], [['boil'], ['chop', 'toast']]),
  bell: plan([['stir1', 'stir2', 'stir3'], ['look']]),
  tray: { ...start('tray'), fast: 'stamp' },
  bridge: plan([
    ['redLeft', 'redRight'],
    ['blueLeft', 'blueRight'],
  ]),
  lift: column('floor2', 'floor3', 'floor4', 'floor5'),
  dinner: {
    ...plan(
      [
        ['bread', 'breadOn'],
        ['wait', 'egg'],
      ],
      [['eggOn']],
    ),
    wait: 5,
  },
};

describe('the six races (ADR 0040)', () => {
  it('has one level for each race, in the videos’ order', () => {
    expect(TWO_PLANS.levels.map((level) => level.race)).toEqual([...RACE_IDS]);
  });

  it('has a picture and words for every job', () => {
    for (const job of Object.values(JOBS)) {
      expect(PICTURES[job.picture]).toBeTruthy();
      expect(EN[job.word]).toBeTruthy();
      expect(EN[job.name]).toBeTruthy();
    }
  });

  it.each(RACE_IDS)('%s: the best plan passes, and the first plan and the AI’s say why', (race) => {
    expect(isBest(race, 0, BEST[race])).toBe(true);
    expect(isBest(race, 0, start(race))).toBe(false);
  });

  it.each(RACE_IDS)('%s: no plan a child can make is better than the best one', (race) => {
    const { best } = RACES[race];
    const plans = everyPlan(race, 0, start(race));
    const good = plans.filter((each) => isBest(race, 0, each));
    expect(good.length).toBeGreaterThan(0);
    expect(plans.length).toBeGreaterThan(good.length);
    // Every plan can be made from any other: the best one by moving boxes, and back.
    expect(plans.map((each) => JSON.stringify(each.levels))).toContain(
      JSON.stringify(BEST[race].levels),
    );
    for (const each of plans) {
      const outcome = run(race, each);
      if (!outcome.ok) continue;
      if (race === 'lift') expect(outcome.waits!.average).toBeGreaterThanOrEqual(best);
      else expect(outcome.end).toBeGreaterThan(best - 0.01);
    }
  });

  it('never makes a plan with a box lost or twice in it', () => {
    for (const race of RACE_IDS) {
      const { spare } = RACES[race].acts[0];
      const boxes = [...jobsOf(start(race))].sort();
      for (const each of everyPlan(race, 0, start(race))) {
        const jobs = jobsOf(each).filter((job) => job !== spare || !boxes.includes(job));
        expect(jobs.filter((job) => job !== spare).sort()).toEqual(boxes);
        expect(each.levels.every((level) => level.every((branch) => branch.length > 0))).toBe(true);
      }
    }
  });

  it('draws a scene at any moment of any plan’s run, with no hole in its numbers', () => {
    for (const race of RACE_IDS) {
      const acts = RACES[race].acts.map((act, i) => [i, act.start ?? BEST[race], act.ai] as const);
      for (const [act, mine, theirs] of acts) {
        for (const each of [mine, theirs, BEST[race]]) {
          const outcome = run(race, each, { act });
          for (let i = -1; i <= 40; i += 1) {
            expect(sceneOf(outcome, (outcome.end * i) / 40)).not.toMatch(/NaN|undefined|Infinity/);
          }
        }
      }
    }
  });
});

describe('race 4, the sliders in the scene', () => {
  it('leaves both on the other bank, in the picture, until the slower one is across', () => {
    const outcome = run('bridge', BEST.bridge);
    const svg = sceneOf(outcome, outcome.end);
    const [blue, red] = [...svg.matchAll(/translate\(([-\d.]+) [-\d.]+\) scale\(-?1\.7/g)].map(
      (m) => Number(m[1]),
    );
    expect(blue).toBe(360 - 322);
    expect(red).toBe(322);
  });
});

describe('race 1, while the eggs boil', () => {
  it('takes 30 with one job after another, 30 the AI’s way, and 21 at best', () => {
    expect(run('eggs', start('eggs')).end).toBe(30);
    expect(run('eggs', ai('eggs')).end).toBe(30);
    expect(winner(run('eggs', start('eggs')), run('eggs', ai('eggs')))).toBe('none');
    expect(run('eggs', BEST.eggs).end).toBe(21);
  });

  it('says what is wrong, and stops there', () => {
    const hands = run('eggs', plan([['pot']], [['boil']], [['chop'], ['toast']]));
    expect(hands).toMatchObject({ ok: false, fault: { why: 'race.fault.hands', at: 21 } });
    const early = run('eggs', plan([['boil'], ['pot']], [['chop']], [['toast']]));
    expect(early.fault).toMatchObject({ why: 'race.fault.potFirst', at: 0, jobs: ['boil'] });
  });

  it('shows the pot and the eggs as the critical path', () => {
    expect(decidingJobs('eggs', BEST.eggs)).toEqual(['pot', 'boil']);
    expect(sparedJobs('eggs', BEST.eggs)).toEqual(['chop', 'toast']);
    expect(slackOf('eggs', BEST.eggs, 'chop')).toBe(11);
  });
});

describe('race 2, it will call you', () => {
  const seen = (each: Plan, version: number) =>
    run('bell', each, { version }).guests.filter((guest) => guest.seen !== null).length;

  it('misses quick presses by looking once a round, in every set', () => {
    for (let version = 0; version < PRESSES.length; version += 1) {
      expect(seen(ai('bell'), version)).toBeLessThan(3);
    }
    // Seven seconds, a quick press: the look at five and the look at ten both miss it.
    const quick = run('bell', ai('bell'), { version: 0 }).guests[1]!;
    expect(quick).toMatchObject({ from: 7, seen: null });
  });

  it('is found out by some set, whatever moment one look is at', () => {
    for (const each of everyPlan('bell', 0, start('bell'))) {
      const missed = versionMissed(each);
      const beside = run('bell', each).ok && isBest('bell', 0, each);
      expect(missed === null).toBe(beside);
    }
  });

  it('notices everybody with the bell beside all the stirring, and stirs as long', () => {
    for (let version = 0; version < PRESSES.length; version += 1) {
      const outcome = run('bell', BEST.bell, { version });
      expect(outcome.end).toBe(15);
      expect(outcome.guests.map((guest) => guest.seen)).toEqual(
        PRESSES[version]!.map((press) => press.from),
      );
    }
    expect(winner(run('bell', BEST.bell), run('bell', ai('bell')))).toBe('me');
  });

  it('has a quick press in every third of the time, in some set', () => {
    for (const [from, to] of [
      [0, 5],
      [5, 10],
      [10, 15],
    ] as const) {
      const quick = PRESSES.flat().filter(
        (press) => press.to - press.from < 0.5 && press.from >= from && press.from < to,
      );
      expect(quick.length).toBeGreaterThan(0);
    }
  });

  it('cannot stir twice with one spoon', () => {
    const both = plan([['stir1'], ['stir2']], [['stir3']], [['look']]);
    expect(run('bell', both).fault).toMatchObject({ why: 'race.fault.spoon' });
  });
});

describe('race 3, the slowest one decides', () => {
  it('takes 30, whichever other machine is quicker, and 24 with the stamp', () => {
    const times = [null, 'press', 'check', 'stamp'].map(
      (fast) => run('tray', { ...start('tray'), fast: fast as JobId | null }).end,
    );
    expect(times).toEqual([30, 30, 30, 24]);
    expect(run('tray', ai('tray')).end).toBe(24);
    expect(winner(run('tray', start('tray')), run('tray', ai('tray')))).toBe('ai');
  });

  it('has the check to spare, and the press now decides too', () => {
    expect(sparedJobs('tray', BEST.tray)).toEqual(['check']);
    expect(decidingJobs('tray', BEST.tray)).toEqual(['press', 'stamp', 'turn']);
  });
});

describe('race 4, after you', () => {
  it('gets both across in 3.6 when both take the same half first, and never when not', () => {
    const plans = everyPlan('bridge', 0, start('bridge'));
    expect(plans).toHaveLength(4);
    for (const each of plans) {
      const [red, blue] = each.levels[0]!;
      const same = red![0]!.endsWith('Left') === blue![0]!.endsWith('Left');
      const outcome = run('bridge', each);
      expect(outcome.never).toBe(!same);
      expect(outcome.ok).toBe(same);
      if (same) expect(outcome.end).toBeCloseTo(3.6);
    }
    expect(run('bridge', start('bridge')).never).toBe(true);
  });

  it('lets the one who stands at the half have it first', () => {
    const left = run('bridge', BEST.bridge);
    expect(left.steps.map((step) => Number(step.from.toFixed(1)))).toEqual([0, 0.9, 1.8, 2.7]);
    const right = plan([
      ['redRight', 'redLeft'],
      ['blueRight', 'blueLeft'],
    ]);
    const steps = run('bridge', right).steps;
    expect(steps.map((step) => Number(step.from.toFixed(1)))).toEqual([1.8, 2.7, 0, 0.9]);
  });

  it('has an AI that tries for ever in step, and gets across in 8.9 once one waits 5', () => {
    const first = run('bridge', ai('bridge'));
    expect(first).toMatchObject({ never: true, ok: false, end: 60 });
    expect(Math.ceil(first.rounds)).toBe(12);
    const mended = run('bridge', ai('bridge', 1), { act: 1 });
    expect(mended.ok).toBe(true);
    expect(mended.end).toBeCloseTo(8.9);
    // Blue goes in after red is across.
    const at = (job: JobId) => mended.steps.find((step) => step.job === job)!;
    expect(at('redOver').to).toBeCloseTo(6.9);
    expect(at('blueOver').from).toBeCloseTo(7.1);
    expect(winner(run('bridge', start('bridge')), first)).toBe('none');
    expect(winner(run('bridge', BEST.bridge, { act: 1 }), mended)).toBe('me');
  });
});

describe('race 5, who does the lift fetch first', () => {
  it('has 7.5 on average as pressed, and 2.5 the nearest first', () => {
    const pressed = run('lift', start('lift'));
    expect(pressed.steps.map((step) => step.to)).toEqual([4, 7, 9, 10]);
    expect(pressed.waits).toEqual({ average: 7.5, longest: 10 });
    expect(run('lift', ai('lift')).waits).toEqual({ average: 2.5, longest: 4 });
  });

  it('has one best order on the quiet day, the AI’s: a draw', () => {
    const plans = everyPlan('lift', 0, start('lift'));
    expect(plans).toHaveLength(24);
    expect(plans.filter((each) => isBest('lift', 0, each)).map(jobsOf)).toEqual([
      jobsOf(BEST.lift),
    ]);
    expect(winner(run('lift', BEST.lift), run('lift', ai('lift')))).toBe('none');
  });

  it('forgets floor 5 on the busy day the AI’s way, and nobody once it has a box', () => {
    const forgets = run('lift', ai('lift', 1), { act: 1 });
    expect(forgets.waits!.longest).toBeNull();
    // Its average looks better than any plan's that forgets nobody.
    expect(forgets.waits!.average).toBeLessThan(3);
    const from = RACES.lift.acts[1]!.start!;
    expect(isBest('lift', 1, from)).toBe(false);
    for (const each of everyPlan('lift', 1, from)) {
      const outcome = run('lift', each, { act: 1 });
      expect(isBest('lift', 1, each)).toBe(holds(each, 'floor5'));
      if (!holds(each, 'floor5')) continue;
      // A round of the three floors, or a little more before the first.
      expect(outcome.waits!.longest).toBeGreaterThanOrEqual(8);
      expect(outcome.waits!.longest).toBeLessThan(9.1);
      expect(winner(outcome, forgets)).toBe('me');
    }
  });
});

describe('race 6, dinner at six', () => {
  it('takes 16 one arm after the other, and crashes at 6 the AI’s way', () => {
    expect(run('dinner', start('dinner')).end).toBe(16);
    expect(run('dinner', ai('dinner')).fault).toMatchObject({
      why: 'race.fault.plate',
      at: 6,
      crash: true,
    });
    expect(winner(run('dinner', start('dinner')), run('dinner', ai('dinner')))).toBe('me');
  });

  it('is not done at 12 with a cold egg', () => {
    const cold = plan([['bread'], ['egg']], [['breadOn']], [['eggOn']]);
    const outcome = run('dinner', cold);
    expect(outcome).toMatchObject({ ok: true, end: 12, cold: 5 });
    expect(isBest('dinner', 0, cold)).toBe(false);
    expect(run('dinner', BEST.dinner)).toMatchObject({ ok: true, end: 12, cold: 0 });
  });

  it('counts a box as late by trying, over the plate too', () => {
    // The bread's branch is over at 9 and the egg's at 12, but the plate is taken from 9 on.
    const beside = {
      ...plan([
        ['bread', 'breadOn'],
        ['wait', 'egg', 'eggOn'],
      ]),
      wait: 5,
    };
    expect(isBest('dinner', 0, beside)).toBe(true);
    expect(slackOf('dinner', beside, 'bread')).toBe(0);
    expect(decidingJobs('dinner', beside)).toEqual(['bread', 'breadOn', 'eggOn']);
    expect(decidingJobs('dinner', BEST.dinner)).toEqual(['bread', 'breadOn', 'eggOn']);
  });
});

describe('a run on its chart', () => {
  it('goes from the top to the bottom, round by round', () => {
    const tray = run('tray', start('tray'));
    expect(chartTime(tray, 7)).toBe(2);
    expect(chartTime(tray, 30)).toBe(5);
    const lift = run('lift', ai('lift', 1), { act: 1 });
    expect(chartTime(lift, 2.5)).toBeCloseTo(0.5);
    const busy = run('lift', column('floor2', 'floor1', 'floor5'), { act: 1 });
    // From floor 5 back to floor 2, three floors, on a box that is one floor high.
    expect(chartTime(busy, 7.5)).toBeCloseTo(0.5);
    const stuck = run('bridge', start('bridge'));
    expect(chartTime(stuck, 1.7)).toBeCloseTo(0.9);
  });
});
