/**
 * Where everything of a race's flow chart is drawn (docs/adr/0040-race-levels.md): time goes down
 * the page, on one scale for both plans, so a longer job is a taller box and the same moment is at
 * the same height in both. Numbers only; the page draws them (src/components/learn/RaceChart.tsx).
 */
import type { JobId } from './jobs';
import type { Place, Plan } from './plan';
import type { Race } from './races';
import { shown, type Outcome, type Step } from './run';

/** Between two boxes, one below the other; the chart's top, with its start pill. */
export const GAP = 26;
export const TOP = 46;
/** Below the last box: the finish pill. */
const BOTTOM = 52;

export type Scale = (time: number) => number;

/**
 * Time to height. A minute is `perUnit` high, but no box is lower than `lowest`, so a short job can
 * still hold its picture and its word.
 */
export function scaleFor(
  outcomes: readonly Outcome[],
  race: Pick<Race, 'perUnit' | 'lowest'>,
): Scale {
  const steps = outcomes.flatMap((outcome) => outcome.steps);
  const times = [...new Set([0, ...steps.flatMap((step) => [step.from, step.to])])].sort(
    (a, b) => a - b,
  );
  const heights = new Map<number, number>();
  times.forEach((time, i) => {
    const before = times[i - 1] ?? 0;
    let height = i > 0 ? heights.get(before)! + (time - before) * race.perUnit : 0;
    for (const step of steps) {
      if (step.to === time) height = Math.max(height, heights.get(step.from)! + race.lowest + GAP);
    }
    heights.set(time, height);
  });
  return (time) => {
    if (time <= 0) return TOP;
    const i = times.findIndex((each) => each >= time);
    if (i < 0) return TOP + heights.get(times.at(-1)!)!;
    const [a, b] = [times[i - 1] ?? 0, times[i]!];
    const [low, high] = [heights.get(a)!, heights.get(b)!];
    return TOP + low + (high - low) * (a === b ? 0 : (time - a) / (b - a));
  };
}

export interface Box {
  readonly step: Step;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Its middle, across. */
  readonly middle: number;
  /** Too narrow for the big picture and words. */
  readonly slim: boolean;
}

/** A line of the chart, with an arrow's head at its end when `head` is given. */
export interface Wire {
  readonly path: string;
  readonly thick: boolean;
  readonly dashed: boolean;
  readonly head?: { readonly x: number; readonly y: number };
}

export interface Slot {
  readonly place: Place;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** An area to drop into (beside, or after the last box of a branch), or a line between two boxes. */
  readonly area: boolean;
  /** Where the line is in the slot, from its top. */
  readonly bar: number;
}

export interface ChartLayout {
  readonly boxes: readonly Box[];
  readonly wires: readonly Wire[];
  /** Free time: a branch that waits, after its last box or before its first. */
  readonly free: readonly { readonly x: number; readonly y: number; readonly text: string }[];
  readonly ticks: readonly { readonly y: number; readonly text: string }[];
  readonly slots: readonly Slot[];
  /** The middle of the chart, across: where the start and the finish are. */
  readonly middle: number;
  readonly endY: number;
  readonly height: number;
  /** The way back to the start of a plan that goes round: where its arrow's head is. */
  readonly loop: { readonly path: string; readonly x: number; readonly y: number } | null;
}

export interface LayoutOptions {
  readonly plan: Plan;
  readonly outcome: Outcome;
  readonly scale: Scale;
  readonly width: number;
  /** The AI's chart is narrower: no numbers of time at its side. */
  readonly ai: boolean;
  /** What is drawn at the right side: the way back of a plan that goes round, or the guests. */
  readonly side: 'loop' | 'guests' | null;
  /** The box being moved, and where it may go. */
  readonly picked: JobId | null;
  readonly places: readonly Place[];
  /** The boxes to draw thick at the end, and whether the lines between them are thick too. */
  readonly deciding: readonly JobId[];
  readonly path: boolean;
}

export function layoutOf(options: LayoutOptions): ChartLayout {
  const { plan, outcome, scale, width, ai, side, picked, places, deciding, path } = options;
  const tight = width < 220;
  const loops = side === 'loop';
  const left = ai || tight ? (side ? 5 : 8) : 32;
  const right = loops ? (tight ? 17 : 26) : side === 'guests' ? 34 : 8;
  const inner = width - left - right;
  const middle = left + inner / 2;
  const between = tight ? 5 : 8;
  /** Column `c` of `n`: its left edge and its width. */
  const columnOf = (n: number, c: number) => {
    const each = Math.min((inner - between * (n - 1)) / n, n === 1 ? 230 : 210);
    const all = each * n + between * (n - 1);
    return { x: middle - all / 2 + c * (each + between), width: each };
  };
  const beside = places.some((where) => where.kind === 'beside');
  const boxes = outcome.steps.map((step): Box => {
    // While a box is being moved, one that could have it beside it makes room.
    const room = step.branches === 1 && beside && step.job !== picked;
    const { x, width: wide } = room ? columnOf(2, 0) : columnOf(step.branches, step.branch);
    const y = scale(step.from) + GAP / 2;
    return {
      step,
      x,
      y,
      width: wide,
      height: scale(step.to) - scale(step.from) - GAP,
      middle: x + wide / 2,
      slim: wide < 76,
    };
  });
  const boxOf = (job: JobId) => boxes.find((box) => box.step.job === job)!;
  const endY = scale(outcome.round);
  const thick = (step: Step) => path && deciding.includes(step.job);

  const wires: Wire[] = [];
  outcome.levels.forEach((level, i) => {
    const here = boxes.filter((box) => box.step.level === i);
    const [top, bottom] = [scale(level.from), scale(level.to)];
    const from = i === 0 ? TOP - 14 : top;
    const thickLast = (a: Box, b: Box) => Number(thick(a.step)) - Number(thick(b.step));
    const firsts = here.filter((box) => box.step.from - box.step.before === level.from);
    for (const box of [...firsts].sort(thickLast)) {
      const waits = box.step.before > 0;
      if (waits) {
        wires.push({
          path: `M${middle} ${from}V${top}H${box.middle}`,
          thick: false,
          dashed: false,
        });
      }
      wires.push({
        path: waits
          ? `M${box.middle} ${top}V${box.y - 7}`
          : `M${middle} ${from}V${top}H${box.middle}V${box.y - 7}`,
        thick: thick(box.step),
        dashed: waits,
        head: { x: box.middle, y: box.y },
      });
    }
    for (const box of here) {
      const next = here.find(
        (each) =>
          each.step.branch === box.step.branch && each.step.from === box.step.to && each !== box,
      );
      if (!next) continue;
      wires.push({
        path: `M${box.middle} ${box.y + box.height}V${next.y - 7}`,
        thick: thick(box.step) && thick(next.step),
        dashed: false,
        head: { x: next.middle, y: next.y },
      });
    }
    // The path may go over to another branch: the plate's next arm waits for it (race 6).
    for (const box of here.filter((each) => thick(each.step))) {
      const over = here.find(
        (each) =>
          thick(each.step) &&
          each.step.branch !== box.step.branch &&
          each.step.from === box.step.to &&
          box.step.last,
      );
      if (!over) continue;
      wires.push({
        path: `M${box.middle} ${box.y + box.height}V${scale(box.step.to)}H${over.middle}V${over.y - 7}`,
        thick: true,
        dashed: false,
        head: { x: over.middle, y: over.y },
      });
    }
    for (const box of here.filter((each) => each.step.last).sort(thickLast)) {
      const ends = thick(box.step) && box.step.free === 0;
      wires.push(
        {
          path: `M${box.middle} ${box.y + box.height}V${bottom}`,
          thick: ends,
          dashed: box.step.free > 0,
        },
        { path: `M${box.middle} ${bottom}H${middle}`, thick: ends, dashed: false },
      );
    }
  });
  wires.push({
    path: `M${middle} ${endY}V${endY + 8}`,
    thick: path && deciding.length > 0,
    dashed: false,
    head: { x: middle, y: endY + 15 },
  });
  const back = width - (tight ? 8 : 13);
  const loop = loops
    ? {
        path: `M${middle + 46} ${endY + 30}H${back}V${TOP - 30}H${middle + 40}`,
        x: middle + 34,
        y: TOP - 30,
      }
    : null;

  const free: { x: number; y: number; text: string }[] = [];
  if (!picked) {
    for (const { step, middle: x, y, height } of boxes) {
      if (step.last && step.free > 0) {
        const [a, b] = [y + height, scale(outcome.levels[step.level]!.to)];
        if (b - a > 30) free.push({ x, y: (a + b) / 2 - 3, text: shown(step.free) });
      }
      if (step.before > 0) {
        free.push({ x, y: (scale(step.from - step.before) + y) / 2, text: shown(step.before) });
      }
    }
  }

  const ticks: { y: number; text: string }[] = [];
  if (!ai && !tight) {
    const times = [...new Set(outcome.steps.flatMap((step) => [step.from, step.to]))];
    let last = -99;
    for (const time of times.sort((a, b) => a - b)) {
      if (scale(time) - last <= 15 || shown(time) === ticks.at(-1)?.text) continue;
      last = scale(time);
      ticks.push({ y: last, text: shown(time) });
    }
  }

  const slots = places.flatMap((where): Slot[] => {
    if (where.kind === 'level') {
      const { at } = where;
      const time = outcome.levels[at]?.from ?? outcome.round;
      const near = (plan.levels[at]?.length ?? 0) > 1 || (plan.levels[at - 1]?.length ?? 0) > 1;
      const half = near ? 14 : 20;
      return [
        {
          place: where,
          x: left,
          y: scale(time) - half,
          width: inner,
          height: 2 * half,
          area: false,
          bar: half - 2,
        },
      ];
    }
    if (where.kind === 'beside') {
      const box = boxOf(plan.levels[where.level]![0]![0]!);
      return [
        { place: where, ...columnOf(2, 1), y: box.y, height: box.height, area: true, bar: 0 },
      ];
    }
    if (where.kind === 'in') {
      const branch = plan.levels[where.level]![where.branch]!;
      const after = where.at === branch.length;
      const box = boxOf(branch[after ? where.at - 1 : where.at]!);
      const { x, width: wide } = box;
      if (!after) {
        const between = where.at > 0;
        return [
          between
            ? {
                place: where,
                x,
                width: wide,
                y: box.y - GAP / 2 - 18,
                height: 36,
                area: false,
                bar: 15,
              }
            : {
                place: where,
                x,
                width: wide,
                y: box.y,
                height: box.height / 2,
                area: false,
                bar: 0,
              },
        ];
      }
      // After the last box of a branch: in its free time when there is enough of it.
      const bottom = box.y + box.height;
      const room = scale(outcome.levels[where.level]!.to) - GAP / 2 - bottom;
      return [
        room > 44
          ? {
              place: where,
              x,
              width: wide,
              y: bottom + 10,
              height: Math.min(room - 10, 64),
              area: true,
              bar: 0,
            }
          : {
              place: where,
              x,
              width: wide,
              y: box.y + box.height / 2,
              height: box.height / 2,
              area: false,
              bar: box.height / 2 - 5,
            },
      ];
    }
    return [];
  });
  // From the top down, then across: the order the arrow keys and Tab go through them.
  slots.sort((a, b) => a.y - b.y || a.x - b.x);

  return {
    boxes,
    wires,
    free,
    ticks,
    slots,
    middle,
    endY,
    height: endY + BOTTOM,
    loop,
  };
}
