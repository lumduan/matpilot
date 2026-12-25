import { describe, expect, it } from 'vitest';
import type { JobId } from './jobs';
import { GAP, layoutOf, scaleFor, type ChartLayout } from './layout';
import { plan, type Plan } from './plan';
import { boxesOf, placesFor, RACE_IDS, RACES, type RaceId } from './races';
import { run } from './run';

const draw = (
  race: RaceId,
  mine: Plan,
  width: number,
  picked: JobId | null = null,
  act = 0,
): ChartLayout => {
  const outcome = run(race, mine, { act });
  return layoutOf({
    plan: mine,
    outcome,
    scale: scaleFor([outcome, run(race, RACES[race].acts[act]!.ai, { act })], RACES[race]),
    width,
    ai: false,
    side: race === 'bell' ? 'guests' : outcome.rounds > 1 ? 'loop' : null,
    picked,
    places: picked ? placesFor(race, act, mine, picked) : [],
    deciding: [],
    path: true,
  });
};

// A phone with both charts, a phone with one, and a computer.
const WIDTHS = [171, 334, 594] as const;

describe('a race’s chart', () => {
  it.each(RACE_IDS)('%s: every box is inside, and none on another', (race) => {
    for (const width of WIDTHS) {
      for (const [act, { start, ai }] of RACES[race].acts.entries()) {
        for (const each of [start, ai]) {
          if (!each) continue;
          const { boxes, height } = draw(race, each, width, null, act);
          boxes.forEach((box, i) => {
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
            expect(box.y + box.height).toBeLessThan(height);
            // Room for a picture and a word, and for a finger.
            expect(box.height).toBeGreaterThanOrEqual(RACES[race].lowest - 0.01);
            expect(box.width).toBeGreaterThan(44);
            for (const other of boxes.slice(i + 1)) {
              const apart =
                box.x + box.width <= other.x ||
                other.x + other.width <= box.x ||
                box.y + box.height <= other.y ||
                other.y + other.height <= box.y;
              expect(apart, `${box.step.job} on ${other.step.job}`).toBe(true);
            }
          });
        }
      }
    }
  });

  it.each(RACE_IDS)(
    '%s: every place a box may go to is drawn, inside the chart, from the top down',
    (race) => {
      for (const width of WIDTHS) {
        const { start } = RACES[race].acts[0];
        for (const job of RACES[race].control === 'move' ? boxesOf(race, 0, start) : []) {
          const places = placesFor(race, 0, start, job);
          const { slots, height } = draw(race, start, width, job);
          expect(slots).toHaveLength(places.length);
          slots.forEach((slot, i) => {
            expect(slot.x).toBeGreaterThanOrEqual(0);
            expect(slot.x + slot.width).toBeLessThanOrEqual(width);
            expect(slot.y + slot.height).toBeLessThanOrEqual(height);
            expect(slot.height).toBeGreaterThanOrEqual(28);
            expect(slot.y).toBeGreaterThanOrEqual(slots[i - 1]?.y ?? 0);
          });
        }
      }
    },
  );

  it('has the same moment at the same height in both plans, and a longer job in a taller box', () => {
    const mine = run('dinner', RACES.dinner.acts[0].start);
    const theirs = run('dinner', RACES.dinner.acts[0].ai);
    const scale = scaleFor([mine, theirs], RACES.dinner);
    const at = [0, 2, 6, 9, 12, 13, 16].map(scale);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    // Between two moments, and past the end.
    expect(scale(1)).toBeCloseTo((scale(0) + scale(2)) / 2);
    expect(scale(99)).toBe(scale(16));
    const boxes = draw('eggs', RACES.eggs.acts[0].start, 594).boxes;
    const tall = (job: JobId) => boxes.find((box) => box.step.job === job)!.height;
    expect(tall('boil')).toBeGreaterThan(tall('chop'));
    expect(tall('chop')).toBeGreaterThanOrEqual(tall('pot'));
  });

  it('shows the free time of a branch that waits, but not while a box is being moved', () => {
    const best = plan([['pot']], [['boil'], ['chop', 'toast']]);
    expect(draw('eggs', best, 594).free.map(({ text }) => text)).toEqual(['11']);
    expect(draw('eggs', best, 594, 'toast').free).toEqual([]);
  });

  it('makes room beside a box while another one is moved', () => {
    const { start } = RACES.eggs.acts[0];
    const still = draw('eggs', start, 334).boxes[0]!;
    const making = draw('eggs', start, 334, 'toast').boxes[0]!;
    expect(making.x).toBeLessThan(still.x);
    expect(making.x + making.width + GAP / 4).toBeLessThan(334 / 2 + 20);
  });

  it('draws the critical path thick', () => {
    const best = plan([['pot']], [['boil'], ['chop', 'toast']]);
    const outcome = run('eggs', best);
    const { wires } = layoutOf({
      plan: best,
      outcome,
      scale: scaleFor([outcome], RACES.eggs),
      width: 594,
      ai: false,
      side: null,
      picked: null,
      places: [],
      deciding: ['pot', 'boil'],
      path: true,
    });
    expect(wires.filter((wire) => wire.thick).length).toBeGreaterThanOrEqual(4);
    expect(wires.some((wire) => !wire.thick)).toBe(true);
  });

  it('takes the path over to the other branch where the plate is handed on', () => {
    const best = {
      ...plan([
        ['bread', 'breadOn'],
        ['wait', 'egg', 'eggOn'],
      ]),
      wait: 5,
    };
    const outcome = run('dinner', best);
    const { wires, boxes } = layoutOf({
      plan: best,
      outcome,
      scale: scaleFor([outcome], RACES.dinner),
      width: 594,
      ai: false,
      side: null,
      picked: null,
      places: [],
      deciding: ['bread', 'breadOn', 'eggOn'],
      path: true,
    });
    const [bread, egg] = (['breadOn', 'eggOn'] as const).map((job) =>
      boxes.find((box) => box.step.job === job)!,
    );
    const thick = wires.filter((wire) => wire.thick);
    expect(
      thick.some(
        (wire) => wire.path.startsWith(`M${bread!.middle} `) && wire.head?.x === egg!.middle,
      ),
    ).toBe(true);
    // The free time after the bread is not on the path.
    expect(thick.some((wire) => wire.dashed)).toBe(false);
  });
});
