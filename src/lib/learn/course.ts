/**
 * The Learn course (ADR 0022): its units in order, from code.org's basics to a WRO RoboMission
 * Elementary style mission, and the special unit of competition tables last. A unit with no levels
 * yet shows on the map as coming.
 */
import type { Level, Unit } from './level';
import { BUILD } from './units/build';
import { CLAW_UNIT } from './units/claw';
import { CONTROLLER_UNIT } from './units/controller';
import { EVENTS } from './units/events';
import { FUNCTIONS } from './units/functions';
import { INPUTS } from './units/inputs';
import { LINES } from './units/lines';
import { LOOPS } from './units/loops';
import { MISSION } from './units/mission';
import { MOVES } from './units/moves';
import { PARKING } from './units/parking';
import { SENSORS } from './units/sensors';
import { SURE } from './units/sure';
import { TABLES } from './units/tables';
import { TEAM } from './units/team';
import { TOGETHER } from './units/together';
import { VARIABLES } from './units/variables';
import { WHERE } from './units/navigator';

export const UNITS: readonly Unit[] = [
  BUILD,
  MOVES,
  LOOPS,
  SENSORS,
  LINES,
  FUNCTIONS,
  VARIABLES,
  CLAW_UNIT,
  CONTROLLER_UNIT,
  SURE,
  MISSION,
  INPUTS,
  PARKING,
  TABLES,
  TOGETHER,
  TEAM,
  EVENTS,
  WHERE,
];

/** Every level, in the course's order. */
export const LEVELS: readonly Level[] = UNITS.flatMap((unit) => unit.levels);

/** The levels of the optional units (unit 0), which Start and Carry on skip (ADR 0031, D1). */
export const OPTIONAL_LEVELS: ReadonlySet<string> = new Set(
  UNITS.filter((unit) => unit.optional).flatMap((unit) => unit.levels.map((level) => level.id)),
);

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
