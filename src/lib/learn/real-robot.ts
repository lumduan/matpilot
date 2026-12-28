/**
 * The learner's real robot, where it is not the course's: how many colour sensors it has. The base
 * SPIKE Prime set has one; the course robot, on the screen, always has two (the maintainer's ask of
 * 2026-12-28). Kept in this browser, for the box beside it: every learner here builds the same one.
 *
 * With one, it is the LEFT sensor, on port D, which nearly every level looks with:
 * - "On the real robot" hands the Blocks page a robot without the right one, so that page marks a
 *   block that still wants port C (../blocks/program-robot.ts `portsSummary`);
 * - a level's "Set it up for real" says what to build, and a level that needs both says so there
 *   and on the map (`LevelCard.colour`, ./cards.ts).
 *
 * Nothing changes on the screen: the levels, their goals and the 3D robot are the same.
 */
import type { RobotProfile } from '../robots/profile';
import type { LevelCard } from './cards';

export type ColourSensors = 1 | 2;

export const COLOUR_SENSORS_KEY = 'matpilot.learn.colourSensors.v1';

/** A stored choice: anything but "1" is the course robot's two. */
export const storedColourSensors = (value: string | null): ColourSensors => (value === '1' ? 1 : 2);

const listeners = new Set<() => void>();
/** This page's own choice, so it still holds where storage is blocked. */
let chosen: ColourSensors | null = null;

export function colourSensors(): ColourSensors {
  if (typeof window === 'undefined') return 2;
  if (chosen) return chosen;
  try {
    return storedColourSensors(window.localStorage.getItem(COLOUR_SENSORS_KEY));
  } catch {
    return 2;
  }
}

export function setColourSensors(count: ColourSensors): void {
  chosen = count;
  try {
    if (count === 2) window.localStorage.removeItem(COLOUR_SENSORS_KEY);
    else window.localStorage.setItem(COLOUR_SENSORS_KEY, String(count));
  } catch {
    // Not remembered; the choice still holds on this page.
  }
  for (const listener of [...listeners]) listener();
}

/** Hears every change of the choice, this page's or another tab's. */
export function subscribeColourSensors(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== COLOUR_SENSORS_KEY) return;
    chosen = null;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** What the robot with one colour sensor adds to the course robot's id and name. */
const ONE = { id: '-one-colour', name: ', one colour sensor' } as const;

/**
 * The course robot as the learner built it: with one colour sensor, only the leftmost of those the
 * robot has. The same robot when it has no second one, or the learner has two.
 */
export function asBuilt(robot: RobotProfile, count: ColourSensors): RobotProfile {
  const colour = robot.sensors.filter((sensor) => sensor.type === 'color');
  if (count === 2 || colour.length < 2) return robot;
  const left = colour.reduce((a, b) => (b.yMm > a.yMm ? b : a));
  return {
    ...robot,
    id: `${robot.id}${ONE.id}`,
    name: `${robot.name}${ONE.name}`,
    sensors: robot.sensors.filter((sensor) => sensor.type !== 'color' || sensor === left),
  };
}

/**
 * What a robot with one colour sensor means for a level on a real mat: `both`, it needs the second;
 * `right`, its own answer looks with the right one, so the blocks' port changes to D; `null`,
 * nothing to change.
 */
export const oneSensorNeeds = (card: LevelCard | null, count: ColourSensors) =>
  count === 1 ? (card?.colour ?? null) : null;
