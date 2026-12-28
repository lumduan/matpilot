/**
 * The small changes to try on one block (ADR 0039): other numbers, the other direction, another
 * choice on a menu. Only what a child could do in one go with the block that is there.
 */
import { SENSOR_COLOR_OPTIONS } from '../../blocks/pybricks';
import type { Trial } from '../level';
import { menusIn, withAt, type BlockMenu, type BlockNumber, type NumberKind } from './blocks';
import type { BlockState } from '../program';
import type { Idea } from './search';

/** One change to a block's own line, and the idea it is about. */
export interface LineChange {
  readonly block: BlockState;
  readonly idea: Idea;
}

const steps = (from: number, to: number, by: number) =>
  Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, index) => from + index * by);
const SMALL = steps(-10, 20, 1);
const once = (numbers: readonly number[]) => [...new Set(numbers)].sort((a, b) => a - b);

/** Every number to look at on paper (./reckon.ts), for a number of a kind. */
export const ON_PAPER: Readonly<Record<NumberKind, readonly number[]>> = {
  mm: steps(10, 2000, 10),
  angle: steps(-180, 180, 1),
  times: steps(1, 20, 1),
  value: once([...SMALL, ...steps(-500, 1000, 10)]),
  limit: once([...SMALL, ...steps(30, 2500, 10)]),
  place: steps(0, 2500, 10),
  seconds: [],
  speed: [],
};

/**
 * The numbers to try first where nothing works them out: one more and one less of what is counted,
 * a wait twice and half as long, another speed. None for the numbers of where and how far.
 */
export function nextNumbers({ kind, value }: BlockNumber): number[] {
  switch (kind) {
    case 'times':
      return [value + 1, value - 1].filter((n) => n >= 1);
    case 'value':
    case 'limit':
      return Math.abs(value) <= 10 && Number.isInteger(value) ? [value - 1, value + 1] : [];
    case 'seconds':
      return [value * 2, value / 2];
    case 'speed':
      return [value === 50 ? 100 : 50];
    default:
      return [];
  }
}

/** The other numbers worth a try, when working it out did not help. */
export function otherNumbers(kind: NumberKind, value: number): number[] {
  const parts = (...times: number[]) => times.map((each) => Math.round(value * each * 100) / 100);
  switch (kind) {
    case 'angle':
      return [Math.sign(value || 1) * 90, Math.sign(value || 1) * 45, -90];
    case 'mm':
      // And a small step, such as one inside a loop that looks at a sensor after each.
      return [...parts(0.75, 1.5, 0.5, 2).map(Math.round), 20];
    case 'times':
      return [value + 1, value - 1, value + 2, value - 2, value * 2].filter((n) => n >= 1);
    case 'seconds':
      return parts(2, 0.5, 4);
    case 'speed':
      return [100, 50, 20];
    case 'place':
      return [value + 100, value - 100, value + 50, value - 50];
    case 'limit':
    case 'value':
      return Math.abs(value) <= 10 && Number.isInteger(value)
        ? [value - 1, value + 1, 0]
        : parts(0.5, 2, 0.75, 1.5);
  }
}

/** What a changed number is about. */
export function numberIdea({ kind, value }: BlockNumber, to: number): Idea {
  switch (kind) {
    case 'mm':
      return 'distance';
    case 'angle':
      return Math.sign(value) * Math.sign(to) < 0 ? 'turn' : 'angle';
    case 'seconds':
      return 'time';
    default:
      return kind;
  }
}

/** The colour sensors' blocks, whose port and colour the levels let a child choose. */
const COLOUR_TYPES: ReadonlySet<string> = new Set([
  'mp_move_until',
  'mp_sensor_color_is',
  'mp_sensor_color',
  'mp_sensor_reflection',
]);

const other = <T extends string>(value: string, a: T, b: T): T | null =>
  value === a ? b : value === b ? a : null;

/** The other direction of a menu: forward or backward, the left or the right edge of a line. */
export function otherWay(block: BlockState): LineChange[] {
  return menusIn(block).flatMap(({ field, value, path }): LineChange[] => {
    const next =
      field === 'DIRECTION'
        ? other(value, 'FORWARD', 'BACKWARD')
        : field === 'EDGE'
          ? other(value, 'LEFT', 'RIGHT')
          : null;
    return next === null
      ? []
      : [{ block: withAt(block, path, next), idea: field === 'EDGE' ? 'turn' : 'direction' }];
  });
}

const OPPOSITE: Readonly<Record<string, string>> = {
  LT: 'GT',
  GT: 'LT',
  LTE: 'GTE',
  GTE: 'LTE',
  EQ: 'NEQ',
  NEQ: 'EQ',
};

/** The colours a sensor's menu has: a grey zone has no word there. */
const SEEN: ReadonlySet<string> = new Set(SENSOR_COLOR_OPTIONS.map(([, value]) => value));

/** The colours a sensor can find on this mat, as the blocks call them. */
function coloursOf({ scene }: Trial): string[] {
  const zones = scene.zones
    .filter((zone) => !zone.hidden)
    .map((zone) => zone.colour.toUpperCase())
    .filter((colour) => SEEN.has(colour));
  return [...new Set([...zones, ...(scene.roads.length > 0 ? ['LINE'] : [])])];
}

/** Another choice on a menu: a number's unit, a port or a colour the level has, more or less. */
export function otherChoices(
  block: BlockState,
  /** The menus of the level's own blocks: the ports and colours it gives. */
  offered: readonly BlockMenu[],
  trial: Trial,
): LineChange[] {
  const menus = menusIn(block);
  const out: LineChange[] = [];
  for (const menu of menus) {
    const to = (value: string, idea: Idea) =>
      out.push({ block: withAt(block, menu.path, value), idea });
    const given = [
      ...new Set(
        offered
          .filter((each) => COLOUR_TYPES.has(each.type) && each.field === menu.field)
          .map((each) => each.value),
      ),
    ];
    if (menu.field === 'UNIT' && menu.type === 'mp_move' && menu.value !== 'MM') to('MM', 'choice');
    if (COLOUR_TYPES.has(menu.type)) {
      if (menu.field === 'PORT') {
        for (const port of given) if (port !== menu.value) to(port, 'sees');
      }
      if (menu.field === 'COLOR' || menu.field === 'TARGET') {
        const able = coloursOf(trial).filter((colour) =>
          menu.field === 'TARGET' ? true : colour !== 'LINE',
        );
        for (const colour of new Set([...given, ...able])) {
          if (colour !== menu.value) to(colour, 'sees');
        }
      }
    }
    if (menu.type === 'mp_color' && menu.field === 'COLOR') {
      for (const colour of coloursOf(trial)) {
        if (colour !== menu.value && colour !== 'LINE') to(colour, 'sees');
      }
    }
    if (menu.type === 'logic_compare' && OPPOSITE[menu.value]) to(OPPOSITE[menu.value]!, 'limit');
    if (menu.field === 'MODE' && menu.type === 'controls_whileUntil') {
      to(menu.value === 'UNTIL' ? 'WHILE' : 'UNTIL', 'limit');
    }
    if (menu.type === 'mp_nav_line' && menu.field === 'AXIS') {
      to(menu.value === 'X' ? 'Y' : 'X', 'place');
    }
    if (menu.field === 'LEFT_PORT') {
      const right = menus.find(({ field }) => field === 'RIGHT_PORT');
      if (right) {
        const crossed = withAt(block, menu.path, right.value);
        out.push({ block: withAt(crossed, right.path, menu.value), idea: 'turn' });
      }
    }
  }
  return out;
}
