import { describe, expect, it } from 'vitest';
import { EN } from '../../i18n/en';
import type { JobId } from './jobs';
import { holds, jobsOf, type Place } from './plan';
import {
  canEdit,
  messageOf,
  resultOf,
  outcomeOf,
  startOf,
  step,
  type RaceMove,
  type RaceState,
} from './flow';
import { RACE_IDS, type RaceId } from './races';

/** What the page does: `run` presses the button and lets the run end. */
const play = (state: RaceState, ...moves: readonly (RaceMove | 'run')[]): RaceState =>
  moves.reduce<RaceState>(
    (now, move) =>
      move === 'run' ? step(step(now, { type: 'run' }), { type: 'finish' }) : step(now, move),
    state,
  );
const put = (job: JobId, where: Place): RaceMove => ({ type: 'place', job, where });
const beside = (level: number): Place => ({ kind: 'beside', level });
const within = (level: number, branch: number, at: number): Place => ({
  kind: 'in',
  level,
  branch,
  at,
});
const pick = (job: JobId): RaceMove => ({ type: 'pick', job });

/** The way from a race's start to both plans side by side, raced. */
const FIRST: Readonly<Record<RaceId, readonly (RaceMove | 'run')[]>> = {
  eggs: ['run'],
  bell: ['run'],
  tray: [pick('press'), 'run'],
  bridge: ['run'],
  lift: ['run'],
  dinner: ['run'],
};
const raced = (race: RaceId): RaceState =>
  play(
    startOf(race),
    ...FIRST[race],
    { type: 'meet' },
    { type: 'guess', who: 'ai' },
    { type: 'finish' },
  );

/** The better plan, move by move. */
const BETTER: Readonly<Record<RaceId, readonly (RaceMove | 'run')[]>> = {
  eggs: [put('chop', beside(1)), put('toast', within(1, 1, 1)), 'run'],
  bell: [
    put('look', beside(0)),
    put('stir2', within(0, 0, 1)),
    put('stir3', within(0, 0, 2)),
    'run',
  ],
  tray: [pick('stamp'), 'run'],
  bridge: [put('blueLeft', within(0, 1, 0)), 'run'],
  lift: [
    put('floor5', { kind: 'level', at: 4 }),
    put('floor3', { kind: 'level', at: 1 }),
    'run',
    put('floor5', { kind: 'level', at: 2 }),
    'run',
  ],
  dinner: [
    put('egg', beside(0)),
    put('breadOn', within(0, 0, 1)),
    put('eggOn', within(0, 1, 1)),
    put('wait', within(0, 1, 0)),
    { type: 'wait', seconds: 5 },
    'run',
  ],
};
/** The box that can’t be late, where another one can (in race 6’s best plan none can). */
const LATE: Readonly<Partial<Record<RaceId, JobId>>> = { eggs: 'boil', tray: 'stamp' };

describe('the way through a race', () => {
  it.each(RACE_IDS)('%s: plan, race, a better plan, the star', (race) => {
    const start = startOf(race);
    expect(start.stage).toBe('plan');
    expect(canEdit(start)).toBe(true);
    const met = play(start, ...FIRST[race], { type: 'meet' });
    expect(met.stage).toBe('guess');
    expect(canEdit(met)).toBe(false);
    const after = raced(race);
    // The first plan is no pass: there is something to make better.
    expect(after.stage).toBe('better');
    const better = play(after, ...BETTER[race]);
    const late = LATE[race];
    expect(better.stage).toBe(late ? 'late' : 'done');
    const done = late ? step(better, { type: 'late', job: late }) : better;
    expect(done.stage).toBe('done');
    expect(messageOf(done).button.act).toBe('next');
  });

  it.each(RACE_IDS)(
    '%s: says one thing and has one button in every state, in words there are',
    (race) => {
      let state = startOf(race);
      const moves: readonly (RaceMove | 'run')[] = [
        ...FIRST[race],
        { type: 'meet' },
        { type: 'guess', who: 'me' },
        { type: 'finish' },
        ...BETTER[race],
        { type: 'late', job: LATE[race] ?? 'pot' },
      ];
      for (const move of moves) {
        const { pictures, words, button } = messageOf(state);
        expect(pictures.length).toBeGreaterThan(0);
        expect(words.length).toBeGreaterThan(0);
        for (const { key } of words) expect(EN[key], key).toBeTruthy();
        expect(EN[button.words]).toBeTruthy();
        state = play(state, move);
      }
    },
  );

  it('lets a plan that cannot be done be mended, not raced', () => {
    const wrong = play(startOf('eggs'), put('toast', beside(2)), 'run');
    expect(messageOf(wrong)).toMatchObject({ tone: 'bad', words: [{ key: 'race.fault.hands' }] });
    expect(messageOf(wrong).button.act).toBe('run');
    const back = step(wrong, { type: 'undo' });
    expect(back.plan).toEqual(startOf('eggs').plan);
    expect(messageOf(play(back, 'run')).button.act).toBe('meet');
  });

  it('may race a plan that gets stuck: that is what race 4 is about', () => {
    const stuck = play(startOf('bridge'), 'run');
    expect(messageOf(stuck)).toMatchObject({ tone: 'bad', words: [{ key: 'race.say.stuck' }] });
    expect(messageOf(stuck).button.act).toBe('meet');
  });

  it('has a second part in race 4, with the child’s plan as it was', () => {
    const second = raced('bridge');
    expect(second).toMatchObject({ act: 1, newAct: true });
    expect(second.plan).toEqual(startOf('bridge').plan);
    // Both were stuck, and the AI changes one number: both are said.
    expect(messageOf(second).words.map(({ key }) => key)).toEqual([
      'race.say.stuck',
      'race.say.oneNumber',
    ]);
  });

  it('has a busy day in race 5 once the quiet day’s best order is found', () => {
    const first = raced('lift');
    expect(first).toMatchObject({ act: 0, won: 'ai' });
    const [a, b, run] = BETTER.lift;
    const second = play(first, a!, b!, run!);
    expect(second).toMatchObject({ act: 1, newAct: true, won: 'none', undo: [] });
    expect(jobsOf(second.plan)).toEqual(['floor2', 'floor1']);
    const forgets = play(second, 'run');
    expect(messageOf(forgets).words).toEqual([{ key: 'race.say.forgotten' }]);
    expect(forgets.stage).toBe('better');
  });

  it('passes a plan found before the race only after the race', () => {
    const found = play(
      startOf('eggs'),
      put('chop', beside(1)),
      put('toast', within(1, 1, 1)),
      'run',
    );
    expect(found.stage).toBe('plan');
    const after = play(found, { type: 'meet' }, { type: 'guess', who: 'me' }, { type: 'finish' });
    expect(after.stage).toBe('late');
  });
});

describe('moving boxes', () => {
  it('takes no place that is not offered, and no move while a run plays', () => {
    const start = startOf('bridge');
    expect(step(start, put('blueLeft', within(0, 0, 0))).plan).toBe(start.plan);
    const running = step(startOf('eggs'), { type: 'run' });
    expect(step(running, put('toast', beside(1)))).toBe(running);
    expect(step(running, pick('toast'))).toBe(running);
    expect(messageOf(running).button.act).toBe('skip');
  });

  it('picks a box, and lets it go again', () => {
    const picked = step(startOf('eggs'), pick('toast'));
    expect(picked.picked).toBe('toast');
    expect(messageOf(picked).button.act).toBe('leave');
    expect(step(picked, pick('toast')).picked).toBeNull();
    expect(step(picked, { type: 'pick', job: null }).picked).toBeNull();
  });

  it('takes the slider’s whole way back with one Undo', () => {
    const waits = play(startOf('dinner'), put('wait', { kind: 'level', at: 2 }));
    const slid = play(
      waits,
      ...[3, 4, 5, 6].map((seconds) => ({ type: 'wait', seconds }) as const),
    );
    expect(slid.plan.wait).toBe(6);
    const once = step(slid, { type: 'undo' });
    expect(once.plan).toEqual(waits.plan);
    expect(holds(step(once, { type: 'undo' }).plan, 'wait')).toBe(false);
  });

  it('speeds up one machine, or none, in race 3', () => {
    const start = startOf('tray');
    expect(messageOf(start).button).toMatchObject({ act: 'run', off: true });
    const press = step(start, pick('press'));
    expect(press.plan.fast).toBe('press');
    expect(messageOf(press).button.off).toBe(false);
    expect(step(press, pick('press')).plan.fast).toBeNull();
    expect(step(press, pick('check')).plan.fast).toBe('check');
    expect(step(press, pick('turn')).plan.fast).toBe('press');
  });
});

describe('which box can’t be late?', () => {
  it('says how late one with time to spare can be, and asks again', () => {
    const best = play(raced('eggs'), ...BETTER.eggs);
    const chop = step(best, { type: 'late', job: 'chop' });
    expect(chop.stage).toBe('late');
    expect(messageOf(chop).words).toEqual([{ key: 'race.late.min', values: { n: 11 } }]);
    expect(step(chop, { type: 'late', job: 'pot' }).stage).toBe('done');
  });
});

describe('a result in a few words', () => {
  it('is the time, the people seen, the average wait, or why there is none', () => {
    const of = (race: RaceId, state = startOf(race)) => resultOf(outcomeOf(state));
    expect(of('eggs')).toEqual({ key: 'race.unit.min', values: { n: '30' } });
    expect(of('bell')).toEqual({ key: 'race.result.seen', values: { n: 0, of: 3 } });
    expect(of('bridge')).toEqual({ key: 'race.result.never' });
    expect(of('lift')).toEqual({ key: 'race.unit.floors', values: { n: '7.5' } });
    expect(of('eggs', step(startOf('eggs'), put('toast', beside(2))))).toEqual({
      key: 'race.result.notDone',
    });
  });
});
