/**
 * Driving like a real robot (ADR 0027, step 17a; its D6): a run in which the robot is a slightly
 * wrong robot, as a real one is, so that what it measures drifts from where it really is. Off by
 * default; with it off, a run is exact, as before.
 *
 * The model is "how sure"'s (./spread.ts), applied inside the run rather than replayed after it.
 * Each run draws one robot from a seed (./random.ts):
 * - a: it moves (1 + a) times as far as its wheels say; spread "drift per metre" / 1000;
 * - k: it creeps sideways, turning k radians counter-clockwise for each millimetre its wheels
 *   drive; spread 2 × "drift per metre" / 1000², so that after 1 metre straight it ends, typically,
 *   that drift to one side (spread.ts's `creep`);
 * - b: it turns (1 + b) times as far as its wheels say; spread "drift per 90°" / 90;
 * - g: its gyro reads (1 + g) times the heading it really turned; spread 1/360, about 1° per full
 *   turn: a choice, roughly the error Pybricks' `heading_correction` setting exists for.
 * The spreads are the robot's measured drift (../robots/profile.ts). When one was never measured,
 * the experiment's typical 10 mm per metre or 2° per 90° stands in for it: a choice, not a
 * measurement, and the page says so (ADR 0027).
 *
 * The engine (./engine.ts) moves the robot by `driftMove` of what its wheels did, so the motors'
 * angles, and the drive base's distance and angle without the gyro, keep reporting what the wheels
 * turned, as on a real robot. With `DriveBase.use_gyro(True)` the drive base steers by the gyro, so
 * only a and g are left (the engine's header).
 */
import { phrase, type Phrase } from '../i18n/phrase-key';
import { normal, seededRandom } from './random';

/** The experiment's typical drift (ADR 0027), for a robot whose drift was never measured. */
export const TYPICAL_DRIFT = { perMetreMm: 10, per90Deg: 2 } as const;

/** The spread of the gyro's scale error: about 1° per full turn (ADR 0027, a choice). */
export const GYRO_SPREAD = 1 / 360;

/** No scale error beyond this either way: a typed drift of hundreds of mm per metre stays a robot. */
const MOST_SCALE = 0.5;

/** What a run that drives like a real robot is given: its seed, and the robot's drift. */
export interface DriftInput {
  readonly seed: number;
  /** The robot's measured drift (../robots/profile.ts); `null`: not measured, so typical. */
  readonly perMetreMm: number | null;
  readonly per90Deg: number | null;
}

/** One slightly wrong robot, drawn from a seed. */
export interface DriftModel {
  readonly seed: number;
  /** It moves (1 + a) times as far as its wheels say. */
  readonly a: number;
  /** It turns (1 + b) times as far as its wheels say. */
  readonly b: number;
  /** It creeps sideways: k radians counter-clockwise for each millimetre its wheels drive. */
  readonly k: number;
  /** Its gyro reads (1 + g) times the heading it really turned. */
  readonly g: number;
  /** The drift it was drawn with. */
  readonly perMetreMm: number;
  readonly per90Deg: number;
  /** Whether each was the robot's own (false: typical, not measured). */
  readonly measured: { readonly perMetre: boolean; readonly per90: boolean };
}

const clampScale = (value: number) => Math.max(-MOST_SCALE, Math.min(MOST_SCALE, value));

/** The robot a seed gives: the same seed and drift always give the same robot. */
export function drawDrift(input: DriftInput): DriftModel {
  const next = seededRandom(input.seed);
  const perMetreMm = input.perMetreMm ?? TYPICAL_DRIFT.perMetreMm;
  const per90Deg = input.per90Deg ?? TYPICAL_DRIFT.per90Deg;
  // Drawn in spread.ts's order (a, the creep, b), then the gyro.
  const a = clampScale((perMetreMm / 1000) * normal(next));
  const k = ((2 * perMetreMm) / 1000 ** 2) * normal(next);
  const b = clampScale((per90Deg / 90) * normal(next));
  const g = clampScale(GYRO_SPREAD * normal(next));
  return {
    seed: input.seed >>> 0,
    a,
    b,
    k,
    g,
    perMetreMm,
    per90Deg,
    measured: { perMetre: input.perMetreMm !== null, per90: input.per90Deg !== null },
  };
}

/** A new seed for a Run: each Run is another robot. */
export const newDriftSeed = (): number => Math.floor(Math.random() * 4294967296) >>> 0;

/**
 * What the robot really did for what its wheels did: `forward` mm along its heading and `turn`
 * radians counter-clockwise. Without a model, exactly what the wheels did.
 */
export function driftMove(
  model: DriftModel | null,
  forward: number,
  turn: number,
): { forward: number; turn: number } {
  if (!model) return { forward, turn };
  return {
    forward: forward * (1 + model.a),
    turn: turn * (1 + model.b) + model.k * Math.abs(forward),
  };
}

/**
 * The other way round: what the wheels did for what the robot really did, so the engine can tell
 * a wheel that something stopped from one that drove as far as it was told.
 */
export function wheelsMove(
  model: DriftModel | null,
  forward: number,
  turn: number,
): { forward: number; turn: number } {
  if (!model) return { forward, turn };
  const wheels = forward / (1 + model.a);
  return { forward: wheels, turn: (turn - model.k * Math.abs(wheels)) / (1 + model.b) };
}

/** How far, and which way: "12 mm further", "0.4° less". */
/** The robot a run drove, as phrases for the page, in the units of the robot's drift. */
export function describeDrift(model: DriftModel): Phrase[] {
  // Sideways after 1 m straight with a steady creep k (rad/mm) is about k × 1000² / 2.
  const sideways = (model.k * 1000 ** 2) / 2;
  const size = (value: number, digits: number) => Math.abs(value).toFixed(digits);
  return [
    phrase(model.a >= 0 ? 'matrun.drift.further' : 'matrun.drift.lessFar', {
      mm: size(model.a * 1000, 0),
    }),
    phrase(model.b >= 0 ? 'matrun.drift.turnsMore' : 'matrun.drift.turnsLess', {
      deg: size(model.b * 90, 1),
    }),
    phrase(sideways >= 0 ? 'matrun.drift.toLeft' : 'matrun.drift.toRight', {
      mm: size(sideways, 1),
    }),
    phrase(model.g >= 0 ? 'matrun.drift.gyroMore' : 'matrun.drift.gyroLess', {
      deg: size(model.g * 360, 1),
    }),
  ];
}
