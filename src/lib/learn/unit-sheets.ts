/**
 * What each unit's sheet for the teacher rests on (ADR 0058, /docs/teaching/units): the facts its
 * words are true for, taken from the levels as they are. The words are in
 * src/components/docs/unit-sheets.json, and in Thai in src/components/docs/th/unit-sheets.json.
 *
 * ./unit-sheets.test.ts holds this to the course. It fails with what to do when a unit has no
 * sheet, when a level a sheet's mistake comes from has changed since the sheet was written, and
 * when the levels to leave out are no longer those the course's own order gives.
 */
import type { LevelCard, UnitCard } from './cards';
import { clock, lessonFor } from './lessons/lessons';

/**
 * Where in its level a sheet's mistake is: the program a level gives to be mended (`program`), one
 * that passes the first mat without looking (`blind`), one the level is built to refuse (`naive`),
 * a hint, or a guide's step. None of them says how often children make it: nobody has counted.
 */
export type SlipIn = 'program' | 'blind' | 'naive' | 'hint' | 'step';

export interface UnitSheet {
  /** The levels the sheet's mistake is read from, the clearest first, and where in them. */
  readonly slip: readonly { readonly level: string; readonly in: SlipIn }[];
  /** A fingerprint of those levels' words and programs as they were when the sheet was written. */
  readonly read: string;
  /** What to leave out after the bonus levels: the challenges no other level leans on. */
  readonly later: readonly string[];
}

export const UNIT_SHEETS: Readonly<Record<string, UnitSheet>> = {
  build: { slip: [{ level: 'build-3', in: 'step' }], read: 'ee169090', later: [] },
  moves: { slip: [{ level: 'moves-6', in: 'program' }], read: '7ba7fe19', later: [] },
  loops: {
    slip: [{ level: 'loops-3', in: 'program' }],
    read: '428c37eb',
    later: ['loops-5', 'loops-6'],
  },
  sensors: {
    slip: [{ level: 'sensors-1', in: 'blind' }],
    read: '0411fc31',
    later: ['sensors-6', 'sensors-7'],
  },
  lines: {
    slip: [{ level: 'lines-4', in: 'program' }],
    read: 'f3993285',
    later: ['lines-5', 'lines-9'],
  },
  functions: {
    slip: [{ level: 'functions-2', in: 'program' }],
    read: '479533b1',
    later: ['functions-5', 'functions-6'],
  },
  variables: {
    slip: [{ level: 'variables-6', in: 'program' }],
    read: '03b4b53f',
    later: ['variables-3', 'variables-7'],
  },
  claw: {
    slip: [
      { level: 'claw-2', in: 'program' },
      { level: 'claw-7', in: 'program' },
    ],
    read: '945e1df6',
    later: ['claw-3', 'claw-5', 'claw-8'],
  },
  controller: {
    slip: [{ level: 'controller-8', in: 'program' }],
    read: '493b2bdb',
    later: ['controller-6'],
  },
  sure: { slip: [{ level: 'sure-1', in: 'blind' }], read: 'da14eeec', later: ['sure-4', 'sure-6'] },
  mission: {
    slip: [{ level: 'mission-5', in: 'program' }],
    read: 'cde8a879',
    later: ['mission-3', 'mission-6', 'mission-8', 'mission-9'],
  },
  inputs: { slip: [{ level: 'inputs-3', in: 'program' }], read: '771f1143', later: ['inputs-5'] },
  parking: {
    slip: [{ level: 'parking-8', in: 'program' }],
    read: 'f610c9a8',
    later: ['parking-5'],
  },
  tables: {
    slip: [{ level: 'tables-4', in: 'blind' }],
    read: 'a4979a70',
    later: ['tables-2', 'tables-6', 'tables-8', 'tables-10'],
  },
  together: { slip: [{ level: 'together-5', in: 'program' }], read: '9b8dd856', later: [] },
  team: { slip: [{ level: 'team-3', in: 'program' }], read: 'ee1be8ee', later: ['team-6'] },
  events: { slip: [{ level: 'events-2', in: 'program' }], read: 'd69abc00', later: [] },
  where: { slip: [{ level: 'where-5', in: 'program' }], read: '5cee1cf2', later: [] },
};

/** A level that is extra: the course marks it in its name. */
export const isBonus = (level: Pick<LevelCard, 'title'>) => level.title.startsWith('Bonus:');

export interface SheetFacts {
  /** How many levels the unit has. */
  readonly levels: number;
  /** How long its lesson clip is, as the player shows it: 2:13. */
  readonly clip: string | null;
  /** The numbers of its bonus levels, of the challenges to leave out next, and of its real robot's. */
  readonly bonus: readonly string[];
  readonly later: readonly string[];
  readonly robot: readonly string[];
  /** The levels the mistake is read from. */
  readonly slip: readonly LevelCard[];
}

/** What a unit's sheet says in numbers. */
export function sheetFacts(unit: UnitCard): SheetFacts {
  const sheet = UNIT_SHEETS[unit.id];
  const lesson = lessonFor(unit.id);
  const find = (id: string) => unit.levels.find((level) => level.id === id);
  const numbers = (levels: readonly (LevelCard | undefined)[]) =>
    levels.flatMap((level) => (level ? [level.number] : []));
  return {
    levels: unit.levels.length,
    clip: lesson ? clock(lesson.seconds) : null,
    bonus: numbers(unit.levels.filter(isBonus)),
    later: numbers((sheet?.later ?? []).map(find)),
    robot: numbers(unit.levels.filter((level) => level.kind === 'guide')),
    slip: (sheet?.slip ?? []).flatMap(({ level }) => find(level) ?? []),
  };
}
