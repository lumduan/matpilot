/**
 * The course's and the projects' cards: what the pages need of every level (its title, number
 * and picture's words) without the levels themselves, whose mats, solutions and hints were a fifth
 * of the scripts of each Learn page. A level's own page gets its one level from the page that is
 * built (src/app/(studio)/learn/[level]/page.tsx).
 *
 * ./cards.json is made from ./course.ts and ./projects.ts by ./cards.test.ts, which fails when
 * a level, unit or project has changed since; write it again with
 *
 *   docker compose run --rm dev pnpm test src/lib/learn/cards.test.ts -u
 *
 * Code a page loads reads this file, never ./course.ts or ./projects.ts
 * (src/app/page-imports.test.ts).
 */
import CARDS from './cards.json';
import type { Level, Unit } from './level';
import type { Project } from './projects';

/** A level on the map: its words in English, and what its picture says (LevelThumb). */
export interface LevelCard extends Pick<Level, 'id' | 'title' | 'kind'> {
  /** Its number in its place: "4-2" in the course, "P1-2" in a project (ADR 0033 D3). */
  readonly number: string;
  /** The idea it teaches (./idea.ts). */
  readonly idea: string;
  /** How many versions its mat has. */
  readonly mats: number;
  /**
   * The colour sensors its answer looks with, where the left one is not enough (./real-robot.ts):
   * `both`, or the `right` one only.
   */
  readonly colour?: 'both' | 'right';
}

export interface UnitCard extends Omit<Unit, 'levels'> {
  readonly levels: readonly LevelCard[];
}

export interface ProjectCard extends Omit<Project, 'levels'> {
  readonly levels: readonly LevelCard[];
}

export interface Cards {
  readonly units: readonly UnitCard[];
  readonly projects: readonly ProjectCard[];
}

const { units, projects } = CARDS as Cards;

/** The course's units, in order, as ./course.ts has them. */
export const UNITS = units;

/** Every level of the course, in order. */
export const LEVELS: readonly LevelCard[] = UNITS.flatMap((unit) => unit.levels);

/** The levels of the optional units (unit 0), which Start and Carry on skip (ADR 0031, D1). */
export const OPTIONAL_LEVELS: ReadonlySet<string> = new Set(
  UNITS.filter((unit) => unit.optional).flatMap((unit) => unit.levels.map((level) => level.id)),
);

/** Every project, in the series' order, as ./projects.ts has them. */
export const PROJECTS = projects;

/** Every level: the course's, then each project's. */
export const ALL_LEVELS: readonly LevelCard[] = [
  ...LEVELS,
  ...PROJECTS.flatMap((project) => project.levels),
];

/** The levels for the real robot outside unit 0, where nobody is held up without one (ADR 0031, D17). */
export const ROBOT_LEVELS: ReadonlySet<string> = new Set(
  ALL_LEVELS.filter((level) => level.kind === 'guide' && !OPTIONAL_LEVELS.has(level.id)).map(
    (level) => level.id,
  ),
);

/** Anything with a level's id: a level, its card, or a made level (ADR 0023). */
type WithId = Pick<Level, 'id'>;

export const findCard = (id: string): LevelCard | null =>
  ALL_LEVELS.find((level) => level.id === id) ?? null;

export const projectById = (id: string): ProjectCard | null =>
  PROJECTS.find((project) => project.id === id) ?? null;

/** The address of a project's page. */
export const projectHref = (project: WithId): string => `/learn/projects/${project.id}`;

/** "P1": a project's number as its page and the map show it (ADR 0033 D3). */
export const projectNumber = (project: Pick<Project, 'number'>): string => `P${project.number}`;

/** Where a level sits: its unit of the course, or its project. */
export type Place =
  | { readonly kind: 'unit'; readonly unit: UnitCard }
  | { readonly kind: 'project'; readonly project: ProjectCard };

/** A level's unit or project; `null` for a level in neither (a made level, ADR 0023). */
export function placeOf(level: WithId): Place | null {
  const has = (levels: readonly LevelCard[]) => levels.some((each) => each.id === level.id);
  const unit = UNITS.find((each) => has(each.levels));
  if (unit) return { kind: 'unit', unit };
  const project = PROJECTS.find((each) => has(each.levels));
  return project ? { kind: 'project', project } : null;
}

/** Whether a level is one of a project's. */
export const inAProject = (level: WithId): boolean => placeOf(level)?.kind === 'project';

/** A level's number in its place: "4-2", "P1-2"; `null` for a level in neither. */
export const placeNumber = (level: WithId): string | null => findCard(level.id)?.number ?? null;

/**
 * The level after this one in its place: the course's next (on into the next unit), or the
 * project's next. `null` after the course's last level and after a project's last.
 */
export function nextInPlace(level: WithId): LevelCard | null {
  const place = placeOf(level);
  if (!place) return null;
  const list = place.kind === 'unit' ? LEVELS : place.project.levels;
  return list[list.findIndex((each) => each.id === level.id) + 1] ?? null;
}

/** Where a child without a robot goes on from a level that needs one: out of unit 0 too. */
export const nextWithoutRobot = (level: WithId): LevelCard | null =>
  OPTIONAL_LEVELS.has(level.id)
    ? (LEVELS.find((each) => !OPTIONAL_LEVELS.has(each.id)) ?? null)
    : nextInPlace(level);
