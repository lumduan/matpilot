/**
 * The Learn course (ADR 0022): its units in order, from code.org's basics to a WRO RoboMission
 * Elementary style mission. A unit with no levels yet shows on the map as coming.
 */
import type { Level, Unit } from './level';
import { MOVES } from './units/moves';

const coming = (id: string, number: number, title: string, about: string): Unit => ({
  id,
  number,
  title,
  about,
  levels: [],
});

export const UNITS: readonly Unit[] = [
  coming(
    'build',
    0,
    'Build your robot',
    'Build the claw robot from its steps, and plug in its motors and sensors.',
  ),
  MOVES,
  coming(
    'loops',
    2,
    'Loops',
    'Repeat moves instead of writing them again: squares, zigzags, rounds.',
  ),
  coming('sensors', 3, 'Sensors and decisions', 'See colours and walls, and choose what to do.'),
  coming('lines', 4, 'Lines', 'Follow a road, and find your place on a line.'),
  coming(
    'functions',
    5,
    'Your own blocks',
    'Make blocks of your own for the jobs you do again and again.',
  ),
  coming('variables', 6, 'Variables', 'Count, remember, and decide from what the robot saw.'),
  coming('claw', 7, 'The claw', 'Grab a parcel, carry it, and put it down where it belongs.'),
  coming('controller', 8, 'The controller', 'Drive with the Xbox controller.'),
  coming('sure', 9, 'Make it sure', 'Make a run work every time, as on competition day.'),
  coming('mission', 10, 'The mission', 'A whole WRO-style mission: deliver every parcel.'),
];

/** Every level, in the course's order. */
export const LEVELS: readonly Level[] = UNITS.flatMap((unit) => unit.levels);

export const levelById = (id: string): Level | null =>
  LEVELS.find((level) => level.id === id) ?? null;

/** The unit a level is in. */
export const unitOf = (level: Level): Unit => UNITS.find((unit) => unit.id === level.unit)!;

/** The level after this one, in the course's order; `null` after the last. */
export function nextLevel(level: Level): Level | null {
  const index = LEVELS.findIndex((each) => each.id === level.id);
  return LEVELS[index + 1] ?? null;
}

/** "1-4": the unit's number and the level's place in it. */
export function levelNumber(level: Level): string {
  const unit = unitOf(level);
  return `${unit.number}-${unit.levels.indexOf(level) + 1}`;
}
