/**
 * Every Learn level (ADR 0022) is solvable with its own blocks: its solution, made into Python by
 * the Blocks page's generator, runs on the level's mat with the course robot (MicroPython in
 * Node) and passes every goal, in no more blocks than the level's best. A level's starting
 * program (a fix level's mistake) does not pass, and a "predict" level's answer is where the
 * robot really stops.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { generateTabs } from '../blocks/generator';
import { tapeProblems } from '../controller/tape';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { movingGeometry } from '../ldraw/moving';
import { realBoxTable } from '../ldraw/test-models';
import { footprint } from '../robots/shape';
import { loadRapier } from '../sim/expect-runs';
import { runProgram, type LoadMicroPython, type SimResult } from '../sim/runner';
import { checkRun, checkTeamRun, combineRuns, timeWords, type TrialRun } from './check';
import {
  COURSE_MOVING,
  COURSE_ROBOTS,
  readCourseRobot,
  type CourseRobotKind,
} from './course-robot';
import { LEVELS, UNITS } from './course';
import { ALL_LEVELS, PROJECTS } from './projects';
import { RACE_IDS } from './race/races';
import {
  hasProgram,
  levelTrials,
  solutionWorkspace,
  startWorkspace,
  type Level,
  type Trial,
} from './level';
import {
  chain,
  programShape,
  programWorkspace,
  type BlockState,
  type WorkspaceState,
} from './program';
import { levelSimInput, teamSimInputs } from './run-input';
import { runTeam } from '../sim/team';
import { teamGenerate, type TeamRobot } from './team';
import { call, closeClaw, driveTo, move, openClaw, turn } from './blocks';
import { scenePixels, zoneAt } from './scene';
import { townProps } from './town-props';

const table = realBoxTable();

/** A course robot from its fixture, with its moving parts' geometry, as the page loads it. */
function loadRobot(kind: CourseRobotKind) {
  const file = COURSE_ROBOTS[kind].file;
  const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', file), 'utf8');
  const read = readCourseRobot(text, table, kind);
  if (!read) throw new Error(`${file} could not be read.`);
  const geometry = movingGeometry(read.model, read.found.frame, table, COURSE_MOVING);
  return { robot: read.robot, parts: { moving: geometry.parts, body: geometry.body } };
}
const ROBOTS = {
  claw: loadRobot('claw'),
  parking: loadRobot('parking'),
  cruise: loadRobot('cruise'),
  bumper: loadRobot('bumper'),
};
const robot = ROBOTS.claw.robot;
const robotOf = (level: Level) => ROBOTS[level.robot ?? 'claw'];

const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

/**
 * A program as the page's editor would hold it, made into Python for the level's robot; for a
 * robot of a level with two robots (ADR 0026), as that robot's hub runs it.
 */
function python(state: WorkspaceState, level: Level, who?: TeamRobot) {
  const workspace = new Blockly.Workspace();
  opened.push(workspace);
  const program: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => program, null);
  loadWorkspace(workspace, state);
  return generateTabs(program, { robot: robotOf(level).robot, ...(who ? teamGenerate(who) : {}) });
}

async function run(
  level: Level,
  state: WorkspaceState,
  trial: Trial = levelTrials(level)[0]!,
): Promise<SimResult> {
  const generated = python(state, level);
  expect(generated.problems).toEqual([]);
  const pixels = scenePixels(trial.scene);
  const { robot: levelRobot, parts } = robotOf(level);
  return runProgram(
    loadMicroPython as unknown as LoadMicroPython,
    levelSimInput(level, levelRobot, generated.files, pixels, parts, trial),
    { loadRapier },
  );
}

/** Robot B's program of a level with two robots: its solution unless another is given. */
const partnerWorkspace = (level: Level, program?: readonly BlockState[]) =>
  programWorkspace(program ?? level.partner!.solution, level.defines ?? [], level.variables ?? []);

/** Both robots' programs run together on every version of the mat (ADR 0026). */
async function runTeamAll(level: Level, state: WorkspaceState, partner: WorkspaceState) {
  const shapes = { a: programShape(state), b: programShape(partner) };
  const runs: TrialRun[] = [];
  for (const trial of levelTrials(level)) {
    const a = python(state, level, 'A');
    const b = python(partner, level, 'B');
    expect(a.problems).toEqual([]);
    expect(b.problems).toEqual([]);
    const { robot: levelRobot, parts } = robotOf(level);
    const team = await runTeam(
      loadMicroPython as unknown as LoadMicroPython,
      teamSimInputs(
        level,
        levelRobot,
        { a: a.files, b: b.files },
        scenePixels(trial.scene),
        parts,
        trial,
      ),
      { loadRapier },
    );
    const verdict = checkTeamRun(level, team, shapes, footprint(levelRobot), trial);
    runs.push({ trial, result: team.robots[0]!.result, verdict, team });
  }
  return { runs, verdict: combineRuns(level, runs), shape: shapes.a };
}

/** The program run on every version of the level's mat, and the verdict over them all. */
async function runAll(level: Level, state: WorkspaceState, partner?: WorkspaceState) {
  if (level.partner) return runTeamAll(level, state, partner ?? partnerWorkspace(level));
  const shape = programShape(state);
  const runs: TrialRun[] = [];
  for (const trial of levelTrials(level)) {
    const result = await run(level, state, trial);
    const shapeOf = footprint(robotOf(level).robot);
    runs.push({ trial, result, verdict: checkRun(level, result, shape, shapeOf, trial) });
  }
  return { runs, verdict: combineRuns(level, runs), shape };
}

describe('the course robot', () => {
  it('is the example claw robot with the course’s ports', () => {
    expect(robot.drive).toMatchObject({ left: 'B', right: 'A', motor: 'spike-large' });
    expect(robot.wheels).toMatchObject({ diameterMm: 56, trackMm: 112 });
    expect(robot.motors).toEqual([{ port: 'E', name: 'claw' }]);
    expect(
      robot.sensors.map((sensor) => [sensor.port, sensor.facing, Math.sign(sensor.yMm)]),
    ).toEqual(
      expect.arrayContaining([
        ['D', 'down', 1],
        ['C', 'down', -1],
      ]),
    );
    expect(robot.model?.moving).toEqual(COURSE_MOVING);
  });

  it('has, for unit 12, the same robot with the parking sensor on F, looking back', () => {
    const parking = ROBOTS.parking.robot;
    expect(parking.drive).toEqual(robot.drive);
    expect(parking.motors).toEqual(robot.motors);
    expect(
      parking.sensors.map((sensor) => [sensor.port, sensor.facing, Math.sign(sensor.yMm)]),
    ).toEqual(
      expect.arrayContaining([
        ['D', 'down', 1],
        ['C', 'down', -1],
        ['F', 'backward', 0],
      ]),
    );
    // Longer at the back only: the sensor sticks out behind the robot.
    expect(footprint(parking).minX).toBeLessThan(footprint(robot).minX - 20);
    expect(footprint(parking).maxX).toBeCloseTo(footprint(robot).maxX, 0);
  });

  it('has, for project 2, the same robot with the distance sensor on F, looking forward', () => {
    const cruise = ROBOTS.cruise.robot;
    expect(cruise.drive).toEqual(robot.drive);
    expect(cruise.motors).toEqual(robot.motors);
    expect(cruise.model?.moving).toEqual(COURSE_MOVING);
    expect(
      cruise.sensors.map((sensor) => [sensor.port, sensor.facing, Math.sign(sensor.yMm)]),
    ).toEqual(
      expect.arrayContaining([
        ['D', 'down', 1],
        ['C', 'down', -1],
        ['F', 'forward', 1],
      ]),
    );
    // The same outline: the sensor sits above the claw, no further forward than the robot's front,
    // so what it reads is the gap from the robot's front.
    expect(footprint(cruise)).toEqual(footprint(robot));
    const distance = cruise.sensors.find((sensor) => sensor.type === 'distance')!;
    expect(distance.xMm).toBeCloseTo(footprint(cruise).maxX, 0);
  });
});

describe('the course and the projects', () => {
  it('names every level once, and each goal its own zones and parcels', () => {
    const ids = ALL_LEVELS.map((level) => level.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(UNITS.map((unit) => unit.number)).toEqual(UNITS.map((_, index) => index));
    for (const level of ALL_LEVELS) {
      // A level's unit, or its project (ADR 0033).
      expect(level.unit).toBe(
        UNITS.find((unit) => unit.levels.includes(level))?.id ??
          PROJECTS.find((project) => project.levels.includes(level))?.id,
      );
      const zones = new Set(level.scene.zones.map((zone) => zone.id));
      const parcels = new Set(level.scene.parcels.map((parcel) => parcel.id));
      for (const goal of level.goals) {
        if ('zone' in goal) expect(zones, `${level.id}: ${goal.zone}`).toContain(goal.zone);
        if ('parcel' in goal) expect(parcels, `${level.id}: ${goal.parcel}`).toContain(goal.parcel);
      }
      expect(level.hints.length, level.id).toBeGreaterThanOrEqual(2);
      if (level.controller) {
        // A recording is well made, and ends with Menu, which ends a controller program.
        expect(tapeProblems(level.controller), level.id).toEqual([]);
        expect(level.controller.at(-1)?.buttons, level.id).toEqual(['MENU']);
      }
      // The robot starts on the mat.
      expect(level.start.xMm).toBeGreaterThan(0);
      expect(level.start.xMm).toBeLessThan(level.scene.widthMm);
      expect(level.start.yMm).toBeGreaterThan(0);
      expect(level.start.yMm).toBeLessThan(level.scene.heightMm);
    }
  });
});

/** A house model's half size (town-props.ts) and half the robot's width, mm. */
const HOUSE_CLEAR_MM = 40 + 60;

/** A level's runs are whole simulations (some of a loop that runs until the time is up). */
const RUNS_MS = 30_000;

describe.each(
  ALL_LEVELS.filter((level) => level.kind === 'guide').map((level) => [level.id, level] as const),
)('guide %s', (_, level) => {
  it('has steps to do with the real robot, and no blocks', () => {
    expect(level.steps?.length).toBeGreaterThanOrEqual(3);
    expect(level.blocks).toEqual([]);
    expect(level.goals).toEqual([]);
  });
});

describe('the races (ADR 0040)', () => {
  // A race has no robot, no mat and no blocks, so the checks of a program below cannot be made of
  // it. What they are for holds for a race too, and is checked in race/races.test.ts by trying
  // every plan there is: the best plan passes, none is better, and the first plan does not pass.
  const races = ALL_LEVELS.filter((level) => level.kind === 'race');

  it('has each race once, and no level with a race that is of another kind', () => {
    expect(races.map((level) => level.race)).toEqual(RACE_IDS);
    expect(ALL_LEVELS.filter((level) => level.race !== undefined)).toEqual(races);
  });

  it('has nothing of a robot’s program, which its page would never show', () => {
    for (const level of races) {
      expect(level, level.id).toMatchObject({ blocks: [], program: [], solution: [], goals: [] });
      expect(level.partner ?? level.controller ?? level.trials ?? level.steps).toBeUndefined();
    }
  });
});

describe('“at the same time” in the solutions (ADR 0025, D3)', () => {
  it('marks a solution’s block only where one motor really is in two places', () => {
    // A mark on a correct answer tells a child it is wrong: P2-4's place that only sets the speed
    // was counted as moving the robot until 2026-12-21. Unit 14's 14-6 and 14-8 do use the claw's
    // motor in both places, one after the other, so D3's note is right there; since 2026-12-21 it
    // says that places taking turns are fine, and those two levels' stories say why they are marked
    // (the maintainer's choice: option (a)).
    const marked: Record<string, string[]> = {};
    for (const level of ALL_LEVELS) {
      const programs: [WorkspaceState, TeamRobot | undefined][] = level.partner
        ? [
            [solutionWorkspace(level), 'A'],
            [partnerWorkspace(level), 'B'],
          ]
        : [[solutionWorkspace(level), undefined]];
      for (const [state, who] of programs) {
        const said = python(state, level, who)
          .warnings.map((warning) => warning.message)
          .filter((message) => message.includes(' places at the same time. '));
        if (said.length > 0) marked[who ? `${level.id} ${who}` : level.id] = said;
      }
    }
    const claw =
      'Motor E is used in two places at the same time. If two places command it at once, the later command takes over. That is fine when the places take turns, for example when one waits for a signal from the other.';
    expect(marked).toEqual({ 'together-6': [claw], 'together-8': [claw] });
    // A level whose own answer is marked says so before the child builds it.
    for (const id of Object.keys(marked)) {
      expect(ALL_LEVELS.find((level) => level.id === id)?.story, id).toContain(
        'use motor E, so the block “at the same time” warns about it; that is fine here, because they take turns',
      );
    }
  });
});

/**
 * In 3D, the robot never drives through a house: the middle of the robot stays clear of each house
 * model by more than half the robot's width.
 */
function expectNoHouseDrivenThrough(
  level: Level,
  runs: Awaited<ReturnType<typeof runAll>>['runs'],
) {
  for (const { trial, result } of runs) {
    const houses = townProps(trial.scene, trial.start ?? level.start).filter(
      (prop) => prop.kind === 'house',
    );
    for (const house of houses) {
      const through = result.frames.find(
        (frame) =>
          Math.abs(frame.pose.xMm - house.xMm) < HOUSE_CLEAR_MM &&
          Math.abs(frame.pose.yMm - house.yMm) < HOUSE_CLEAR_MM,
      );
      expect(through && `${trial.label}: a house at ${house.xMm}, ${house.yMm}`).toBeFalsy();
    }
  }
}

describe.each(
  // Every level with a program: a guide is done with the real robot, a race with a plan of boxes.
  ALL_LEVELS.filter(hasProgram).map((level) => [level.id, level] as const),
)('level %s', (_, level) => {
  it(
    'passes with its solution on every version of its mat, in its best number of blocks or fewer',
    async () => {
      const { runs, verdict, shape } = await runAll(level, solutionWorkspace(level));
      expect(verdict.goals.filter((goal) => !goal.ok).map((goal) => goal.message)).toEqual([]);
      expect(verdict.passed).toBe(true);
      expect(verdict.blocks).toBeLessThanOrEqual(level.best);
      expect(verdict.stars).toBe(3);
      // A level with its own time limit says how long the run took, within it.
      if (level.seconds) {
        expect(timeWords(level, verdict)).toMatch(
          new RegExp(`^The run took \\d+ s of the ${level.seconds} s allowed\\.$`),
        );
        expect(verdict.timeMs).toBeLessThanOrEqual(level.seconds * 1000);
      }
      // The solution uses only the level's blocks, and the ones it starts with.
      const offered = new Set([
        ...level.blocks.map((item) => item.type),
        ...programShape(startWorkspace(level)).blocks.map((block) => block.type),
      ]);
      for (const block of shape.blocks.filter((each) => !each.type.startsWith('math_'))) {
        expect(offered, `${level.id}: ${block.type}`).toContain(block.type);
      }
      if (level.prediction) {
        const end = runs[0]!.result.frames.at(-1)!.pose;
        expect(zoneAt(level.scene, end.xMm, end.yMm)?.id).toBe(level.prediction.answer);
      }
      expectNoHouseDrivenThrough(level, runs);
    },
    RUNS_MS,
  );

  if (level.aiAnswer) {
    it(
      `starts with an AI’s program that is ${level.aiAnswer.right ? 'right' : 'wrong'}, as it says`,
      async () => {
        const { runs, verdict } = await runAll(level, startWorkspace(level));
        expect(verdict.passed).toBe(level.aiAnswer!.right);
        expectNoHouseDrivenThrough(level, runs);
        // A wrong one fails by where the robot goes, not by an error: the child sees it.
        expect(verdict.endedSaid).toEqual([]);
      },
      RUNS_MS,
    );
  }

  if (level.kind === 'fix') {
    it(
      'does not pass with the program it starts with',
      async () => {
        const { verdict } = await runAll(
          level,
          startWorkspace(level),
          level.partner ? partnerWorkspace(level, level.partner.program) : undefined,
        );
        expect(verdict.passed).toBe(false);
      },
      RUNS_MS,
    );
  }

  if (level.naive) {
    it(
      'does not pass with the program a child might try first',
      async () => {
        const { verdict } = await runAll(
          level,
          programWorkspace(
            level.naive!,
            level.naiveDefines ?? level.defines ?? [],
            level.variables ?? [],
          ),
          level.partner ? partnerWorkspace(level, level.partner.naive) : undefined,
        );
        expect(verdict.passed).toBe(false);
      },
      RUNS_MS * 2,
    );
  }

  if ((level.trials ?? []).length > 0) {
    it(
      'cannot be passed by a program that only fits its first mat',
      async () => {
        // Each version needs the program to look: the solution of one alone fails another.
        const { runs } = await runAll(level, solutionWorkspace(level));
        expect(runs.length).toBeGreaterThan(1);
        expect(level.blind, `${level.id} needs a blind program to show this`).toBeDefined();
        const blind = await runAll(
          level,
          programWorkspace(level.blind!, level.defines ?? [], level.variables ?? []),
          level.partner ? partnerWorkspace(level, level.partner.blind) : undefined,
        );
        expect(blind.verdict.passed).toBe(false);
        expect(blind.runs.some((each) => each.verdict.passed)).toBe(true);
      },
      // Twice the runs of the test above (the solution's and the blind program's, on every
      // version), and the slowest levels' claw and parcels: mission-9's took 41-43 s of 60 in two
      // full runs on the dev host (2026-12-05). Since the claw was rebuilt from the SPIKE Prime
      // set's parts (2026-12-17), mission-9's blind program pushes the first parcel away on its
      // turned mats and closes the claw on nothing, which never stalls on the page, so those runs
      // go to the level's 120 s: about 100 s in all on the dev host, and five times leaves room.
      RUNS_MS * 5,
    );
  }
});

describe('a run that did not pass', () => {
  it(
    'says when there are no blocks, and only then',
    async () => {
      const level = LEVELS.find((each) => each.id === 'moves-1')!;
      const empty = await runAll(level, programWorkspace([], [], []));
      expect(empty.verdict.passed).toBe(false);
      expect(empty.verdict.notes).toEqual([
        'There are no blocks under “when the program starts” yet.',
      ]);
      const short = await runAll(level, programWorkspace([move(50)], [], []));
      expect(short.verdict.passed).toBe(false);
      expect(short.verdict.notes).toEqual([]);
    },
    RUNS_MS,
  );
});

describe('two robots (ADR 0026)', () => {
  it(
    'say which robot waited for a message the whole run (15-3 as it starts)',
    async () => {
      const level = LEVELS.find((each) => each.id === 'team-3')!;
      const { verdict, runs } = await runAll(
        level,
        startWorkspace(level),
        partnerWorkspace(level, level.partner!.program),
      );
      expect(verdict.passed).toBe(false);
      expect(runs[0]!.team!.robots.map((robot) => robot.waitingSince)).toEqual([0, 0]);
      expect(verdict.notes).toEqual([
        'Robot A waited for a message the whole run.',
        'Robot B waited for a message the whole run.',
      ]);
      expect(verdict.goals.map((goal) => goal.message)).toEqual([
        expect.stringMatching(/^Robot A stopped .* from the Green house\.$/),
        expect.stringMatching(/^Robot B stopped .* from the Blue house\.$/),
      ]);
    },
    RUNS_MS,
  );

  it(
    'say when the robots touched (15-4, both going at once)',
    async () => {
      const level = LEVELS.find((each) => each.id === 'team-4')!;
      const { verdict } = await runAll(
        level,
        programWorkspace(level.naive!, [], []),
        partnerWorkspace(level, level.partner!.naive),
      );
      expect(verdict.goals.find((goal) => goal.goal.kind === 'never-touch')?.message).toMatch(
        /^The robots touched at \d+\.\d s\. Take turns: one waits for the other’s message\.$/,
      );
    },
    RUNS_MS,
  );
});

describe('when the claw misses', () => {
  const level = LEVELS.find((each) => each.id === 'claw-1')!;
  const tryIt = async (before: BlockState[]) => {
    const state = programWorkspace([...before, closeClaw(), turn(-90), move(300), openClaw()]);
    const { verdict } = await runAll(level, state);
    return verdict.goals.find((goal) => goal.goal.kind === 'carried')!;
  };

  it(
    'says the robot stopped short, or pushed the parcel away',
    async () => {
      const short = await tryIt([move(200)]);
      expect(short.ok).toBe(false);
      expect(short.message).toContain('did not come close enough');
      // Driving straight into it pushes it against the claw's back, where the claw still grips
      // it; coming in at a slant knocks it aside with a finger.
      const slant = await tryIt([turn(6), move(250)]);
      expect(slant.ok).toBe(false);
      expect(slant.message).toContain('pushed it away first');
    },
    RUNS_MS,
  );

  it(
    'says the claw let go before it carried the parcel, even when the open fingers sweep it home',
    async () => {
      const state = programWorkspace([move(250), closeClaw(), openClaw(), turn(-90), move(300)]);
      const { verdict } = await runAll(level, state);
      const carried = verdict.goals.find((goal) => goal.goal.kind === 'carried')!;
      expect(carried.ok).toBe(false);
      expect(carried.message).toContain('before it carried it anywhere');
    },
    RUNS_MS,
  );
});

/**
 * A straight-drive program, made only of blocks the level offers (a child cannot drag in any
 * other): turn to face each place the level asks for (the zones to visit, in order, then the one
 * to end in), or turn its back to it and drive backward when that turns less, drive straight to
 * its middle, and turn to the heading asked for. `null` for a level with goals a straight drive
 * cannot meet (parcels, the claw, lights), or without the move block (or the turn block, when
 * one is needed).
 */
function straightProgram(level: Level): BlockState[] | null {
  const offered = new Set([
    ...level.blocks.map((item) => item.type),
    ...programShape(startWorkspace(level)).blocks.map((block) => block.type),
  ]);
  if (!offered.has('mp_move')) return null;
  const zones = new Map(level.scene.zones.map((zone) => [zone.id, zone]));
  const stops: { x: number; y: number }[] = [];
  let facing: number | null = null;
  for (const goal of level.goals) {
    if (goal.kind === 'visit' || goal.kind === 'robot-in' || goal.kind === 'robot-inside') {
      const zone = zones.get(goal.zone)!;
      stops.push({ x: zone.xMm + zone.widthMm / 2, y: zone.yMm + zone.heightMm / 2 });
    } else if (goal.kind === 'facing') facing = goal.headingDeg;
    else if (!['avoid', 'no-bump', 'never-touch', 'ends'].includes(goal.kind)) return null;
  }
  if (stops.length === 0) return null;
  const wrap = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;
  const program: BlockState[] = [];
  const turnBy = (right: number) => {
    if (right === 0) return true;
    program.push(turn(right));
    return offered.has('mp_move_turn');
  };
  let { xMm: x, yMm: y, headingDeg: heading } = level.start;
  for (const stop of stops) {
    const bearing = (Math.atan2(stop.y - y, stop.x - x) * 180) / Math.PI;
    // The MAT frame turns counter-clockwise; the turn block, as Pybricks, clockwise.
    const ahead = Math.round(-wrap(bearing - heading));
    const back = Math.round(-wrap(bearing + 180 - heading));
    const backward = Math.abs(back) < Math.abs(ahead);
    if (!turnBy(backward ? back : ahead)) return null;
    const distance = Math.round(Math.hypot(stop.x - x, stop.y - y));
    program.push(move(distance, backward ? 'BACKWARD' : 'FORWARD'));
    [x, y, heading] = [stop.x, stop.y, backward ? bearing + 180 : bearing];
  }
  if (facing !== null && !turnBy(Math.round(-wrap(facing - heading)))) return null;
  return program;
}

/**
 * A level's best is the fewest blocks it really takes (the maintainer's rule, 2026-12-13, after a
 * child passed level 1-3 in two blocks where it said three): where nothing stands in the way, any
 * route passes and a straight drive sets the fewest; where a level wants its own route or skill,
 * its mat stops a straight drive, with an obstacle or other versions of the mat.
 */
describe.each(
  ALL_LEVELS.filter(
    (level) => !level.partner && !level.controller && level.kind !== 'predict' && hasProgram(level),
  ).map((level) => [level.id, level] as const),
)('level %s, its fewest blocks', (_, level) => {
  it(
    'cannot be passed by driving straight in fewer blocks than its best',
    async () => {
      const program = straightProgram(level);
      if (!program || program.length >= level.best) return;
      const { verdict } = await runAll(
        level,
        programWorkspace(program, level.defines ?? [], level.variables ?? []),
      );
      expect(verdict.passed, `${level.id}: a straight drive of ${program.length} blocks`).toBe(
        false,
      );
    },
    RUNS_MS,
  );
});

/**
 * The ways with one corner to the one place a level asks the robot to end in, passing everything it must
 * avoid at a robot's half width and over everything it must visit: turn, drive, turn, drive. None for
 * a level with other goals, or one that does not offer the move and the turn blocks.
 */
function oneCornerPrograms(level: Level): BlockState[][] {
  const offered = new Set([
    ...level.blocks.map((item) => item.type),
    ...programShape(startWorkspace(level)).blocks.map((block) => block.type),
  ]);
  if (!offered.has('mp_move') || !offered.has('mp_move_turn')) return [];
  const zones = new Map(level.scene.zones.map((each) => [each.id, each]));
  const ends = level.goals.flatMap((goal) =>
    goal.kind === 'robot-in' || goal.kind === 'robot-inside' ? [zones.get(goal.zone)!] : [],
  );
  const visits = level.goals.flatMap((goal) =>
    goal.kind === 'visit' ? [zones.get(goal.zone)!] : [],
  );
  const avoids = level.goals.flatMap((goal) =>
    goal.kind === 'avoid' ? [zones.get(goal.zone)!] : [],
  );
  const known = ['robot-in', 'robot-inside', 'visit', 'avoid', 'no-bump', 'ends'];
  if (ends.length !== 1 || !level.goals.every((goal) => known.includes(goal.kind))) return [];
  type Place = readonly [number, number];
  type Zone = (typeof ends)[number];
  /** Whether the straight way from `a` to `b` comes within `near` millimetres of a zone. */
  const passes = (a: Place, b: Place, each: Zone, near: number) =>
    Array.from({ length: 41 }, (_, k) => k / 40).some((t) => {
      const [x, y] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return (
        x > each.xMm - near &&
        x < each.xMm + each.widthMm + near &&
        y > each.yMm - near &&
        y < each.yMm + each.heightMm + near
      );
    });
  const HALF_WIDTH_MM = 62;
  const start: Place = [level.start.xMm, level.start.yMm];
  const to = ends[0]!;
  const middles = [0.15, 0.5, 0.85].flatMap((across) =>
    [0.15, 0.5, 0.85].map(
      (up): Place => [to.xMm + across * to.widthMm, to.yMm + up * to.heightMm] as const,
    ),
  );
  const wrap = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;
  const programs: BlockState[][] = [];
  for (let x = 75; x < level.scene.widthMm - 60; x += 50) {
    for (let y = 75; y < level.scene.heightMm - 60; y += 50) {
      const corner: Place = [x, y];
      const end = middles.find(
        (each) =>
          !avoids.some(
            (zone) =>
              passes(start, corner, zone, HALF_WIDTH_MM) ||
              passes(corner, each, zone, HALF_WIDTH_MM),
          ) &&
          visits.every((zone) => passes(start, corner, zone, 0) || passes(corner, each, zone, 0)),
      );
      if (!end) continue;
      const out = (Math.atan2(y - start[1], x - start[0]) * 180) / Math.PI;
      const on = (Math.atan2(end[1] - y, end[0] - x) * 180) / Math.PI;
      programs.push([
        turn(Math.round(-wrap(out - level.start.headingDeg))),
        move(Math.round(Math.hypot(x - start[0], y - start[1]))),
        turn(Math.round(-wrap(on - out))),
        move(Math.round(Math.hypot(end[0] - x, end[1] - y))),
      ]);
    }
  }
  return programs;
}

/** The blocks from this one down, each on its own. */
function listOf(first: BlockState | undefined): BlockState[] {
  const list: BlockState[] = [];
  for (let at = first; at; at = at.next?.block) list.push({ ...at, next: undefined });
  return list;
}

/** The blocks inside a block, by the name of the place they are in: `DO0`, `ELSE`, … */
const STATEMENTS = /^(DO\d*|ELSE)$/;
const insides = (block: BlockState) =>
  Object.entries(block.inputs ?? {})
    .filter(([name, input]) => STATEMENTS.test(name) && input.block)
    .map(([name, input]) => [name, listOf(input.block)] as const);
const withInside = (block: BlockState, name: string, list: readonly BlockState[]): BlockState => ({
  ...block,
  inputs: { ...block.inputs, [name]: { block: chain(list) } },
});

/**
 * The programs one step shorter than this one: a block left out, a block's inside without the block, or
 * the block both ways of an "if" begin or end with, put before or after it.
 */
function shorterPrograms(list: readonly BlockState[]): { how: string; program: BlockState[] }[] {
  return list.flatMap((block, i) => {
    const put = (how: string, ...now: BlockState[]) => ({
      how,
      program: [...list.slice(0, i), ...now, ...list.slice(i + 1)],
    });
    const inside = insides(block);
    const found = [
      put(`without block ${i + 1}, ${block.type}`),
      ...inside.flatMap(([name, body]) => [
        put(`only what is inside block ${i + 1}, ${name}`, ...body),
        ...shorterPrograms(body).map((each) =>
          put(`in block ${i + 1}, ${name}: ${each.how}`, withInside(block, name, each.program)),
        ),
      ]),
    ];
    const [yes, no] = ['DO0', 'ELSE'].map((way) => inside.find(([name]) => name === way)?.[1]);
    if (block.type !== 'controls_if' || !yes || !no) return found;
    const both = (yesNow: BlockState[], noNow: BlockState[]) =>
      withInside(withInside(block, 'DO0', yesNow), 'ELSE', noNow);
    const same = (a?: BlockState, b?: BlockState) => JSON.stringify(a) === JSON.stringify(b);
    if (same(yes.at(-1), no.at(-1))) {
      found.push(
        put(`${BOTH_WAYS} ${i + 1} end`, both(yes.slice(0, -1), no.slice(0, -1)), yes.at(-1)!),
      );
    }
    if (same(yes[0], no[0])) {
      found.push(put(`${BOTH_WAYS} ${i + 1} begin`, yes[0]!, both(yes.slice(1), no.slice(1))));
    }
    return found;
  });
}
const BOTH_WAYS = 'one block for how both ways of block';

/** The levels whose page says "as few as it can take". */
const CALLED_FEWEST = ALL_LEVELS.filter(
  (level) => hasProgram(level) && !level.par && level.kind !== 'predict',
);

describe('"as few as it can take" is said only where it is true', () => {
  it('and not where both ways of an "if" begin or end with the same block', () => {
    const shorter = CALLED_FEWEST.flatMap((level) =>
      shorterPrograms(level.solution)
        .filter(({ how }) => how.includes(BOTH_WAYS))
        .map(({ how }) => `${level.id}: ${how}`),
    );
    expect(shorter).toEqual([]);
  });

  it("and is the number of blocks of the level's own solution", () => {
    const other = CALLED_FEWEST.flatMap((level) => {
      // A level with two robots counts both programs; this is for one.
      if (level.partner) return [];
      const solved = programShape(
        programWorkspace(
          level.solution,
          level.solutionDefines ?? level.defines ?? [],
          level.variables ?? [],
        ),
      ).blocks.length;
      return solved === level.best ? [] : [`${level.id}: best ${level.best}, solution ${solved}`];
    });
    expect(other).toEqual([]);
  });

  it(
    'and not where one corner does it: turn, drive, turn, drive',
    async () => {
      const passing: string[] = [];
      for (const level of CALLED_FEWEST) {
        if (level.partner || level.controller || level.best <= 4) continue;
        // A few of them are enough: where one corner does it, many corners do.
        const ways = oneCornerPrograms(level);
        for (const program of ways.filter((_, i) => i % Math.ceil(ways.length / 5) === 0)) {
          const state = programWorkspace(program, level.defines ?? [], level.variables ?? []);
          if (!(await runAll(level, state)).verdict.passed) continue;
          passing.push(`${level.id}: best ${level.best}`);
          break;
        }
      }
      expect(passing).toEqual([]);
    },
    4 * RUNS_MS,
  );

  /**
   * Not part of the tests, as it takes some minutes for all the levels: with `SHORTER_LEVELS` set it runs
   * every program one step shorter than the solution of each level whose id it matches. A level it
   * names is not at its fewest blocks: it needs a lower `best`, or `par`.
   *
   *     docker compose run --rm -e SHORTER_LEVELS='^sensors-' dev \
   *       pnpm vitest run src/lib/learn/levels.test.ts -t 'one step shorter'
   */
  const wanted = process.env.SHORTER_LEVELS;
  const TAKES_TIME = /move|turn|wait|drive|motor|sound|note|follow|step|call|repeat_ext/;
  // Nothing here stops a program that goes round for ever and takes no time.
  const stuck = (list: readonly BlockState[]): boolean =>
    list.some(
      (block) =>
        (/forever|whileUntil/.test(block.type) &&
          !TAKES_TIME.test(JSON.stringify(insides(block)))) ||
        insides(block).some(([, body]) => stuck(body)),
    );
  if (wanted) {
    const named = CALLED_FEWEST.filter(
      (level) => !level.controller && new RegExp(wanted).test(level.id),
    );
    it.each(named.map((level) => [level.id, level] as const))(
      '%s does not pass with a program one step shorter than its solution',
      async (_, level) => {
        const passing: string[] = [];
        for (const { how, program } of shorterPrograms(level.solution)) {
          if (stuck(program)) continue;
          const defines = level.solutionDefines ?? level.defines ?? [];
          const state = programWorkspace(program, defines, level.variables ?? []);
          if (!level.partner && python(state, level).problems.length > 0) continue;
          if ((await runAll(level, state)).verdict.passed) passing.push(how);
        }
        expect(passing).toEqual([]);
      },
      10 * 60_000,
    );
  }
});

describe('project 7 asks for the idea of its level (a second reader found these ways round, 2026-12-24)', () => {
  const level = (id: string) => ALL_LEVELS.find((each) => each.id === id)!;

  it('P7-1 does not pass with the block "lamp" left empty', async () => {
    const one = level('minutes-1');
    const program = [...one.program, driveTo(1800, 800)];
    const { verdict } = await runAll(one, programWorkspace(program, one.defines));
    expect(verdict.passed).toBe(false);
  });

  it(
    'P7-3 does not pass without looking for the card',
    async () => {
      const three = level('minutes-3');
      const program = [three.program[0]!, call('lamp'), call('home')];
      const { verdict } = await runAll(three, programWorkspace(program, three.defines));
      expect(verdict.passed).toBe(false);
    },
    RUNS_MS,
  );
});
