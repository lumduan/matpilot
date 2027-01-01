/**
 * A Learn level (ADR 0022): one small problem on one of MatPilot's own mats, a code.org-style
 * level made for a robot. It says what to do, gives a few blocks, and passes when the simulated
 * run does every goal. Fewer blocks give more stars. Each level carries a solution, which a test
 * runs through the simulation, so every level is shown to be solvable with its own blocks.
 */
import type { FlyoutItem } from '../blocks/toolbox';
import type { ControllerTape } from '../controller/tape';
import { programWorkspace, type BlockState, type WorkspaceState } from './program';
import type { Scene } from './scene';
import type { CourseRobotKind } from './course-robot';
import type { RaceId } from './race/races';

/**
 * - build: make a program from the blocks given.
 * - fix: the program is there, with a mistake to find.
 * - predict: say where the robot will end before running the program.
 * - challenge: a harder problem, with several ways to solve it.
 * - guide: steps to do with the real robot (unit 0), ticked off one by one; no blocks.
 * - judge: an AI's answer is in the blocks (`Level.aiAnswer`): say whether it is right before
 *   running it, then mend it if it is wrong. The kind is the same whether it is right or wrong.
 * - race: a plan as a picture flow chart, against a plan written by AI (`Level.race`, ADR 0040).
 *   No robot, no mat and no blocks.
 */
export type LevelKind = 'build' | 'fix' | 'predict' | 'challenge' | 'guide' | 'judge' | 'race';

/**
 * Whether a level is done with blocks and a run of the simulated robot. A guide is done with the
 * real robot, and a race with a plan of boxes (ADR 0040): they have no program, no goals to check
 * and no solution, and their scene is an empty mat that nobody sees.
 */
export const hasProgram = (level: Pick<Level, 'kind'>): boolean =>
  level.kind !== 'guide' && level.kind !== 'race';

/** A step of a guide level: something to do with the real robot, ticked off when done. */
export interface GuideStep {
  readonly text: string;
  readonly link?: { readonly href: string; readonly label: string };
}

/**
 * What a level asks of a run. In a competition table level (unit 13) a goal may carry points, as
 * a line of a WRO RoboMission score sheet does: the run's score is the points of the goals it
 * did, shown even when it did not pass. A level still passes only when every goal is done.
 */
export type Goal = GoalKind & {
  /**
   * In a level with two robots (ADR 0026), the robot the goal is about: B, or A when not given.
   * A goal about a parcel is about the parcels robot A pushes until one physics world holds both
   * robots (step 16b).
   */
  readonly robot?: 'B';
  readonly points?: number;
  /**
   * A bonus, as WRO's score sheets call the points for things left where they are: they always
   * count, but they are not a job done (see `afterAJob`).
   */
  readonly bonus?: true;
  /**
   * The points count only when a job's points (not a bonus's) were scored too, as WRO's rules give
   * parking: "only if other points, not bonus, are assigned" (2019, 2021, 2023 game rules).
   */
  readonly afterAJob?: true;
};

type GoalKind =
  /** The robot ends with its middle (the point between its wheels) in the zone. */
  | { readonly kind: 'robot-in'; readonly zone: string }
  /** The whole robot ends inside the zone. */
  | { readonly kind: 'robot-inside'; readonly zone: string }
  /** No part of the robot is ever over the zone. */
  | { readonly kind: 'avoid'; readonly zone: string }
  /** The robot's middle passes over the zone at some time (a flag on its way). */
  | { readonly kind: 'visit'; readonly zone: string }
  /** The parcel's middle ends in the zone. */
  | { readonly kind: 'parcel-in'; readonly parcel: string; readonly zone: string }
  /** The whole parcel ends inside the zone ("completely in", as WRO's score sheets say). */
  | { readonly kind: 'parcel-inside'; readonly parcel: string; readonly zone: string }
  /** No part of the parcel ends over the zone: pushed off a road, cleared from a square. */
  | { readonly kind: 'parcel-off'; readonly parcel: string; readonly zone: string }
  /** The parcel ends where it started, not pushed away (a WRO table's "not moved" objects). */
  | { readonly kind: 'parcel-still'; readonly parcel: string }
  /** The robot never touches a block or a wall. */
  | { readonly kind: 'no-bump' }
  /**
   * The program uses this kind of block; `name` is how the level calls it. With `fields`, a block
   * of that kind with these fields: the arithmetic block's × (`{ OP: 'MULTIPLY' }`), where a
   * project's level asks for the gain (ADR 0033 D5).
   */
  | {
      readonly kind: 'uses';
      readonly block: string;
      readonly name: string;
      readonly fields?: Readonly<Record<string, string>>;
    }
  /** The claw took hold of the parcel at some time, and let it go before the end. */
  | { readonly kind: 'carried'; readonly parcel: string }
  /** The robot ends facing this way (degrees, the MAT frame), within `withinDeg`. */
  | { readonly kind: 'facing'; readonly headingDeg: number; readonly withinDeg: number }
  /**
   * The program ends by itself before the time is up (unit 14, ADR 0025): a place that runs for
   * ever must be ended by "until the first one finishes".
   */
  | { readonly kind: 'ends' }
  /** The hub's button light changes (on, off or another colour) at least `times` times. */
  | { readonly kind: 'light-blinks'; readonly times: number }
  /** In a level with two robots (ADR 0026, D6): they never touch each other. */
  | { readonly kind: 'never-touch' }
  /**
   * The robot slows down before it stops (ADR 0033, project 2): each time it stopped, and when
   * its program ended, it was going no faster than `mmS` just before (./check.ts, `stopsOf`). The
   * simulated robot's stop, brake and hold stop it at once, so a robot that drives on until it is
   * close stops hard; a drive of so many millimetres slows down to its end.
   */
  | { readonly kind: 'stop-gently'; readonly mmS: number }
  /**
   * In a level with two robots, robot A follows robot B (ADR 0033, project 2): it never touches
   * robot B, and the gap between their outlines is never more than `maxMm` (./check.ts,
   * `widestGap`).
   */
  | { readonly kind: 'keep-gap'; readonly maxMm: number }
  /**
   * At least `tiles` of the floor's tiles are clean at the end (ADR 0033, project 6): the robot
   * drove over them (./tiles.ts). For a scene with `tiles`.
   */
  | { readonly kind: 'clean'; readonly tiles: number }
  /**
   * The robot's middle comes into the zone and stands still there for at least the last `seconds`
   * of the run (project 10: "Too hot! Too cold!"): a robot that crosses the zone, or swings to and
   * fro over it, has not settled (./check.ts, `settledIn`).
   */
  | { readonly kind: 'stays'; readonly zone: string; readonly seconds: number };

/** A "predict" level's question: where the robot will end, from the zones named. */
export interface Prediction {
  readonly question: string;
  /** Zone ids to choose from, and the right one. */
  readonly choices: readonly string[];
  readonly answer: string;
}

/**
 * A judge level's AI answer (./ai-answer.ts), written beforehand by MatPilot: no AI is asked, and
 * the page says so. The answer's program is the level's `program`.
 */
export interface AiAnswer {
  /** What somebody asked the AI for, in their words. */
  readonly request: string;
  /** What the AI said with its program: one sentence, as sure of itself when it is wrong. */
  readonly answer: string;
  /** Whether its program does what was asked (levels.test.ts runs it). */
  readonly right: boolean;
  /** Why it is right or wrong, shown once the level is passed. */
  readonly why: string;
}

/**
 * Another version of a level's mat, which the same program must pass too: a card of another
 * colour, a line somewhere else. As a WRO mat changes from run to run, a program must look, not
 * guess.
 */
export interface Trial {
  readonly label: string;
  readonly scene: Scene;
  readonly goals: readonly Goal[];
  /**
   * Where the robot starts on this version, when it is placed differently: a little turned, a
   * little further back, as a robot is put down by hand on competition day (unit 9).
   */
  readonly start?: Level['start'];
  /**
   * This version is a slightly different robot, as real robots are (ADR 0027, D6): the seed of
   * the robot it draws from the course robot's drift (../sim/drift.ts). Absent: an exact robot.
   */
  readonly drift?: number;
}

export interface Level {
  /**
   * Unique among the course's and the projects' levels, and part of the page's address:
   * "moves-1". Never `make`, `play`, `projects`, `today` or `draw`, the pages beside the levels'
   * (ADR 0033 D2, ADR 0055, ADR 0059).
   */
  readonly id: string;
  /**
   * Its unit's id, or its project's (./projects.ts, ADR 0033); a made level's is `own`, and a
   * day's level's (./today.ts, ADR 0055) `today`, and the drawing page's (./draw.ts) `draw`.
   */
  readonly unit: string;
  readonly title: string;
  readonly kind: LevelKind;
  /** A sentence or two that sets the problem. */
  readonly story: string;
  /** What to do, in one sentence. */
  readonly goal: string;
  /**
   * Nothing is asked (./draw.ts, ADR 0059): the level has no goals, a run is neither passed nor
   * failed, and it is beside the course, as `today` is. The mat is paper: the robot leaves a line.
   */
  readonly free?: true;
  readonly scene: Scene;
  /**
   * The course robot it uses (./course-robot.ts): the claw robot when not given; unit 12's
   * `parking` robot has a distance sensor at its back too.
   */
  readonly robot?: CourseRobotKind;
  /** Where the robot starts: the point between its wheels, and its heading (MAT frame). */
  readonly start: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number };
  /** The blocks the child may use, as the toolbox shows them. */
  readonly blocks: readonly FlyoutItem[];
  /** Blocks already under "when the program starts" (a fix, predict or judge level's program). */
  readonly program: readonly BlockState[];
  readonly goals: readonly Goal[];
  /** The fewest blocks it takes: that many or fewer earns three stars. */
  readonly best: number;
  /**
   * An open level: so many programs pass that nobody can say which has the fewest blocks. `best`
   * is then a par, a good number that earns three stars, and the page never calls it the fewest
   * (ADR 0022, "A level's fewest blocks is the true fewest"). So is a level that a shorter program
   * than the one it teaches passes too: without the "stop" before the end, or with one block after
   * an "if" in place of one in each of its ways. ./levels.test.ts finds them ("one step shorter").
   */
  readonly par?: true;
  /** Shown one at a time; the last one nearly gives the answer. */
  readonly hints: readonly string[];
  /** A program that passes, for the tests (never shown). */
  readonly solution: readonly BlockState[];
  readonly prediction?: Prediction;
  /** A judge level's request and the AI's answer to it. */
  readonly aiAnswer?: AiAnswer;
  /** A run stops after this long; 30 s when not given. */
  readonly seconds?: number;
  /**
   * A driver's recording of the Xbox controller (unit 8, ../controller/tape.ts), played back to
   * the program from the moment it connects the controller. Without one, a program that uses the
   * controller cannot run on the level's mat.
   */
  readonly controller?: ControllerTape;
  /** Variables the level starts with, so its blocks can use them (unit 6). */
  readonly variables?: readonly string[];
  /**
   * Stacks beside the program that the level starts with: blocks of your own, each a "define"
   * block (unit 5), and "when" blocks (unit 16, ADR 0025 D1 C).
   */
  readonly defines?: readonly BlockState[];
  /** The solution's stacks beside its program, when they differ from the ones it starts with. */
  readonly solutionDefines?: readonly BlockState[];
  /** A guide level's steps. */
  readonly steps?: readonly GuideStep[];
  /**
   * A race level's race (ADR 0040). Only its name: its plans, the best one too, are in ./race/, so
   * nothing that reads a level's data can give the answer away.
   */
  readonly race?: RaceId;
  /** How big the blocks start on a computer, when its blocks are long: 0.9 when not given. */
  readonly blockScale?: number;
  /** The main mat's name, when there are other versions of it ("Blue card"). */
  readonly label?: string;
  /** The first version is a slightly different robot: its seed (ADR 0027, D6; `Trial.drift`). */
  readonly drift?: number;
  /** Other versions of the mat the program must pass too. */
  readonly trials?: readonly Trial[];
  /**
   * With trials: a program that passes the first version without looking (a fixed distance, a
   * guessed colour), for the tests to show the other versions catch it.
   */
  readonly blind?: readonly BlockState[];
  /**
   * A program a child might try first that must fail, for the tests (never shown): the same jobs
   * one after another, against a level's time limit, or a part that never ends (unit 14). With
   * `naiveDefines` when the level has blocks of your own.
   */
  readonly naive?: readonly BlockState[];
  readonly naiveDefines?: readonly BlockState[];
  /**
   * A second robot on the mat, robot B (ADR 0026): its own start, program, solution and test
   * programs. The level's own are robot A's. Each robot runs its program on its own hub, with
   * run_task, on one clock, and they talk by messages (robot A sends on channel 1, B on 2).
   */
  readonly partner?: Partner;
}

/** Robot B of a level with two robots (ADR 0026). */
export interface Partner {
  readonly start: Level['start'];
  readonly program: readonly BlockState[];
  readonly solution: readonly BlockState[];
  /** With trials: robot B's blind program (robot A's is the level's `blind`). */
  readonly blind?: readonly BlockState[];
  /** Robot B's naive program (robot A's is the level's `naive`). */
  readonly naive?: readonly BlockState[];
}

/** The progress id robot B's program is kept under (./progress.ts): the level's, then `:b`. */
export const partnerProgressId = (id: string) => `${id}:b`;

/** The programs of a level that only the tests run. */
const FOR_TESTS: ReadonlySet<string> = new Set<keyof Level>(['blind', 'naive', 'naiveDefines']);

/** A level as its page carries it: without the programs that only the tests run. */
export const forItsPage = (level: Level): Level =>
  JSON.parse(
    JSON.stringify(level, (key, value: unknown) => (FOR_TESTS.has(key) ? undefined : value)),
  ) as Level;

/** Every version of a level's mat, its own first. */
export const levelTrials = (level: Level): Trial[] => [
  {
    label: level.label ?? 'The mat',
    scene: level.scene,
    goals: level.goals,
    ...(level.drift !== undefined ? { drift: level.drift } : {}),
  },
  ...(level.trials ?? []),
];

export interface Unit {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  /** What the unit teaches, in a sentence. */
  readonly about: string;
  readonly levels: readonly Level[];
  /**
   * For children with the real robot only (unit 0, Build your robot): on the map, marked as such,
   * and never where Start or Carry on go unless the child is in it (ADR 0031, D1).
   */
  readonly optional?: true;
}

export const DEFAULT_LEVEL_SECONDS = 30;

/**
 * How long a level's run may keep this device working, ms of real time; none said: as long as any
 * run on a mat (../sim/run.ts, 30 s). Where nothing is asked a drawing may be long, so a slow
 * device gets as much time as for a team's run.
 */
export const runLimitMs = (level: Pick<Level, 'free'>): number | undefined =>
  level.free ? 60_000 : undefined;

/** The program a level starts with, as the editor holds it. */
export const startWorkspace = (level: Level): WorkspaceState =>
  programWorkspace(level.program, level.defines ?? [], level.variables ?? []);

/** The level's solution, as the editor would hold it. */
export const solutionWorkspace = (level: Level): WorkspaceState =>
  programWorkspace(
    level.solution,
    level.solutionDefines ?? level.defines ?? [],
    level.variables ?? [],
  );
