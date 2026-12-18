/**
 * Whether a robot made from a LEGO model stands on its wheels, what else it rests on, and what
 * change of speed tips it over: stopping, starting and turning, with or without a load it carries
 * (ADR 0020, "The example robot, balanced", the balance note the maintainer asked for on
 * 2026-12-03, and "Tipping with a load", decided on 2026-12-18).
 *
 * How, in the ROBOT frame (./robot-from-model.ts: x forward, y left, z up from the floor, mm),
 * with each part as the box around its shape (./parts.ts):
 * - The robot's weight sits at the middle of its parts' weights (./weights.ts, centreOfMass). A
 *   load it carries adds its weight at its own middle (`withLoad`): the robot and the load are one
 *   rigid body.
 * - It stands on its drive wheels (where their tyres touch the floor, across their width) and on
 *   every part whose bottom is within FLOOR_MM of the floor while it stands level (a ball caster,
 *   a skid). Seen from above, those make its support: the smallest convex shape round them, a
 *   triangle for two wheels and a ball caster. If its weight is over the support, it stands level.
 * - If its weight is ahead of the wheels' axle and nothing ahead of it touches the floor (or behind
 *   it, and nothing behind), it leans that way about the axle until a part touches the floor: the
 *   part that needs the least lean. The maintainer's build of the example robot leant forward onto
 *   its colour sensors on 2026-12-03.
 * - A change of speed tips it when the point where its weight and the push of that change meet
 *   the floor (the zero-moment point; Vukobratović & Borovac 2004) leaves the support. Changing
 *   speed by a moves that point from under the weight by (its height ÷ g) × a, the other way, so
 *   along a direction u the change that tips it is g × D ÷ (its height), D being how far the
 *   support's edge is from under the weight, the other way from u. Slowing down (or starting
 *   backward) tips it forward; with nothing ahead on the floor, D is how far the weight is behind
 *   the axle, which is what this file worked out before 2026-12-18. Starting forward tips it
 *   backward, and a turn tips it sideways, over an edge from a wheel to the ball caster: with a
 *   caster, that edge is nearer than the wheel, so g × (half the axle track) ÷ height, the
 *   textbook figure, says too much (by up to a third for the 800 g robot of the research report
 *   of 2026-12-18, `tipcheck.py`).
 * - A turn: the robot turns about a point on its axle line (a differential drive), so its weight
 *   goes round that point and is pushed towards it by ω² × (its distance from it), ω the turn rate
 *   in radians per second. Driving at speed v while turning at ω is a turn of radius v ÷ ω from the
 *   axle's middle (at the axle's middle, v × ω = v² ÷ radius); spinning on the spot turns about the
 *   axle's middle. Its drive base's own rates are ../robots/motion.ts (cited there).
 *
 * It is a guide, not a promise: a corner of a box can touch the floor sooner than the real part
 * would, the weights are published figures at the middle of each box, a model has no cables, a
 * tyre is a line across its width, and every change of speed is taken as lasting long enough (a
 * very short one needs more, as the report found). The robot on the floor is the test.
 */
import type { Locale } from '../i18n/locales';
import { translate, type WordKey } from '../i18n/words';
import type { Vec3 } from './model';

/** A part with its bottom this near the floor (mm) touches it while the robot stands level. */
export const FLOOR_MM = 2;
/** Standard gravity, mm/s². */
export const GRAVITY_MM_S2 = 9806.65;
/** Corners that need this little more lean (degrees) than the first touch it together. */
const SAME_LEAN_DEG = 0.5;

/**
 * What a part is, for the words: a part MatPilot knows ("colour sensor"), a submodel a part is in
 * ("claw-right.ldr"), or the part's number ("3713").
 */
export type PartName =
  | { readonly kind: 'label'; readonly name: string }
  | { readonly kind: 'submodel'; readonly name: string }
  | { readonly kind: 'number'; readonly name: string };

/** What touches the floor. */
export interface FloorTouch {
  /** In English: "the ball caster", "the 2 colour sensors", "claw-right.ldr and claw-left.ldr". */
  readonly what: string;
  /** The parts, for the words in any language (`partsWords`). */
  readonly names: readonly PartName[];
  /** Where (the middle of its corners that touch), ROBOT frame, mm, as the robot stands level. */
  readonly xMm: number;
  readonly yMm: number;
  readonly zMm: number;
  /** How far the robot leans before it touches, degrees: 0 when it touches standing level. */
  readonly leanDeg: number;
}

export type Way = 'forward' | 'backward';
/** Which way a change of speed pushes the robot's weight, and so which way it tips. */
export type TipWay = Way | 'left' | 'right';

export interface BalanceWeight {
  /** ROBOT frame, mm. */
  readonly xMm: number;
  readonly yMm: number;
  readonly zMm: number;
  readonly grams: number;
}

/** A point of the support, seen from above, ROBOT frame, mm. */
export interface SupportPoint {
  readonly xMm: number;
  readonly yMm: number;
}

/** What the robot stands on, seen from above, and where its weight is. */
export interface Support {
  /** A convex polygon, counter-clockwise seen from above. */
  readonly polygon: readonly SupportPoint[];
  readonly weight: { readonly xMm: number; readonly yMm: number; readonly zMm: number };
}

/** The change of speed that tips the robot one way. */
export interface TipLimit {
  /** mm/s². */
  readonly atMmS2: number;
  /** The part at the edge it tips over, or `null` when that edge is its drive wheels. */
  readonly over: FloorTouch | null;
  /** Tipping over its wheels, forward or backward: the first part a lean that way meets. */
  readonly onto: FloorTouch | null;
}

export interface BalanceLimits {
  /** Slowing down while driving forward, or starting backward: the weight is pushed forward. */
  readonly forward: TipLimit;
  /** Starting forward, or slowing down while backing up. */
  readonly backward: TipLimit;
  /** Pushed to the left (turning right) and to the right (turning left). */
  readonly left: TipLimit;
  readonly right: TipLimit;
  /** From under the weight to the support's nearest edge, mm: how far it can shift standing. */
  readonly marginMm: number;
  readonly support: Support;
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
      /** What tips it each way. */
      readonly limits: BalanceLimits;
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
      readonly way: TipWay;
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

/** Something the robot carries (a claw's catch), counted as part of the robot. */
export interface Load {
  readonly grams: number;
  /** Its middle: how far ahead of the wheels' axle (behind: below 0), mm. */
  readonly aheadMm: number;
  /** How high its middle is above the floor, mm. */
  readonly upMm: number;
  /** How far to the left of the robot's middle (right: below 0), mm. */
  readonly leftMm: number;
}

/** What a load may be: wide enough for any LEGO robot's catch, narrow enough to catch typos. */
export const LOAD_LIMITS = {
  grams: { min: 1, max: 5000 },
  aheadMm: { min: -500, max: 500 },
  upMm: { min: 0, max: 500 },
  leftMm: { min: -300, max: 300 },
} as const satisfies Record<keyof Load, { min: number; max: number }>;

/** A load read from a file or typed in, or `null` when a value is missing or out of its limits. */
export function readLoad(value: unknown): Load | null {
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const [key, limits] of Object.entries(LOAD_LIMITS)) {
    const each = record[key] ?? (key === 'leftMm' ? 0 : undefined);
    if (typeof each !== 'number' || !Number.isFinite(each)) return null;
    if (each < limits.min || each > limits.max) return null;
    out[key] = each;
  }
  return out as unknown as Load;
}

/** The robot's balance input with a load added to its weight. */
export function withLoad(input: BalanceInput, load: Load | null): BalanceInput {
  if (!load) return input;
  const robot = input.weight;
  const grams = robot.grams + load.grams;
  const at = (own: number, carried: number) => (robot.grams * own + load.grams * carried) / grams;
  return {
    ...input,
    weight: {
      grams,
      point: [
        at(robot.point[0], load.aheadMm),
        at(robot.point[1], load.leftMm),
        at(robot.point[2], load.upMm),
      ],
    },
  };
}

interface Corner {
  readonly part: number;
  readonly at: Vec3;
}

/** A foot of the support: a corner of a part on the floor, or (`part` null) a drive wheel. */
interface Foot extends SupportPoint {
  readonly part: number | null;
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
  const names = indices.map((index) => parts[index]!.what);
  return { what: partsWords(names), names, xMm: at[0], yMm: at[1], zMm: at[2], leanDeg };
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

/** The convex hull of some points (Andrew's monotone chain), counter-clockwise. */
function hull<P extends SupportPoint>(points: readonly P[]): P[] {
  const sorted = [...points].sort((p, q) => p.xMm - q.xMm || p.yMm - q.yMm);
  if (sorted.length < 3) return sorted;
  const turn = (o: P, a: P, b: P) =>
    (a.xMm - o.xMm) * (b.yMm - o.yMm) - (a.yMm - o.yMm) * (b.xMm - o.xMm);
  const half = (list: P[]) => {
    const out: P[] = [];
    for (const p of list) {
      while (out.length >= 2 && turn(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** A support from the points it stands on (any order): their convex hull. */
export function supportOf(points: readonly SupportPoint[], weight: Support['weight']): Support {
  return { polygon: hull(points), weight };
}

/** Each edge of a counter-clockwise polygon, and the signed distance of a point from it (inside: > 0). */
const edgeDistance = (a: SupportPoint, b: SupportPoint, p: SupportPoint) =>
  ((b.xMm - a.xMm) * (p.yMm - a.yMm) - (b.yMm - a.yMm) * (p.xMm - a.xMm)) /
  Math.hypot(b.xMm - a.xMm, b.yMm - a.yMm);

/**
 * How far under the weight is from the support's nearest edge, mm (the static stability margin of
 * McGhee & Frank 1968): below 0 when it is outside, and the robot falls over.
 */
export function supportMargin(support: Support): number {
  const { polygon } = support;
  if (polygon.length < 3) return -Infinity;
  const p = { xMm: support.weight.xMm, yMm: support.weight.yMm };
  return Math.min(
    ...polygon.map((a, index) => edgeDistance(a, polygon[(index + 1) % polygon.length]!, p)),
  );
}

/**
 * From a point inside a polygon along the unit vector (dx, dy) to its edge: how far, and which
 * edge (from polygon[edge] to the next point).
 */
function rayToEdge(
  polygon: readonly SupportPoint[],
  p: SupportPoint,
  dx: number,
  dy: number,
): { readonly mm: number; readonly edge: number } {
  let best = { mm: Infinity, edge: -1 };
  polygon.forEach((a, index) => {
    const b = polygon[(index + 1) % polygon.length]!;
    const ex = b.xMm - a.xMm;
    const ey = b.yMm - a.yMm;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) return;
    // p + t (dx, dy) = a + s (ex, ey)
    const wx = a.xMm - p.xMm;
    const wy = a.yMm - p.yMm;
    const t = (wx * ey - wy * ex) / den;
    const s = (wx * dy - wy * dx) / den;
    if (t >= 0 && s >= -1e-9 && s <= 1 + 1e-9 && t < best.mm) best = { mm: t, edge: index };
  });
  return best;
}

/**
 * The change of speed (mm/s²) along the unit vector (ux, uy) that tips the robot: g × D ÷ height,
 * D being how far the support's edge is from under the weight in the direction (−ux, −uy). 0 when
 * the weight is not over the support.
 */
export function tipAcceleration(support: Support, ux: number, uy: number): number {
  return tipAlong(support, ux, uy).atMmS2;
}

function tipAlong(support: Support, ux: number, uy: number): { atMmS2: number; edge: number } {
  if (supportMargin(support) <= 0) return { atMmS2: 0, edge: -1 };
  const { xMm, yMm, zMm } = support.weight;
  const ray = rayToEdge(support.polygon, { xMm, yMm }, -ux, -uy);
  return { atMmS2: zMm > 0 ? (GRAVITY_MM_S2 * ray.mm) / zMm : Infinity, edge: ray.edge };
}

/** How fast its weight is pushed while it turns about (0, centreY) at ω, and what tips it then. */
function turnAbout(support: Support, centreY: number, omega: number) {
  const vx = -support.weight.xMm;
  const vy = centreY - support.weight.yMm;
  const distance = Math.hypot(vx, vy);
  if (distance < 1e-9) return null;
  const tip = tipAlong(support, vx / distance, vy / distance);
  return { pushMmS2: omega * omega * distance, tipsAtMmS2: tip.atMmS2, distance, vx, vy };
}

/**
 * The fastest steady speed (mm/s, at the axle's middle) on a turn of this radius (mm, from the
 * axle's middle) before the robot tips: the worse of a left and a right turn. The weight goes
 * round C = (0, ±radius) at ω = v ÷ radius, pushed at ω² |C − weight|, so the speed is
 * radius × √(what tips it that way ÷ |C − weight|).
 */
export function turnSpeedLimit(support: Support, radiusMm: number): number {
  let best = Infinity;
  for (const side of [1, -1]) {
    const turn = turnAbout(support, side * radiusMm, 1);
    if (turn) best = Math.min(best, radiusMm * Math.sqrt(turn.tipsAtMmS2 / turn.distance));
  }
  return best;
}

/** The fastest spin on the spot before the robot tips, °/s. */
export function spinRateLimit(support: Support): number {
  const turn = turnAbout(support, 0, 1);
  if (!turn) return Infinity;
  return (Math.sqrt(turn.tipsAtMmS2 / turn.distance) * 180) / Math.PI;
}

/** How a turn at the drive base's own rates pushes the robot's weight. */
export interface TurnPush {
  /** `curve`: driving at its straight speed while turning at its turn rate; `spin`: on the spot. */
  readonly kind: 'curve' | 'spin';
  /** Which way it turns. */
  readonly turning: 'left' | 'right';
  /** From the axle's middle to the point it turns about, mm. */
  readonly radiusMm: number;
  /** How fast its weight is pushed towards that point, mm/s². */
  readonly pushMmS2: number;
  /** What would tip it that way, mm/s². */
  readonly tipsAtMmS2: number;
  /** Which way it would tip. */
  readonly way: TipWay;
}

/** The way a push moves the point under the weight, by its larger part. */
const wayOf = (dx: number, dy: number): TipWay =>
  Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? 'left' : 'right') : dx > 0 ? 'forward' : 'backward';

/**
 * The turn at the drive base's own rates that comes nearest to tipping the robot: driving at its
 * straight speed v while turning at its turn rate ω (a turn of radius v ÷ ω), left or right, or
 * spinning on the spot at ω. `null` when it does not turn, or its weight is right over the axle's
 * middle and it only spins.
 */
export function turnPush(
  support: Support,
  rates: { readonly straightMmS: number; readonly turnRateDegS: number },
): TurnPush | null {
  const omega = (rates.turnRateDegS * Math.PI) / 180;
  if (!(omega > 0)) return null;
  const radius = rates.straightMmS > 0 ? rates.straightMmS / omega : 0;
  const turns: TurnPush[] = [];
  const add = (kind: TurnPush['kind'], centreY: number) => {
    const turn = turnAbout(support, centreY, omega);
    if (!turn) return;
    turns.push({
      kind,
      turning: centreY >= 0 ? 'left' : 'right',
      radiusMm: Math.abs(centreY),
      pushMmS2: turn.pushMmS2,
      tipsAtMmS2: turn.tipsAtMmS2,
      // The point under the weight moves away from the point it turns about.
      way: wayOf(-turn.vx, -turn.vy),
    });
  };
  if (radius > 0) {
    add('curve', radius);
    add('curve', -radius);
  }
  add('spin', 0);
  if (turns.length === 0) return null;
  const ratio = (turn: TurnPush) => turn.tipsAtMmS2 / turn.pushMmS2;
  return turns.reduce((worst, turn) => (ratio(turn) < ratio(worst) ? turn : worst));
}

/** How the robot stands, and what a start, a stop or a turn does to it. */
export function modelBalance(input: BalanceInput): ModelBalance {
  const radius = input.wheels.diameterMm / 2;
  const [x, y, z] = input.weight.point;
  const weight: BalanceWeight = { xMm: x, yMm: y, zMm: z, grams: input.weight.grams };
  const corners: Corner[] = input.parts.flatMap((part, index) =>
    part.corners.map((at) => ({ part: index, at })),
  );
  const side: 1 | -1 = x >= 0 ? 1 : -1;
  const wayOfSide = (s: 1 | -1): Way => (s === 1 ? 'forward' : 'backward');
  const onFloor = corners.filter((corner) => corner.at[2] <= FLOOR_MM);
  const beyond = (s: 1 | -1) => onFloor.filter((corner) => corner.at[0] * s > 0);

  const here = beyond(side);
  if (here.length === 0) {
    const first = firstTouch(corners, side, radius);
    return first
      ? {
          state: 'leans',
          weight,
          way: wayOfSide(side),
          onto: touchOf(first.corners, input.parts, first.leanDeg),
        }
      : { state: 'falls', weight, way: wayOfSide(side), past: null };
  }
  const on = touchOf(here, input.parts, 0);
  const furthest = Math.max(...here.map((corner) => corner.at[0] * side));
  if (x * side > furthest) return { state: 'falls', weight, way: wayOfSide(side), past: on };

  // Seen from above: the wheels where they touch the floor (across their width) and every part
  // on the floor.
  const half = input.wheels.trackMm / 2 + input.wheels.widthMm / 2;
  const feet = hull<Foot>([
    { xMm: 0, yMm: half, part: null },
    { xMm: 0, yMm: -half, part: null },
    ...onFloor.map((corner) => ({ xMm: corner.at[0], yMm: corner.at[1], part: corner.part })),
  ]);
  const support: Support = { polygon: feet, weight: { xMm: x, yMm: y, zMm: z } };
  const marginMm = supportMargin(support);
  if (marginMm < -1e-6) {
    return { state: 'falls', weight, way: y > 0 ? 'left' : 'right', past: null };
  }

  /** What tips it when its speed changes along (ux, uy), and over what. */
  const limit = (ux: number, uy: number): TipLimit => {
    const tip = tipAlong(support, ux, uy);
    const ends = tip.edge < 0 ? [] : [feet[tip.edge]!, feet[(tip.edge + 1) % feet.length]!];
    const parts = new Set(ends.flatMap((foot) => (foot.part === null ? [] : [foot.part])));
    const over =
      parts.size > 0
        ? touchOf(
            onFloor.filter((corner) => parts.has(corner.part)),
            input.parts,
            0,
          )
        : null;
    // Over its wheels, forward or backward: it falls onto what a lean that way meets first.
    const way = ux < 0 ? 1 : ux > 0 ? -1 : 0;
    const first = over || way === 0 ? null : firstTouch(corners, way, radius);
    return {
      atMmS2: tip.atMmS2,
      over,
      onto: first ? touchOf(first.corners, input.parts, first.leanDeg) : null,
    };
  };
  const limits: BalanceLimits = {
    forward: limit(-1, 0),
    backward: limit(1, 0),
    left: limit(0, -1),
    right: limit(0, 1),
    marginMm,
    support,
  };

  const there = beyond(side === 1 ? -1 : 1);
  if (there.length > 0) {
    return {
      state: 'stands',
      weight,
      on,
      also: touchOf(there, input.parts, 0),
      tips: null,
      limits,
    };
  }
  const other: 1 | -1 = side === 1 ? -1 : 1;
  const tips = limits[wayOfSide(other)];
  return {
    state: 'stands',
    weight,
    on,
    also: null,
    tips: { way: wayOfSide(other), onto: tips.onto, atMmS2: tips.atMmS2 },
    limits,
  };
}

// --- The words -------------------------------------------------------------------------------

/** A key's words in a language. */
const say = (
  locale: Locale,
  key: WordKey,
  values: Readonly<Record<string, string | number>> = {},
) => translate(locale, key, values);

/** The part names MatPilot knows (./parts.ts, ./robot-from-model.ts), as the word tables say them. */
const LABELS: Readonly<Record<string, WordKey>> = {
  'SPIKE Prime hub': 'model.part.hub',
  'Robot Inventor hub': 'model.part.inventorHub',
  'large motor': 'model.part.large',
  'medium motor': 'model.part.medium',
  'small motor': 'model.part.small',
  'colour sensor': 'model.part.colour',
  'distance sensor': 'model.part.distance',
  'force sensor': 'model.part.force',
  wheel: 'model.part.wheel',
  'wheel 56 mm': 'model.part.wheel56',
  'wheel 88 mm': 'model.part.wheel88',
  'ball caster': 'balance.part.ballCaster',
};

/**
 * The words for some parts: "the colour sensor", "the 2 colour sensors, claw-right.ldr and part
 * 3713" (in Thai: "เซนเซอร์สี 2 ตัว claw-right.ldr และชิ้นส่วน 3713").
 */
export function partsWords(names: readonly PartName[], locale: Locale = 'en'): string {
  const count = (kind: PartName['kind']) => {
    const counts = new Map<string, number>();
    for (const each of names) {
      if (each.kind === kind) counts.set(each.name, (counts.get(each.name) ?? 0) + 1);
    }
    return [...counts];
  };
  const named = (english: string) =>
    locale === 'en' || !LABELS[english] ? english : say(locale, LABELS[english]!);
  const labels = count('label').map(([english, n]) => {
    const name = named(english);
    if (n === 1) return say(locale, 'balance.parts.one', { name });
    const plural =
      locale === 'en'
        ? name.replace(/(\S+)$/, (last) => (last.endsWith('s') ? last : `${last}s`))
        : name;
    return say(locale, 'balance.parts.many', { n, plural });
  });
  const submodels = count('submodel').map(([name]) => name);
  const numbers = count('number').map(([name, n]) =>
    n === 1
      ? say(locale, 'balance.parts.number', { name })
      : say(locale, 'balance.parts.numbers', { n, name }),
  );
  const words = [...labels, ...submodels, ...numbers];
  if (words.length <= 1) return words[0] ?? '';
  const list = words
    .slice(1, -1)
    .reduce((sofar, next) => say(locale, 'balance.parts.next', { list: sofar, next }), words[0]!);
  return say(locale, 'balance.parts.and', { list, last: words[words.length - 1]! });
}

/** A distance in words: tenths under 10 mm, whole millimetres above. */
const mm = (locale: Locale, value: number) => {
  const size = Math.abs(value);
  return say(locale, 'check.mm', { n: size < 10 ? Math.round(size * 10) / 10 : Math.round(size) });
};
/** A change of speed, in words: whole mm/s². */
const rate = (locale: Locale, value: number) =>
  say(locale, 'balance.rate', { n: Math.round(value) });
/** "5.2": how many times, rounded down to a tenth. */
const times = (value: number) => Math.floor(value * 10) / 10;

/** Where the weight is, in words; `loaded`: with a load, and how much the two weigh. */
export function weightWords(weight: BalanceWeight, locale: Locale = 'en', loaded = false): string {
  const along =
    Math.abs(weight.xMm) < 0.05
      ? say(locale, 'balance.where.over')
      : say(locale, weight.xMm > 0 ? 'balance.where.ahead' : 'balance.where.behind', {
          mm: mm(locale, weight.xMm),
        });
  const side =
    Math.abs(weight.yMm) < 1
      ? ''
      : say(locale, weight.yMm > 0 ? 'balance.where.left' : 'balance.where.right', {
          mm: mm(locale, weight.yMm),
        });
  const up = mm(locale, weight.zMm);
  return loaded
    ? say(locale, 'balance.whereLoaded', {
        along,
        side,
        up,
        grams: say(locale, 'balance.grams', { n: Math.round(weight.grams) }),
      })
    : say(locale, 'balance.where', { along, side, up });
}

/** The drive base's own rates (../robots/motion.ts): what the balance is weighed against. */
export interface DriveRates {
  /** How fast it speeds up and slows down driving straight, mm/s². */
  readonly straightAccelerationMmS2: number;
  /** Its straight speed, mm/s. */
  readonly straightMmS: number;
  /** Its turn rate, °/s. */
  readonly turnRateDegS: number;
}

/** A line of the note: stopping, starting, turning, or what helps. */
export interface NoteLine {
  readonly kind: 'stop' | 'start' | 'turn' | 'help';
  /** It tips, or nearly does. */
  readonly warn: boolean;
  readonly text: string;
}

/** The balance in words for the Robots page. */
export interface BalanceNote {
  /** It tips, or nearly does, somewhere. */
  readonly warn: boolean;
  /** Where its weight is, and what it stands on (or how it leans or falls, and what to change). */
  readonly text: string;
  /** For a robot that stands: stopping, starting and turning, then what helps when one warns. */
  readonly lines: readonly NoteLine[];
}

/** How close a change of speed comes to what tips it: `times` = what tips it ÷ the change. */
const verdict = (times: number) => (times < 1 ? 'tips' : times < 2 ? 'near' : 'ok');

/** "forward onto the colour sensor", "backward over the ball caster", "over to the left". */
function howWords(way: TipWay, limit: TipLimit, locale: Locale): string {
  if (way === 'left' || way === 'right') return say(locale, `balance.how.${way}`);
  if (limit.over) {
    return say(locale, `balance.how.${way}Over`, { what: partsWords(limit.over.names, locale) });
  }
  if (limit.onto) {
    return say(locale, `balance.how.${way}Onto`, { what: partsWords(limit.onto.names, locale) });
  }
  return say(locale, `balance.how.${way}`);
}

/**
 * The balance in words for the Robots page, against how its drive base speeds up, slows down and
 * turns (../robots/motion.ts); `load`: it carries one (already in `balance`, through `withLoad`),
 * which changes the head's words and what helps. A line warns when its change of speed tips the
 * robot, or is more than half of what does (ADR 0020, "Why more than half warns").
 */
export function balanceNote(
  balance: ModelBalance,
  drive: DriveRates,
  options: { readonly locale?: Locale; readonly load?: Load | null } = {},
): BalanceNote {
  const locale = options.locale ?? 'en';
  const load = options.load ?? null;
  const where = weightWords(balance.weight, locale, load !== null);
  /** What to move so it leans less `way`: the load first, when it is out that way. */
  const better = (way: Way) =>
    say(
      locale,
      load && (way === 'forward' ? load.aheadMm > 0 : load.aheadMm < 0)
        ? `balance.better.load.${way}`
        : `balance.better.${way}`,
    );
  if (balance.state === 'falls') {
    const way = balance.way;
    if (way === 'left' || way === 'right') {
      return { warn: true, text: say(locale, `balance.falls.${way}`, { where }), lines: [] };
    }
    return {
      warn: true,
      text: balance.past
        ? say(locale, `balance.fallsPast.${way}`, {
            where,
            what: partsWords(balance.past.names, locale),
            better: better(way),
          })
        : say(locale, `balance.falls.${way}`, { where, better: better(way) }),
      lines: [],
    };
  }
  if (balance.state === 'leans') {
    return {
      warn: true,
      text: say(locale, `balance.leans.${balance.way}`, {
        where,
        deg: Math.round(balance.onto.leanDeg),
        what: partsWords(balance.onto.names, locale),
        better: better(balance.way),
      }),
      lines: [],
    };
  }

  const on = partsWords(balance.on.names, locale);
  const text = balance.also
    ? say(locale, balance.on.xMm > 0 ? 'balance.stands.behind' : 'balance.stands.ahead', {
        where,
        on,
        also: partsWords(balance.also.names, locale),
      })
    : say(locale, 'balance.stands', { where, on });

  const lines: NoteLine[] = [];
  const help: string[] = [];
  const accel = drive.straightAccelerationMmS2;
  /** What helps, each once, in order: the load first. */
  const helps = (key: WordKey, values: Readonly<Record<string, string | number>> = {}) => {
    const words = say(locale, key, values);
    if (help.includes(words)) return;
    if (key === 'balance.help.load') help.unshift(words);
    else help.push(words);
  };
  // Stopping, then starting: each against the drive base's own rate.
  for (const [kind, way] of [
    ['stop', 'forward'],
    ['start', 'backward'],
  ] as const) {
    const limit = balance.limits[way];
    const ratio = limit.atMmS2 / accel;
    const check = verdict(ratio);
    lines.push({
      kind,
      warn: check !== 'ok',
      text: say(locale, `balance.${kind}.${check}`, {
        tip: rate(locale, limit.atMmS2),
        how: howWords(way, limit, locale),
        times: times(ratio),
        rate: rate(locale, accel),
      }),
    });
    if (check !== 'ok') {
      // A load ahead, or any load raising the weight, makes stopping worse; one behind, starting.
      if (load && (way === 'forward' || load.aheadMm < 0)) helps('balance.help.load');
      helps(`balance.help.${way}`);
      // Half of what tips it, as "more than half" warns.
      const safe = Math.max(1, Math.floor(limit.atMmS2 / 2));
      helps(`balance.help.${kind}`, { safe: rate(locale, safe), n: safe });
    }
  }
  // Turning at its own speed and turn rate.
  const turn = turnPush(balance.limits.support, drive);
  if (turn && turn.pushMmS2 >= 0.5) {
    const ratio = turn.tipsAtMmS2 / turn.pushMmS2;
    const check = verdict(ratio);
    const how =
      turn.way === 'left' || turn.way === 'right'
        ? say(locale, `balance.how.${turn.way}`)
        : howWords(turn.way, balance.limits[turn.way], locale);
    lines.push({
      kind: 'turn',
      warn: check !== 'ok',
      text: say(locale, `balance.turn.${check}`, {
        turn:
          turn.kind === 'curve'
            ? say(locale, 'balance.turn.curve', {
                speed: say(locale, 'balance.speed', { n: Math.round(drive.straightMmS) }),
                turnRate: say(locale, 'balance.turnRate', { n: Math.round(drive.turnRateDegS) }),
                radius: mm(locale, turn.radiusMm),
              })
            : say(locale, 'balance.turn.spin', {
                turnRate: say(locale, 'balance.turnRate', { n: Math.round(drive.turnRateDegS) }),
              }),
        push: rate(locale, turn.pushMmS2),
        tip: rate(locale, turn.tipsAtMmS2),
        how,
        times: times(ratio),
      }),
    });
    if (check !== 'ok') {
      if (load) helps('balance.help.load');
      helps('balance.help.turn');
    }
  }
  if (help.length > 0) {
    lines.push({
      kind: 'help',
      warn: true,
      text: say(locale, 'balance.help', { list: help.join(' ') }),
    });
  }
  return { warn: lines.some((line) => line.warn), text, lines };
}
