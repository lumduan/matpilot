/**
 * Projects in Learn (ADR 0033): a short set of levels for each video of MatPilot's "tech clips"
 * series, which explains a real technology, then programs a small version of it in 3D, then
 * builds it with the course's robot. A project shows on the map after the course's units and has
 * a page of its own, /learn/projects/<id>, for a video's description to link to. Its levels are at
 * /learn/<id>, as the course's are, and are held to every rule a course level is: the tests, the
 * level pages and the sitemap read `ALL_LEVELS`.
 *
 * A project counts apart from the course (D4): `LEVELS` (./course.ts) stays the course's, so the
 * map's "N of 180", Start and Carry on, the units' certificates and the README's numbers do not
 * change. A project's stars are kept in the learner's progress by its levels' ids, as any level's.
 */
import { LEVELS, UNITS } from './course';
import type { Level, Unit } from './level';
import { ADAPTIVE_CRUISE } from './projects/adaptive-cruise';
import { AI_WROTE_THIS } from './projects/ai-wrote-this';
import { LANE_KEEPING } from './projects/lane-keeping';
import { ROBOT_VACUUM } from './projects/robot-vacuum';
import { ROBOTS_THAT_TALK } from './projects/robots-that-talk';
import { TWO_MINUTES } from './projects/two-minutes';
import { TOO_HOT_TOO_COLD } from './projects/too-hot-too-cold';
import { TWO_PLANS } from './projects/two-plans';
import { WAREHOUSE_ROBOTS } from './projects/warehouse-robots';
import { WHERE_AM_I } from './projects/where-am-i';

/**
 * A project: its words are its data, in English here and in other languages in ./texts/ (by the
 * project's id, with a fingerprint of the English, as a level's words are).
 */
export interface Project {
  /**
   * Its address, /learn/projects/<id>: English, after its episode, and never changed once a
   * video's description carries it (an old address would go in ../moved.ts).
   */
  readonly id: string;
  /** Its episode's place in the series: project 1 is "P1", and its levels "P1-1" … (D3). */
  readonly number: number;
  readonly title: string;
  /** What it is, in a line, on the map. */
  readonly about: string;
  /** The video it goes with, by its name: "from the video …" (D1). Only a trial has none. */
  readonly video?: string;
  /**
   * A new kind of level being tried out, apart from the video series: it has no video, and need
   * not end with the real robot (ADR 0033, "A trial without a video"). The map and its page say
   * it is a trial.
   */
  readonly trial?: true;
  /** Its page's four parts (D8): how the real thing works, in two or three sentences. */
  readonly realThing: string;
  /** What the child will program: the rule, in words. */
  readonly program: string;
  /** What is needed: no robot to start; to build it, the course robot. */
  readonly need: string;
  /** For parents and teachers: what it teaches, about how long it takes, the units to do first. */
  readonly grownUps: string;
  /** Its levels, in order; each level's `unit` is the project's id. */
  readonly levels: readonly Level[];
}

/**
 * Every project, in the series' order. A project is listed once its levels are built and pass
 * their tests, before its video is public (D9): a project with no levels is not listed (a test).
 */
export const PROJECTS: readonly Project[] = [
  LANE_KEEPING,
  ADAPTIVE_CRUISE,
  WHERE_AM_I,
  WAREHOUSE_ROBOTS,
  ROBOTS_THAT_TALK,
  ROBOT_VACUUM,
  TWO_MINUTES,
  AI_WROTE_THIS,
  TWO_PLANS,
  TOO_HOT_TOO_COLD,
];

/** Every level: the course's, then each project's. */
export const ALL_LEVELS: readonly Level[] = [
  ...LEVELS,
  ...PROJECTS.flatMap((project) => project.levels),
];

/**
 * The names no level may take, as each is a page beside /learn/<level> (D2): `make` and `play`
 * (ADR 0023) and `projects`.
 */
export const RESERVED_LEVEL_IDS: readonly string[] = ['make', 'play', 'projects'];

/** The address of a project's page. */
export const projectHref = (project: Project): string => `/learn/projects/${project.id}`;

export const projectById = (id: string): Project | null =>
  PROJECTS.find((project) => project.id === id) ?? null;

/** A level of the course or of a project, by its id. */
export const findLevel = (id: string): Level | null =>
  ALL_LEVELS.find((level) => level.id === id) ?? null;

/** Where a level sits: its unit of the course, or its project. */
export type Place =
  | { readonly kind: 'unit'; readonly unit: Unit }
  | { readonly kind: 'project'; readonly project: Project };

/**
 * A level's unit or project, by the level's id; `null` for a level in neither (a made level,
 * ADR 0023).
 */
export function placeOf(level: Level): Place | null {
  const has = (levels: readonly Level[]) => levels.some((each) => each.id === level.id);
  const unit = UNITS.find((each) => has(each.levels));
  if (unit) return { kind: 'unit', unit };
  const project = PROJECTS.find((each) => has(each.levels));
  return project ? { kind: 'project', project } : null;
}

/** Whether a level is one of a project's. */
export const inAProject = (level: Level): boolean => placeOf(level)?.kind === 'project';

/** "P1": a project's number as its page and the map show it (D3). */
export const projectNumber = (project: Project): string => `P${project.number}`;

/**
 * A level's number in its place: "4-2" in the course, "P1-2" in a project (D3); `null` for a
 * level in neither.
 */
export function placeNumber(level: Level): string | null {
  const place = placeOf(level);
  if (!place) return null;
  const list = place.kind === 'unit' ? place.unit.levels : place.project.levels;
  const at = list.findIndex((each) => each.id === level.id) + 1;
  return place.kind === 'unit'
    ? `${place.unit.number}-${at}`
    : `${projectNumber(place.project)}-${at}`;
}

/**
 * The level after this one in its place: the course's next (on into the next unit), or the
 * project's next. `null` after the course's last level and after a project's last.
 */
export function nextInPlace(level: Level): Level | null {
  const place = placeOf(level);
  if (!place) return null;
  const list = place.kind === 'unit' ? LEVELS : place.project.levels;
  return list[list.findIndex((each) => each.id === level.id) + 1] ?? null;
}
