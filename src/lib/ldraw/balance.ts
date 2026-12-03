/**
 * Whether a robot made from a LEGO model stands on its wheels, what else it rests on, and whether
 * its drive base's own starts and stops tip it over its wheels (ADR 0020, "The example robot,
 * balanced", and the balance note the maintainer asked for on 2026-12-03).
 *
 * How, in the ROBOT frame (./robot-from-model.ts: x forward, y left, z up from the floor, mm),
 * with each part as the box around its shape (./parts.ts):
 * - The robot's weight sits at the middle of its parts' weights (./weights.ts, centreOfMass).
 * - It stands on its drive wheels and on every part whose bottom is within FLOOR_MM of the floor
 *   while it stands level (a ball caster, a skid). If its weight is over the ground between them,
 *   seen from above, it stands level.
 * - If its weight is ahead of the wheels' axle and nothing ahead of it touches the floor (or behind
 *   it, and nothing behind), it leans that way about the axle until a part touches the floor: the
 *   part that needs the least lean. The maintainer's build of the example robot leant forward onto
 *   its colour sensors on 2026-12-03.
 * - Speeding up or slowing down pushes on the weight. About where the wheels touch the floor, a
 *   change of speed a turns the robot by a × (the weight's height) and its weight holds it by
 *   g × (how far the weight is from the axle), so a robot standing on its wheels and something
 *   behind them tips forward over its wheels when it slows down faster than
 *   g × (how far behind) ÷ (how high), and one resting on something ahead tips backward when it
 *   speeds up as fast. Its drive base's own rate is ../robots/motion.ts (cited there).
 *
 * It is a guide, not a promise: a corner of a box can touch the floor sooner than the real part
 * would, the weights are published figures at the middle of each box, and a model has no cables.
 * The robot on the floor is the test.
 */
import type { Vec3 } from './model';

/** A part with its bottom this near the floor (mm) touches it while the robot stands level. */
export const FLOOR_MM = 2;
/** Standard gravity, mm/s². */
export const GRAVITY_MM_S2 = 9806.65;
/** Corners that need this little more lean (degrees) than the first touch it together. */
const SAME_LEAN_DEG = 0.5;

/** What touches the floor. */
export interface FloorTouch {
  /** In words: "the ball caster", "the 2 colour sensors", "claw-right.ldr and claw-left.ldr". */
  readonly what: string;
  /** Where (the middle of its corners that touch), ROBOT frame, mm, as the robot stands level. */
  readonly xMm: number;
  readonly yMm: number;
  readonly zMm: number;
  /** How far the robot leans before it touches, degrees: 0 when it touches standing level. */
  readonly leanDeg: number;
}

export type Way = 'forward' | 'backward';

export interface BalanceWeight {
  /** ROBOT frame, mm. */
  readonly xMm: number;
  readonly yMm: number;
  readonly zMm: number;
  readonly grams: number;
}

export type ModelBalance =
  | {
      /** On its wheels and `on`, level; `also`: something touches the floor the other way too. */
      readonly state: 'stands';
      readonly weight: BalanceWeight;
      readonly on: FloorTouch;
      readonly also: FloorTouch | null;
      /**
       * A start or a stop that tips it over its wheels, the way that nothing touches the floor
       * (`null` when something does): onto what, and how fast a change of speed does it.
       */
      readonly tips: {
        readonly way: Way;
        readonly onto: FloorTouch | null;
        readonly atMmS2: number;
      } | null;
    }
  | {
      /** It cannot stand level: it leans `way` until `onto` touches the floor. */
      readonly state: 'leans';
      readonly weight: BalanceWeight;
      readonly way: Way;
      readonly onto: FloorTouch;
    }
  | {
      /** It falls over: past `past`, or with nothing that way to hold it. */
      readonly state: 'falls';
      readonly weight: BalanceWeight;
      readonly way: Way | 'left' | 'right';
      readonly past: FloorTouch | null;
    };

export interface BalanceInput {
  /** Every part but the drive wheels: its box's corners (ROBOT frame, mm) and what it is. */
  readonly parts: readonly { readonly corners: readonly Vec3[]; readonly what: PartName }[];
  /** The weight's middle, ROBOT frame, mm. */
  readonly weight: { readonly point: Vec3; readonly grams: number };
  readonly wheels: {
    readonly diameterMm: number;
    readonly widthMm: number;
    readonly trackMm: number;
  };
}

interface Corner {
  readonly part: number;
  readonly at: Vec3;
}

/**
 * What a part is, for the words: a part MatPilot knows ("colour sensor"), a submodel a part is in
 * ("claw-right.ldr"), or the part's number ("3713").
 */
export type PartName =
  | { readonly kind: 'label'; readonly name: string }
  | { readonly kind: 'submodel'; readonly name: string }
  | { readonly kind: 'number'; readonly name: string };

/** The words for some parts: "the colour sensor", "the 2 colour sensors, claw-right.ldr and part 3713". */
export function partsWords(names: readonly PartName[]): string {
  const count = (kind: PartName['kind']) => {
    const counts = new Map<string, number>();
    for (const each of names) {
      if (each.kind === kind) counts.set(each.name, (counts.get(each.name) ?? 0) + 1);
    }
    return [...counts];
  };
  const labels = count('label').map(([name, n]) =>
    n === 1
      ? name
      : `${n} ${name.replace(/(\S+)$/, (last) => (last.endsWith('s') ? last : `${last}s`))}`,
  );
  const submodels = count('submodel').map(([name]) => name);
  const numbers = count('number').map(([name, n]) =>
    n === 1 ? `part ${name}` : `${n} parts ${name}`,
  );
  const words = [...labels, ...submodels, ...numbers];
  const list =
    words.length <= 1
      ? (words[0] ?? '')
      : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
  return labels.length > 0 ? `the ${list}` : list;
}

const middle = (corners: readonly Corner[]): Vec3 => {
  const sum = corners.reduce<[number, number, number]>(
    (total, { at }) => [total[0] + at[0], total[1] + at[1], total[2] + at[2]],
    [0, 0, 0],
  );
  return [sum[0] / corners.length, sum[1] / corners.length, sum[2] / corners.length];
};

/** Some corners as a touch: the parts they belong to (each once), where, and the lean. */
function touchOf(
  corners: readonly Corner[],
  parts: BalanceInput['parts'],
  leanDeg: number,
): FloorTouch {
  const at = middle(corners);
  const indices = [...new Set(corners.map((corner) => corner.part))];
  return {
    what: partsWords(indices.map((index) => parts[index]!.what)),
    xMm: at[0],
    yMm: at[1],
    zMm: at[2],
    leanDeg,
  };
}

/**
 * How far the robot leans about its axle (`side` 1 forward, −1 backward) before a corner touches
 * the floor, degrees; `null` when it never does (it is within the wheels' radius of the axle).
 * The axle is `radius` above the floor; leaning by φ moves a point at (x, z − radius) from the
 * axle to a height of ρ sin(α − φ), and it touches the floor at −radius.
 */
function leanTo(at: Vec3, side: 1 | -1, radius: number): number | null {
  const x = at[0] * side;
  if (x <= 0) return null;
  const up = at[2] - radius;
  const rho = Math.hypot(x, up);
  if (rho <= radius) return null;
  const lean = Math.atan2(up, x) + Math.asin(radius / rho);
  return Math.max(0, (lean * 180) / Math.PI);
}

/** The corners that need the least lean to touch the floor on one side, and that lean. */
function firstTouch(
  corners: readonly Corner[],
  side: 1 | -1,
  radius: number,
): { corners: Corner[]; leanDeg: number } | null {
  const leans = corners
    .map((corner) => ({ corner, lean: leanTo(corner.at, side, radius) }))
    .filter((each): each is { corner: Corner; lean: number } => each.lean !== null);
  if (leans.length === 0) return null;
  const least = Math.min(...leans.map((each) => each.lean));
  return {
    corners: leans.filter((each) => each.lean <= least + SAME_LEAN_DEG).map((each) => each.corner),
    leanDeg: least,
  };
}

type Point = { readonly x: number; readonly y: number };

/** The convex hull of some points (Andrew's monotone chain), counter-clockwise. */
function hull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
  if (sorted.length < 3) return sorted;
  const turn = (o: Point, a: Point, b: Point) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length >= 2 && turn(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** Whether a point is inside a counter-clockwise convex polygon (or on its edge). */
function inside(polygon: readonly Point[], p: Point): boolean {
  if (polygon.length < 3) return false;
  return polygon.every((a, index) => {
    const b = polygon[(index + 1) % polygon.length]!;
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= -1e-6;
  });
}

/** How the robot stands, and what a start or a stop does to it. */
export function modelBalance(input: BalanceInput): ModelBalance {
  const radius = input.wheels.diameterMm / 2;
  const [x, y, z] = input.weight.point;
  const weight: BalanceWeight = { xMm: x, yMm: y, zMm: z, grams: input.weight.grams };
  const corners: Corner[] = input.parts.flatMap((part, index) =>
    part.corners.map((at) => ({ part: index, at })),
  );
  const side: 1 | -1 = x >= 0 ? 1 : -1;
  const wayOf = (s: 1 | -1): Way => (s === 1 ? 'forward' : 'backward');
  const onFloor = corners.filter((corner) => corner.at[2] <= FLOOR_MM);
  const beyond = (s: 1 | -1) => onFloor.filter((corner) => corner.at[0] * s > 0);

  const here = beyond(side);
  if (here.length === 0) {
    const first = firstTouch(corners, side, radius);
    return first
      ? {
          state: 'leans',
          weight,
          way: wayOf(side),
          onto: touchOf(first.corners, input.parts, first.leanDeg),
        }
      : { state: 'falls', weight, way: wayOf(side), past: null };
  }
  const on = touchOf(here, input.parts, 0);
  const furthest = Math.max(...here.map((corner) => corner.at[0] * side));
  if (x * side > furthest) return { state: 'falls', weight, way: wayOf(side), past: on };

  // Seen from above: the wheels where they touch the floor (across their width) and every part
  // on the floor.
  const half = input.wheels.trackMm / 2 + input.wheels.widthMm / 2;
  const ground = hull([
    { x: 0, y: half },
    { x: 0, y: -half },
    ...onFloor.map((corner) => ({ x: corner.at[0], y: corner.at[1] })),
  ]);
  if (!inside(ground, { x, y })) {
    return { state: 'falls', weight, way: y > 0 ? 'left' : 'right', past: null };
  }

  const there = beyond(side === 1 ? -1 : 1);
  if (there.length > 0) {
    return { state: 'stands', weight, on, also: touchOf(there, input.parts, 0), tips: null };
  }
  const other: 1 | -1 = side === 1 ? -1 : 1;
  const first = firstTouch(corners, other, radius);
  return {
    state: 'stands',
    weight,
    on,
    also: null,
    tips: {
      way: wayOf(other),
      onto: first ? touchOf(first.corners, input.parts, first.leanDeg) : null,
      atMmS2: z > 0 ? (GRAVITY_MM_S2 * Math.abs(x)) / z : 0,
    },
  };
}

/** A distance in words: tenths under 10 mm, whole millimetres above. */
const mm = (value: number) => {
  const size = Math.abs(value);
  return `${size < 10 ? Math.round(size * 10) / 10 : Math.round(size)} mm`;
};

/** Where the weight is, in words. */
export function weightWords(weight: BalanceWeight): string {
  const along =
    Math.abs(weight.xMm) < 0.05
      ? 'right over the wheels’ axle'
      : `${mm(weight.xMm)} ${weight.xMm > 0 ? 'ahead of' : 'behind'} the wheels’ axle`;
  const side =
    Math.abs(weight.yMm) < 1
      ? ''
      : `, ${mm(weight.yMm)} to the ${weight.yMm > 0 ? 'left' : 'right'}`;
  return `Its weight is ${along}${side} and ${mm(weight.zMm)} up`;
}

/** When a change of speed pushes the weight `way`. */
const PUSH: Record<Way, string> = {
  forward: 'stopping (or starting backward)',
  backward: 'starting forward (or stopping while backing up)',
};
/** Where to move the heavy parts so it leans less `way`. */
const BETTER: Record<Way, string> = {
  forward: 'Move heavy parts back, or the wheels forward',
  backward: 'Move heavy parts forward, or the wheels back',
};

/** A change of speed, in words: whole mm/s². */
const rate = (value: number) => `${Math.round(value)} mm/s²`;

/**
 * The balance in words for the Robots page, given how fast the drive base speeds up and slows
 * down (mm/s², ../robots/motion.ts). `warn`: it tips, or nearly does.
 */
export function balanceWords(
  balance: ModelBalance,
  accelerationMmS2: number,
): { readonly warn: boolean; readonly text: string } {
  const where = weightWords(balance.weight);
  if (balance.state === 'falls') {
    if (balance.way === 'left' || balance.way === 'right') {
      return {
        warn: true,
        text: `${where}: outside what it stands on, so it would tip over to the ${balance.way}.`,
      };
    }
    return {
      warn: true,
      text: balance.past
        ? `${where}: further ${balance.way === 'forward' ? 'ahead' : 'back'} than ${balance.past.what}, so it would tip over ${balance.way}. ${BETTER[balance.way]}.`
        : `${where}, and nothing ${balance.way === 'forward' ? 'ahead of' : 'behind'} the wheels reaches the floor, so it would fall over ${balance.way}. ${BETTER[balance.way]}.`,
    };
  }
  if (balance.state === 'leans') {
    return {
      warn: true,
      text: `${where}, and nothing ${balance.way === 'forward' ? 'ahead of' : 'behind'} the wheels touches the floor: it would lean ${balance.way} about ${Math.round(balance.onto.leanDeg)}° onto ${balance.onto.what}. ${BETTER[balance.way]}, or put a ball caster under the ${balance.way === 'forward' ? 'front' : 'back'}.`,
    };
  }
  const stands = `${where}: it stands on its wheels and ${balance.on.what}`;
  if (!balance.tips) {
    return {
      warn: false,
      text: `${stands}, with ${balance.also!.what} on the floor ${balance.on.xMm > 0 ? 'behind' : 'ahead'} too, so starting and stopping do not tip it.`,
    };
  }
  const { way, onto, atMmS2 } = balance.tips;
  const onWhat = onto ? `${way} onto ${onto.what}` : `over ${way}`;
  const times = atMmS2 / accelerationMmS2;
  if (times < 1) {
    return {
      warn: true,
      text: `${stands}, but ${PUSH[way]} tips it ${onWhat} every time: ${rate(atMmS2)} tips it, and its drive base speeds up and slows down at ${rate(accelerationMmS2)}. ${BETTER[way]}.`,
    };
  }
  if (times < 2) {
    return {
      warn: true,
      text: `${stands}. ${PUSH[way][0]!.toUpperCase()}${PUSH[way].slice(1)} at its drive base’s ${rate(accelerationMmS2)} does not tip it ${onWhat}, but ${rate(atMmS2)} would: less than twice as much, and cables and the real parts move the weight a few millimetres. Try it on the floor. ${BETTER[way]} to make it surer.`,
    };
  }
  return {
    warn: false,
    text: `${stands}. Only ${PUSH[way]} faster than ${rate(atMmS2)} tips it ${onWhat}: ${Math.floor(times * 10) / 10} times its drive base’s ${rate(accelerationMmS2)}.`,
  };
}
