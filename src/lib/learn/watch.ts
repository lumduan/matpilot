/**
 * Watch how to pass (the maintainer's ask of 2026-12-17): under a level's goal, a small 3D view of
 * the level's own mat, where the course robot drives the level's own solution (`Level.solution`,
 * which levels.test.ts shows passes), so a child who finds the written goal hard sees what
 * passing looks like. "Never tell the code": the page is given only the run's playback (where
 * each robot and each object is, frame by frame), never the blocks, the Python or anything the
 * program printed.
 *
 * When it shows (the maintainer's decisions of 2026-12-17, `watchUnderGoal`): a level opens with
 * a button in its place, and a run that does not pass shows it, which then stays shown on that
 * level (`LevelProgress.watch`, ./progress.ts) until the child puts it away. A competition table
 * has no button: it shows only after a run that does not pass. A challenge had none either until
 * 2026-12-18, when the maintainer asked for its button too.
 *
 * Pure: the page runs the solution in the simulation's worker (src/hooks/useWatchToPass.ts).
 */
import type { Prop } from '../ldraw/view3d';
import type { Frame } from '../sim/engine';
import type { SimResult } from '../sim/runner';
import { visitZones } from './check';
import { hasProgram, levelTrials, solutionWorkspace, type Level, type Trial } from './level';
import { programWorkspace, type WorkspaceState } from './program';
import type { WatchShown } from './progress';
import { SCENE_RGB, type Scene, type Zone } from './scene';
import type { LabelTexts } from './texts';
import { hexColour, townProps } from './town-props';

/**
 * Whether a level shows the panel. Not a guide (unit 0: no run), not a predict level (the run is
 * the answer the child must predict) or a judge level (it would tell whether the AI was right),
 * not a race (ADR 0040: it would show the plan the child is to find), and not a level made on the
 * page (ADR 0023: not in this prototype). Every other level of the course and the projects carries
 * a solution.
 */
export function showsHowToPass(level: Level): boolean {
  if (!hasProgram(level) || level.kind === 'predict' || level.prediction) return false;
  if (level.kind === 'judge') return false;
  if (level.unit === 'own') return false;
  return level.solution.length > 0;
}

/**
 * A level whose panel shows only after a run that does not pass, with no button before: a
 * competition table (unit 13), whose puzzle is the order of the jobs, which watching gives away
 * (the maintainer, 2026-12-17). A challenge was one too until the maintainer asked for its button
 * on 2026-12-18: it starts with the button, as an ordinary level does.
 */
export const watchAfterFailOnly = (level: Level): boolean => level.unit === 'tables';

/** What a level's page shows under its goal: nothing, the button, or the panel. */
export type WatchUnderGoal = 'none' | 'button' | 'panel';

/**
 * What a level's page shows under its goal, given whether the panel was shown or put away on it
 * (`LevelProgress.watch`; absent before it was first shown).
 */
export function watchUnderGoal(level: Level, watch: WatchShown | undefined): WatchUnderGoal {
  if (!showsHowToPass(level)) return 'none';
  if (watch === 'open') return 'panel';
  // A table: no button until a run has failed (which shows the panel).
  if (watch === undefined && watchAfterFailOnly(level)) return 'none';
  return 'button';
}

/** The programs the panel runs: robot A's solution and, in a level with two robots, robot B's. */
export function passPrograms(level: Level): {
  readonly a: WorkspaceState;
  readonly b: WorkspaceState | null;
} {
  return {
    a: solutionWorkspace(level),
    // As levels.test.ts runs robot B's solution: with the stacks the level starts with.
    b: level.partner
      ? programWorkspace(level.partner.solution, level.defines ?? [], level.variables ?? [])
      : null,
  };
}

/** The version of the mat the panel plays: the first, the one the level page opens on. */
export const passTrial = (level: Level): Trial => levelTrials(level)[0]!;

/**
 * A run for playback only: the robot's pose, the pushed objects, the moving parts and the wheels,
 * frame by frame, the objects the run moves, and which of the hub's lights are on (what the robot
 * shows, never the block that lit them). Everything else a run carries (what the program printed, its
 * steps, its tasks, its readings, its errors) is left out, so nothing of the program can reach the
 * panel.
 */
export function playbackOnly(result: SimResult): SimResult {
  const frames: Frame[] = result.frames.map((frame) => ({
    t: frame.t,
    pose: { xMm: frame.pose.xMm, yMm: frame.pose.yMm, headingDeg: frame.pose.headingDeg },
    ...(frame.objects ? { objects: frame.objects } : {}),
    ...(frame.parts ? { parts: frame.parts } : {}),
    ...(frame.wheels ? { wheels: frame.wheels } : {}),
  }));
  return {
    frames,
    events: [],
    end: { reason: 'finished' },
    timeMs: result.timeMs,
    sensorsMissing: [],
    wallContacts: [],
    physics: result.physics
      ? {
          pushable: result.physics.pushable,
          contacts: [],
          ...(result.physics.moving ? { moving: result.physics.moving } : {}),
        }
      : null,
    programDrive: null,
    ...(result.hub ? { hub: result.hub } : {}),
  };
}

/** What the panel plays: the solution's run on the first version of the mat, playback only. */
export interface PassRun {
  /** Robot A's run (`playbackOnly`). */
  readonly robot: SimResult;
  /** In a level with two robots, robot B's (`playbackOnly`); none otherwise. */
  readonly partners: readonly SimResult[];
  /** How long the run takes, ms: the robot that finished last. */
  readonly timeMs: number;
}

/** A pass's run made playback only, robot A's and its partners'. */
export function passRun(robot: SimResult, partners: readonly SimResult[] = []): PassRun {
  return {
    robot: playbackOnly(robot),
    partners: partners.map(playbackOnly),
    timeMs: Math.max(robot.timeMs, ...partners.map((each) => each.timeMs)),
  };
}

/**
 * The 3D view's look of a version of the mat, as the level page's (src/hooks/useLearn.ts
 * `useLevelRun`): each parcel in its own colour, each block in grey, the town, and the flags to
 * pass, which fade as the robot visits them, or the dust it cleans up. No ruler.
 */
export function passLook(
  level: Level,
  trial: Trial,
  names: LabelTexts | null = null,
): {
  readonly colours: Readonly<Record<string, number>>;
  readonly props: readonly Prop[];
  readonly snaps: readonly [];
  readonly flags?: {
    readonly scene: Scene;
    readonly zones: readonly Zone[];
    readonly names: LabelTexts | null;
  };
  readonly floor?: Scene;
} {
  const colours: Record<string, number> = {};
  for (const parcel of trial.scene.parcels) {
    colours[parcel.id] = hexColour(SCENE_RGB[parcel.colour]);
  }
  for (const block of trial.scene.obstacles) colours[block.id] = 0x8a8f99;
  const zones = visitZones(trial);
  return {
    colours,
    props: townProps(trial.scene, trial.start ?? level.start, trial.goals),
    snaps: [],
    ...(zones.length > 0 ? { flags: { scene: trial.scene, zones, names } } : {}),
    ...(trial.scene.tiles ? { floor: trial.scene } : {}),
  };
}

/** A loop: the robot still at its start for this long, ms, then the run. */
export const LOOP_START_MS = 700;
/** Then the robot still where it ended, for this long, ms, before the loop starts again. */
export const LOOP_END_MS = 1800;

/** How long one loop of a run of `timeMs` takes, ms. */
export const loopLength = (timeMs: number): number => LOOP_START_MS + timeMs + LOOP_END_MS;

/** The run's time, ms, that the panel shows `elapsed` ms after its loop began. */
export function loopTime(elapsed: number, timeMs: number): number {
  const into = Math.max(0, elapsed) % loopLength(timeMs);
  return Math.max(0, Math.min(timeMs, into - LOOP_START_MS));
}

/** Played once (when the device asks for less motion): it ends here, the run at its end. */
export const onceEnd = (timeMs: number): number => LOOP_START_MS + timeMs;
