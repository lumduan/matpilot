/**
 * Running a program on a mat (ADR 0016, step 7c): the program's own Python files run in
 * MicroPython (WebAssembly), with the simulated `pybricks` (./pybricks.ts) calling into the
 * simulation (./engine.ts) through a JavaScript module named `_sim`. The result is a timeline to
 * play back: the robot's pose over time, what the program printed and showed, and how it ended.
 *
 * This file runs inside a Web Worker in the page (./sim.worker.ts), and in Node for the tests;
 * `load` is MicroPython's own loader in both.
 *
 * A run of a program's marked copy (ADR 0028, step 18b; ../blocks/generator.ts,
 * `SteppedProgram`) also records its steps, and each sensor's reading when it changes: the run
 * itself is the same as the plain program's (../learn/steps.test.ts runs every level both ways).
 */
import type { PortName } from '../blocks/pybricks';
import {
  Simulation,
  type DriveSettings,
  type Frame,
  type Pose,
  type SimRobot,
  type WallName,
} from './engine';
import { place } from '../geometry/rect';
import { phrase, type Phrase } from '../i18n/phrase-key';
import { drawDrift, type DriftInput, type DriftModel } from './drift';
import { HubLightsRecorder, type HubLights } from './hub-lights';
import { RunOutput, shorten } from './output';
import { PYBRICKS_FILES, STEPS_MODULE, simModule } from './pybricks';
import { isStepMarkerLine } from '../blocks/steps';
import { listMistake } from '../blocks/list-mistakes';
import {
  MovableObjects,
  movable,
  solidFootprint,
  type PhysicsRobot,
  type Rapier,
  type RobotPhysics,
  type Solid,
} from '../physics/world';
import type { SimContact, SimPhysics } from './engine';
import type { Footprint } from '../physics/footprint';
import { stateAt, type ControllerTape } from '../controller/tape';
import { boxRect, type MovingGeometry, type RobotBox } from '../ldraw/moving';
import {
  DEFAULT_COLORS,
  DISTANCE_MAX_MM,
  facingAngle,
  hsvReflected,
  matchColor,
  rawFromColor,
  rayDistance,
  reflection,
  spotColor,
  touching,
  type MatPixels,
  type Rect,
} from './sensors';

export interface SimFile {
  readonly name: string;
  readonly code: string;
}

export interface SimInput {
  /** The program's files; main.py is where it starts. */
  readonly files: readonly SimFile[];
  readonly robot: SimRobot;
  readonly start: Pose;
  readonly timeLimitMs: number;
  /** Speeds measured or typed in on the Robots page, in place of the firmware's defaults. */
  readonly driveSpeed: DriveSettings | null;
  /** The robot's sensors, where they are on it (Robots page). */
  readonly sensors: readonly SimSensor[];
  /** The mat: its size, its picture at 1 px/mm (for the colour sensor), its solid objects. */
  readonly mat: {
    readonly widthMm: number;
    readonly heightMm: number;
    readonly pixels: MatPixels | null;
    readonly objects: readonly Rect[];
    /**
     * Walls round the mat (ADR 0021): the distance and touch sensors find them (on unless said
     * otherwise), and they stop the robot when this is true and the robot has an outline.
     */
    readonly walls?: boolean;
  };
  /**
   * Solid objects and stalls (ADR 0020, step 13a): the mat's objects, solid; walls and objects
   * stop the robot, its wheels stop, and its motors stall. Absent or `null`: as before.
   */
  readonly physics?: {
    readonly solids: readonly Solid[];
    /** The robot's moving parts (13c), from its LEGO model (../ldraw/moving.ts). */
    readonly moving?: readonly MovingGeometry[];
    /** The boxes of its parts that do not move; absent: its outline as one box. */
    readonly body?: readonly RobotBox[];
  } | null;
  /**
   * A recorded controller (ADR 0022, unit 8): the program's XboxController plays it back from
   * the moment it connects. Absent or `null`: the program cannot use a controller on the mat.
   */
  readonly controller?: ControllerTape | null;
  /**
   * Drive like a real robot (ADR 0027, step 17a; ./drift.ts): the robot this seed draws from the
   * robot's drift. Absent or `null`: the run is exact, as before.
   */
  readonly drift?: DriftInput | null;
  /**
   * What `random` starts from (a whole number), so that the same program with random numbers in it
   * does the same each time: a Learn level's run must not pass once and fail the next time with
   * nothing changed (ADR 0033, project 6). Absent: MicroPython's own start, different each run, as
   * on the hub.
   */
  readonly randomSeed?: number;
}

export interface SimSensor {
  readonly type: 'color' | 'distance' | 'force';
  readonly port: PortName;
  /** In the ROBOT frame: ahead (+) of the wheels, to the left (+). */
  readonly xMm: number;
  readonly yMm: number;
  readonly facing: string;
}

export interface SimEvent {
  /** Virtual time, ms. */
  readonly t: number;
  /**
   * What the program printed, or what the hub's light, display or speaker did. Sensor readings
   * are `SimResult.readings` (ADR 0028), not events.
   */
  readonly kind: 'print' | 'light' | 'display' | 'sound';
  readonly text: string;
}

/**
 * One part run by a `multitask` (ADR 0025), by its function's name (`part_1`, `main`, `when_1`):
 * when it ended, in virtual ms, and whether it finished or was stopped ("until the first one
 * finishes", or the end of the program). `end` is null when the run ended before it did.
 */
export interface TaskSpan {
  readonly name: string;
  readonly end: number | null;
  readonly cut: boolean;
}

/** One `multitask` in a run, for the run's timeline: when it began, and its parts. */
export interface TaskGroup {
  readonly race: boolean;
  readonly start: number;
  readonly tasks: readonly TaskSpan[];
}

/** The most `multitask`s a run keeps for its timeline (one in a loop starts one each time). */
export const MAX_TASK_GROUPS = 12;

export type SimEnd =
  | { readonly reason: 'finished' }
  | { readonly reason: 'time' }
  | { readonly reason: 'unsupported'; readonly what: string }
  | {
      readonly reason: 'error';
      readonly message: string;
      readonly file: string | null;
      readonly line: number | null;
    }
  | { readonly reason: 'busy' };

/**
 * One step of a run of the marked copy (ADR 0028, D2 A): a block, as the run got to it, before it
 * ran.
 */
export interface RunStep {
  /** The marker's number: `StepBlock.n` (../blocks/generator.ts). */
  readonly n: number;
  /** Virtual time, ms. */
  readonly timeMs: number;
  /**
   * The task the step ran in, by the names ./timeline.ts uses ('main', 'part_1', 'when_1'), or
   * null when the program does not run with run_task.
   */
  readonly part: string | null;
  /**
   * D3 B: the program's own variables (Blockly variables, by their Python name, `setup.score`
   * for a shared one in a program of several files) and the inputs of the block of your own the
   * step is in, whose value changed since the step before, as they were when the run got here;
   * absent when none did. A value other than None, a bool, a number or a text is a short text.
   */
  readonly variables?: Readonly<Record<string, number | string | boolean | null>>;
}

/** A sensor's reading in a run of the marked copy, when it differed from its last (D3 B). */
export interface SensorReading {
  /** Virtual time, ms. */
  readonly timeMs: number;
  /** 'A'…'F' */
  readonly port: string;
  /**
   * What was read, by the simulated pybricks call: 'color' (the colour's name, 'RED'), 'hsv'
   * (as Python prints it: 'Color(h=0, s=0, v=0)'), 'reflection' and 'ambient' (%), 'distance'
   * (mm: the distance sensor's, or a touch sensor's travel), 'force' (N: what a touch sensor's
   * pressed() and touched() compare).
   */
  readonly kind: string;
  readonly value: number | string | boolean | null;
}

/** The most steps a run keeps (`stepsCut` says when it had more), as printed lines are capped. */
export const MAX_STEPS = 20_000;
/** The most characters of the variables' names and values its steps keep, all together. */
const MAX_STEPS_TEXT = 4_000_000;
/** The most sensor readings a run keeps. */
export const MAX_READINGS = 20_000;
/** The most characters of a name or value in a step, a reading, a part or a missing sensor. */
const MAX_NAME = 200;
/** The most parts of one `multitask`, and the most missing sensors, a run keeps. */
const MAX_NAMES = 100;

/** A sensor the program reads that the robot does not have on that port. */
const MISSING_SENSOR: Record<SimSensor['type'], Phrase['key']> = {
  color: 'matrun.sensor.color',
  distance: 'matrun.sensor.distance',
  force: 'matrun.sensor.force',
};
/** One that is there, but looks where it cannot read the mat. */
const MISSING_FACING: Record<SimSensor['type'], Phrase['key']> = {
  color: 'matrun.sensorDown.color',
  distance: 'matrun.sensorOut.distance',
  force: 'matrun.sensorOut.force',
};

export interface SimResult {
  readonly frames: readonly Frame[];
  readonly events: readonly SimEvent[];
  /**
   * Only when it is true: `events` or `hub` leaves out some of what the run printed or did
   * (./output.ts).
   */
  readonly outputCut?: boolean;
  /** Only when the program used them: the hub's 5 × 5 lights and its button (./hub-lights.ts). */
  readonly hub?: HubLights;
  readonly end: SimEnd;
  /**
   * When it ended with an error: the program's lines the error came through, the outermost first
   * (at most MAX_TRACE), from which the page finds the block that stopped it.
   */
  readonly trace?: readonly TraceLine[];
  /** Virtual time when it ended, ms. */
  readonly timeMs: number;
  /** Each `multitask` the program ran, its first MAX_TASK_GROUPS (ADR 0025): the timeline. */
  readonly tasks?: readonly TaskGroup[];
  /** Sensors the program read that the robot does not have where it reads them. */
  readonly sensorsMissing: readonly Phrase[];
  /** When the robot first pressed against each of the mat's walls (ADR 0021). */
  readonly wallContacts: readonly { readonly wall: WallName; readonly at: number }[];
  /**
   * With solid objects (ADR 0020): the objects the robot can push, in the order of each frame's
   * `objects`, and what happened to them and to the motors.
   */
  readonly physics: {
    readonly pushable: readonly Solid[];
    readonly contacts: readonly SimContact[];
    /** The moving parts, in the order of each frame's `parts` angles. */
    readonly moving?: readonly { readonly name: string; readonly port: PortName }[];
  } | null;
  /** The DriveBase the program made: its idea of the wheels, for comparing with the robot. */
  readonly programDrive: {
    readonly wheelDiameterMm: number;
    readonly trackMm: number;
    readonly left: PortName;
    readonly right: PortName;
    /** It steers by the hub's gyro, so its turns do not hang on `trackMm`. */
    readonly gyro?: boolean;
  } | null;
  /** Only when the run's files carry markers (ADR 0028): its steps, the first MAX_STEPS. */
  readonly steps?: readonly RunStep[];
  /** With `steps`: true when the run had more than MAX_STEPS (or MAX_STEPS_TEXT). */
  readonly stepsCut?: boolean;
  /** With `steps`: each sensor's reading when it changed, the first MAX_READINGS. */
  readonly readings?: readonly SensorReading[];
  /** Only when it drove like a real robot (ADR 0027, 17a): the robot its seed drew. */
  readonly drift?: DriftModel;
}

type Printed<Lines extends boolean, Text> = {
  linebuffer: Lines;
  stdout?: (printed: Text) => void;
  stderr?: (printed: Text) => void;
};

/**
 * MicroPython's loader (@micropython/micropython-webassembly-pyscript). With `linebuffer: false`
 * it hands over each byte as it is printed; with `true` it keeps a line however long it gets
 * (micropython.mjs 1.29.0-6, `loadMicroPython`).
 */
export type LoadMicroPython = (
  options: { url?: string; heapsize?: number } & (
    Printed<false, Uint8Array> | Printed<true, string>
  ),
) => Promise<{
  FS: {
    mkdir(path: string): void;
    writeFile(path: string, data: string): void;
  };
  registerJsModule(name: string, module: object): void;
  runPython(code: string): unknown;
  /** A Python module, its functions callable from JavaScript. */
  pyimport(name: string): unknown;
}>;

/** The simulation's own Python (./pybricks.ts), which stands for the hub's firmware. */
const NOT_THE_PROGRAM = /^\/?(?:pybricks\/|_)/;

/**
 * The last file and line of the program in a Python error's traceback, and its message: the line of
 * the block that failed, not of the simulated `pybricks` it called.
 */
export function readTraceback(text: string): {
  message: string;
  file: string | null;
  line: number | null;
} {
  const lines = text.trim().split('\n');
  const message = lines.at(-1)?.trim() ?? text;
  let file: string | null = null;
  let line: number | null = null;
  for (const each of lines) {
    const match = /File "([^"]+)", line (\d+)/.exec(each);
    if (match && !NOT_THE_PROGRAM.test(match[1]!)) {
      file = match[1] === '<stdin>' ? 'main.py' : match[1]!.replace(/^\//, '');
      line = Number(match[2]);
    }
  }
  return { message, file, line };
}

/** A line of the program that a Python error came through. */
export interface TraceLine {
  /** The file, by its name in the program, and the 1-based line. */
  readonly file: string;
  readonly line: number;
  /** The line's Python, without its indent; empty when the file is not known. */
  readonly code: string;
}

/** The most lines kept of a traceback: a block of your own that calls itself makes hundreds. */
export const MAX_TRACE = 20;

/**
 * Every line of the program a Python error came through, the outermost first, from its traceback
 * (the last MAX_TRACE, nearest the error): the lines of `files`, never those of the simulated
 * `pybricks`. ../blocks/why-stopped.ts finds the block that stopped the program from them.
 */
export function traceLines(
  text: string,
  files: readonly { readonly name: string; readonly code: string }[],
): TraceLine[] {
  const lines: TraceLine[] = [];
  for (const each of text.split('\n')) {
    // A frame's own line, never a text of the program's quoted in the error's message.
    const match = /^\s+File "([^"]+)", line (\d+)/.exec(each);
    if (!match || NOT_THE_PROGRAM.test(match[1]!)) continue;
    const name = match[1] === '<stdin>' ? 'main.py' : match[1]!.replace(/^\//, '');
    const file = files.find((one) => one.name === name);
    const line = Number(match[2]);
    if (file) lines.push({ file: name, line, code: file.code.split('\n')[line - 1]?.trim() ?? '' });
  }
  return lines.slice(-MAX_TRACE);
}

/**
 * A robot that shares the mat with other robots, each running its own program on its own hub
 * (ADR 0026, two robots; ./team.ts runs them). Its program must hand its work to `run_task`: the
 * team's runner then runs every robot's task a round at a time on one clock.
 */
export interface TeamLink {
  /** The other robots, where they are now: they stop this robot, and its sensors see them. */
  readonly others: () => readonly { readonly name: string; readonly footprint: Footprint }[];
  /** The radio every robot in the team shares (Pybricks' BLERadio). */
  readonly radio: {
    broadcast(channel: number, data: string | null, now: number): void;
    observe(channel: number, now: number): string | null;
  };
}

/**
 * Calls to the simulation that only read. Any other call during a team robot's turn (a move, a
 * stop, a light, a message) may end an await of another of its tasks (a newer command on the same
 * motor ends the older one's await), so that robot takes its turn again next round.
 */
const READ_ONLY_CALLS = new Set([
  'now',
  // Only notes a part's start or end for the timeline.
  'task_event',
  // Only notes a step of the marked copy (ADR 0028); it is no read either (TEAM_READS_PER_ROUND).
  'step',
  // The hub's lights again, for their picture: `hub_event` beside it is the command.
  'hub_show',
  'halted',
  'tick',
  'team',
  'wake_on',
  'radio_observe',
  'motor_angle',
  'motor_speed',
  'motor_done',
  'motor_stall_reached',
  'motor_stalled',
  'drive_stalled',
  'limit_speed',
  'limit_acceleration',
  'drive_setting',
  'drive_limit',
  'drive_distance',
  'drive_angle',
  'drive_done',
  'gyro_heading',
  'gyro_in_use',
  'sensor_color',
  'sensor_hsv',
  'sensor_value',
  'xbox_value',
  'xbox_buttons',
]);

/** What a team robot's task waits for, as it said when it gave a turn (./pybricks.ts, wake_on). */
type Wake =
  | { readonly kind: 'round' }
  | { readonly kind: 'time'; readonly at: number }
  | { readonly kind: 'drive' }
  | { readonly kind: 'motor' | 'stall'; readonly port: PortName };

/**
 * In a team, the most reads (sensors, angles, the clock) one robot may make in one round. Time moves
 * only between rounds, so a loop that reads without ever waiting would never let a round end; on
 * the mat alone, each read costs 1 ms, so this many is a whole second of reading.
 */
export const TEAM_READS_PER_ROUND = 1000;

/** One program's run, started; `runProgram` runs it to its end, a team a round at a time. */
export interface ProgramRun {
  readonly sim: Simulation;
  /** Runs main.py: to its end, or, in a team, until `run_task` hands its task over. */
  start(): 'ended' | 'handed-over';
  /** In a team: one round of the task handed over; true when the program has ended. */
  step(): boolean;
  /**
   * In a team: whether what the task waits for may have happened, so it must take its turn this
   * round. A task that is not ready would only find it is still waiting (./team.ts).
   */
  ready(): boolean;
  /** In a team: where the other robots are now. */
  refresh(): void;
  /** Stops every motor the program made, as the firmware does when a program ends. */
  stopAll(): void;
  result(): SimResult;
}

/** A name from Python, short: a port, a sensor's kind, a variable, a part. */
const asName = (value: unknown) => shorten(String(value), MAX_NAME);
const asPort = (value: unknown) => asName(value) as PortName;
const asBool = (value: unknown) => value === true || value === 1;

export interface RunOptions {
  readonly wasmUrl?: string;
  /** The physics engine, loaded and initialised, for objects the robot can push (ADR 0020). */
  readonly loadRapier?: () => Promise<Rapier>;
  /**
   * Called once, when everything the run needs is loaded and nothing of the program has run yet:
   * where the worker closes itself off (./lockdown.ts).
   */
  readonly beforeStart?: () => void;
}

export async function runProgram(
  load: LoadMicroPython,
  input: SimInput,
  options: RunOptions = {},
): Promise<SimResult> {
  const run = await startProgram(load, input, options);
  options.beforeStart?.();
  run.start();
  return run.result();
}

/** The robot as the physics engine takes it (../physics/world.ts): its outline, height and parts. */
export function physicsRobotOf(input: SimInput): PhysicsRobot {
  return {
    outline: input.robot.outline ?? { minX: -60, maxX: 60, minY: -50, maxY: 50 },
    heightMm: input.robot.heightMm ?? 100,
    ...(input.physics?.body ? { body: input.physics.body } : {}),
    moving: input.physics?.moving ?? [],
  };
}

export async function startProgram(
  load: LoadMicroPython,
  input: SimInput,
  options: RunOptions & {
    readonly team?: TeamLink;
    /**
     * In a team whose robots share one physics world (ADR 0026, 16b; ./team.ts): this robot's view
     * of it, which the team's runner steps once a round. Absent: the run makes its own world.
     */
    readonly sharedPhysics?: RobotPhysics | null;
  } = {},
): Promise<ProgramRun> {
  const team = options.team;
  const walls = input.mat.walls ?? true;
  // In a team the other robots are solid, so a run has physics even with no objects.
  const solids = input.physics?.solids ?? (team ? [] : null);
  const moving = input.physics?.moving ?? [];
  let pushable: RobotPhysics | null = options.sharedPhysics ?? null;
  if (!pushable && solids && (solids.some(movable) || moving.length > 0)) {
    if (!options.loadRapier) throw new Error('The physics engine is not loaded.');
    pushable = new MovableObjects(
      await options.loadRapier(),
      solids,
      { widthMm: input.mat.widthMm, heightMm: input.mat.heightMm, walls },
      physicsRobotOf(input),
      input.start,
    );
  }
  const fixedSolids = (solids ?? [])
    .filter((solid) => !movable(solid))
    .map((solid) => ({ name: solid.name, footprint: solidFootprint(solid) }));
  // The engine reads this list every step; in a team, the other robots follow the fixed objects.
  const fixed: { name: string; footprint: Footprint }[] = [...fixedSolids];
  const physics: SimPhysics | null = solids
    ? {
        fixed,
        pushable,
        moving,
        ...(input.physics?.body ? { bodyRects: input.physics.body.map(boxRect) } : {}),
        heights: (pushable?.solids ?? []).map((solid) =>
          solid.shape === 'ball' ? solid.lengthMm : solid.heightMm,
        ),
      }
    : null;
  /** What the distance and touch sensors can meet now. */
  const objectsNow = () =>
    physics
      ? [...physics.fixed.map((each) => each.footprint), ...(pushable?.footprints() ?? [])]
      : input.mat.objects;
  const drift = input.drift ? drawDrift(input.drift) : null;
  const sim = new Simulation(
    input.robot,
    input.start,
    input.timeLimitMs,
    input.mat.walls === true ? { widthMm: input.mat.widthMm, heightMm: input.mat.heightMm } : null,
    physics,
    drift,
  );
  const output = new RunOutput(() => sim.time);
  const hubLights = new HubLightsRecorder(() => sim.time);
  const sensors = new Map<string, string>();
  const missing = new Map<string, Phrase>();
  /** Notes a sensor the program read that is not there, once for each sentence and port. */
  const noteMissing = (key: Phrase['key'], port: unknown) => {
    const name = shorten(String(port), MAX_NAME);
    const id = `${key} ${name}`;
    if (missing.size < MAX_NAMES || missing.has(id)) missing.set(id, phrase(key, { port: name }));
  };
  /** The robot's sensor of this kind on this port, and where it is on the mat now. */
  const sensorOn = (port: unknown, kind: SimSensor['type']) => {
    const sensor = input.sensors.find((each) => each.port === String(port) && each.type === kind);
    if (!sensor) {
      noteMissing(MISSING_SENSOR[kind], port);
      return null;
    }
    const facing = facingAngle(sensor.facing);
    // A colour sensor reads the mat looking down; distance and touch sensors look sideways.
    if (kind === 'color' ? sensor.facing !== 'down' : facing === null) {
      noteMissing(MISSING_FACING[kind], port);
      return null;
    }
    const pose = sim.currentPose;
    const at = place({ x: sensor.xMm, y: sensor.yMm }, pose.headingDeg, {
      x: pose.xMm,
      y: pose.yMm,
    });
    return { sensor, at, heading: facing === null ? 0 : pose.headingDeg + facing };
  };
  /** The colour sensor's raw reading where it is, or `null` (none there, or no picture). */
  const colorRaw = (port: unknown) => {
    const on = sensorOn(port, 'color');
    if (!on || !input.mat.pixels) return null;
    return rawFromColor(spotColor(input.mat.pixels, on.at));
  };
  let unsupported: string | null = null;
  // When the program connected its recorded controller, on the virtual clock.
  let connectedAt: number | null = null;
  const controllerNow = () =>
    stateAt(input.controller ?? [], connectedAt === null ? 0 : sim.time - connectedAt);
  let programDrive: SimResult['programDrive'] = null;
  const ports = new Set<PortName>();
  // In a team: the reads in this round so far (TEAM_READS_PER_ROUND).
  let roundReads = 0;
  // In a team: what the task waits for, said during its last turn; and whether that turn did
  // anything but read. `null`: take a turn every round (before the first, or after a command).
  let wakes: Wake[] = [];
  let commanded = false;
  let waitingFor: Wake[] | null = null;
  // A run of the marked copy (ADR 0028): its steps, and each sensor's reading when it changed.
  // Its marker lines are only a marker call; no line of a plain program is.
  const stepping = input.files.some((file) => file.code.split('\n').some(isStepMarkerLine));
  const steps: RunStep[] = [];
  let stepsText = 0;
  let stepsCut = false;
  const readings: SensorReading[] = [];
  const lastReadings = new Map<string, SensorReading['value']>();
  const noteReading = (port: unknown, kind: string, value: SensorReading['value']) => {
    if (!stepping) return;
    const key = `${String(port)} ${kind}`;
    if (lastReadings.has(key) && lastReadings.get(key) === value) return;
    lastReadings.set(key, value);
    if (readings.length < MAX_READINGS) {
      readings.push({ timeMs: sim.time, port: asName(port), kind: asName(kind), value });
    }
  };
  /** A value from Python: None comes as undefined or null. */
  const stepValue = (value: unknown): SensorReading['value'] =>
    typeof value === 'number' || typeof value === 'boolean'
      ? value
      : value === null || value === undefined
        ? null
        : asName(value);

  const mp = await load({
    ...(options.wasmUrl ? { url: options.wasmUrl } : {}),
    heapsize: 8 * 1024 * 1024,
    linebuffer: false,
    stdout: output.print,
    // An error of the program's is raised by runPython, with its traceback.
    stderr: () => undefined,
  });

  /** The run's `multitask`s, by the number the simulated pybricks gives each. */
  const taskGroups = new Map<number, { race: boolean; start: number; tasks: TaskSpan[] }>();
  /** Whether the mat can stall this motor; if not, the run stops and says why. */
  const canStall = (at: PortName): boolean => {
    if (!physics) {
      unsupported =
        'run until stalled, with physics off (it needs the walls and objects to stop the robot)';
      return false;
    }
    if (!sim.canStall(at)) {
      unsupported = `run until stalled on port ${at}: nothing on the mat stops this motor: it turns neither a drive wheel nor a moving part set on the Robots page`;
      return false;
    }
    return true;
  };
  /** In a team, a call that waits here would move this robot's clock alone: not allowed. */
  const blocks = (wait: unknown): boolean => {
    if (!team || !asBool(wait)) return false;
    unsupported = 'a program that waits outside run_task, in a team of robots';
    return true;
  };
  /** What a distance or touch sensor reads, or a colour sensor's reflection or ambient light. */
  const sensorValue = (port: unknown, what: unknown): number => {
    const kind =
      what === 'distance' ? 'distance' : what === 'force' || what === 'travel' ? 'force' : 'color';
    if (what === 'reflection') {
      const raw = colorRaw(port);
      return raw ? reflection(raw) : 0;
    }
    if (what === 'ambient') {
      sensorOn(port, 'color');
      return 0;
    }
    const on = sensorOn(port, kind);
    if (!on) return kind === 'distance' ? DISTANCE_MAX_MM : 0;
    if (kind === 'distance')
      return Math.round(rayDistance(on.at, on.heading, input.mat, objectsNow(), walls));
    const pressed = touching(on.at, on.heading, input.mat, objectsNow(), walls);
    // force() in newtons, distance() in mm: estimates of a firm press.
    return pressed ? (what === 'travel' ? 2 : 5) : 0;
  };
  const bridge = {
    now: () => sim.time,
    halted: () => sim.over || unsupported !== null,
    // In a team, time moves only between rounds, for every robot at once (./team.ts).
    tick: () => {
      if (!team) sim.tick();
      else if (++roundReads > TEAM_READS_PER_ROUND && unsupported === null)
        unsupported = 'a loop that never waits, in a team of robots';
    },
    wait: (ms: unknown) => {
      if (!blocks(true)) sim.wait(Number(ms));
    },
    team: () => team !== undefined,
    wake_on: (kind: unknown, arg: unknown) => {
      const what = String(kind);
      wakes.push(
        what === 'time'
          ? { kind: 'time', at: Number(arg) }
          : what === 'drive'
            ? { kind: 'drive' }
            : what === 'motor' || what === 'stall'
              ? { kind: what, port: asPort(arg) }
              : { kind: 'round' },
      );
    },
    radio_broadcast: (channel: unknown, data: unknown) =>
      team?.radio.broadcast(
        Number(channel),
        // A message is 26 bytes at most (./pybricks.ts, MESSAGING), written as hex digits.
        data ? String(data).slice(0, MAX_NAME) : null,
        sim.time,
      ),
    radio_observe: (channel: unknown) => team?.radio.observe(Number(channel), sim.time) ?? '',
    unsupported: (what: unknown) => {
      unsupported = shorten(String(what));
    },
    motor_new: (port: unknown, counterclockwise: unknown) => {
      ports.add(asPort(port));
      sim.addMotor(asPort(port), asBool(counterclockwise));
    },
    motor_angle: (port: unknown) => sim.motorAngle(asPort(port)),
    motor_speed: (port: unknown) => sim.motorSpeed(asPort(port)),
    motor_reset: (port: unknown, angle: unknown) => sim.resetAngle(asPort(port), Number(angle)),
    motor_run: (port: unknown, speed: unknown) => sim.run(asPort(port), Number(speed)),
    motor_run_time: (port: unknown, speed: unknown, ms: unknown, wait: unknown) =>
      blocks(wait) || sim.runTime(asPort(port), Number(speed), Number(ms), asBool(wait)),
    motor_run_angle: (port: unknown, speed: unknown, angle: unknown, wait: unknown) =>
      blocks(wait) || sim.runAngle(asPort(port), Number(speed), Number(angle), asBool(wait)),
    motor_run_target: (port: unknown, speed: unknown, target: unknown, wait: unknown) =>
      blocks(wait) || sim.runTarget(asPort(port), Number(speed), Number(target), asBool(wait)),
    motor_dc: (port: unknown, duty: unknown) => sim.dc(asPort(port), Number(duty)),
    motor_stop: (port: unknown) => sim.stopMotor(asPort(port)),
    motor_done: (port: unknown) => sim.motorDone(asPort(port)),
    motor_run_until_stalled: (port: unknown, speed: unknown) => {
      const at = asPort(port);
      return !blocks(true) && canStall(at) ? sim.runUntilStalled(at, Number(speed)) : 0;
    },
    // The same in parts, for a task that awaits it (ADR 0025; ./pybricks.ts, _tasks).
    motor_start_until_stalled: (port: unknown, speed: unknown) => {
      const at = asPort(port);
      if (canStall(at)) sim.startUntilStalled(at, Number(speed));
    },
    motor_stall_reached: (port: unknown) => sim.stallReached(asPort(port)),
    motor_end_stall: (port: unknown) => sim.endStall(asPort(port)),
    motor_stalled: (port: unknown) => sim.motorStalled(asPort(port)),
    drive_stalled: () => sim.driveStalled(),
    limit_speed: (port: unknown) => sim.limits(asPort(port))[0],
    limit_acceleration: (port: unknown) => sim.limits(asPort(port))[1],
    drive_new: (left: unknown, right: unknown, wheel: unknown, track: unknown) => {
      programDrive = {
        wheelDiameterMm: Number(wheel),
        trackMm: Number(track),
        left: asPort(left),
        right: asPort(right),
      };
      sim.addDrive(asPort(left), asPort(right), Number(wheel), Number(track), input.driveSpeed);
    },
    // `hold`: the move ends with its control on (Stop.HOLD or Stop.NONE); absent: it does.
    drive_straight: (distance: unknown, wait: unknown, hold: unknown) =>
      blocks(wait) ||
      sim.straight(Number(distance), asBool(wait), hold === undefined || asBool(hold)),
    drive_turn: (angle: unknown, wait: unknown, hold: unknown) =>
      blocks(wait) || sim.turn(Number(angle), asBool(wait), hold === undefined || asBool(hold)),
    drive_drive: (speed: unknown, rate: unknown) => sim.driveForever(Number(speed), Number(rate)),
    drive_stop: () => sim.stopDrive(),
    drive_done: () => sim.driveDone(),
    drive_setting: (index: unknown) => {
      const s = sim.settings();
      return (
        [s.straightSpeed, s.straightAcceleration, s.turnRate, s.turnAcceleration][Number(index)] ??
        0
      );
    },
    drive_set: (index: unknown, value: unknown) => {
      const key = (
        ['straightSpeed', 'straightAcceleration', 'turnRate', 'turnAcceleration'] as const
      )[Number(index)];
      if (key) sim.setSettings({ [key]: Number(value) });
    },
    drive_limit: (control: unknown, index: unknown) =>
      sim.driveLimits(String(control) === 'heading' ? 'heading' : 'distance')[Number(index)] ?? 0,
    drive_distance: () => sim.driveDistance(),
    drive_angle: () => sim.driveAngle(),
    drive_reset: (distance: unknown, angle: unknown) =>
      sim.resetDrive(Number(distance ?? 0), Number(angle ?? 0)),
    drive_use_gyro: (on: unknown) => {
      if (programDrive) programDrive = { ...programDrive, gyro: asBool(on) };
      sim.useGyro(asBool(on));
    },
    // To a millionth of a degree, so an exact turn of 90° reads 90.0, not 89.99999999999999.
    gyro_heading: () => Math.round(sim.gyroHeading() * 1e6) / 1e6,
    gyro_reset: (angle: unknown) => sim.resetGyro(Number(angle)),
    gyro_in_use: () => sim.gyroInUse(),
    sensor_new: (port: unknown, kind: unknown) => sensors.set(String(port), String(kind)),
    sensor_color: (port: unknown, colors: unknown) => {
      const raw = colorRaw(port);
      const list = String(colors ?? '') === '' ? DEFAULT_COLORS : String(colors).split(',');
      const color = raw ? matchColor(hsvReflected(raw), list) : 'NONE';
      noteReading(port, 'color', color);
      return color;
    },
    sensor_hsv: (port: unknown, index: unknown) => {
      const raw = colorRaw(port);
      const hsv = raw ? hsvReflected(raw) : { h: 0, s: 0, v: 0 };
      // hsv() reads its three parts at one moment: one reading, as Python prints it.
      noteReading(port, 'hsv', `Color(h=${hsv.h}, s=${hsv.s}, v=${hsv.v})`);
      return [hsv.h, hsv.s, hsv.v][Number(index)] ?? 0;
    },
    sensor_value: (port: unknown, what: unknown) => {
      const value = sensorValue(port, what);
      noteReading(port, what === 'travel' ? 'distance' : String(what), value);
      return value;
    },
    hub_event: (kind: unknown, text: unknown) => output.hubEvent(String(kind), String(text)),
    hub_show: (kind: unknown, a: unknown, b: unknown, c: unknown) => hubLights.show(kind, a, b, c),
    // A part of a `multitask` began ('start', the group, its parts' names, race) or ended
    // ('end', the group, the part's place, 'done' or 'cut').
    task_event: (what: unknown, group: unknown, a: unknown, b: unknown) => {
      const id = Number(group);
      if (what === 'start') {
        if (taskGroups.size >= MAX_TASK_GROUPS) return;
        const names = String(a).split(',', MAX_NAMES).filter(Boolean).map(asName);
        taskGroups.set(id, {
          race: b === true || b === 'True' || b === 1,
          start: sim.time,
          tasks: names.map((name) => ({ name, end: null, cut: false })),
        });
        return;
      }
      const task = taskGroups.get(id)?.tasks[Number(a)];
      if (task && task.end === null) {
        taskGroups.get(id)!.tasks[Number(a)] = { ...task, end: sim.time, cut: b === 'cut' };
      }
    },
    xbox_connect: () => {
      if (!input.controller) unsupported = 'the Xbox controller';
      else connectedAt = sim.time;
    },
    xbox_value: (index: unknown) => controllerNow().values[Number(index)] ?? 0,
    xbox_buttons: () => controllerNow().buttons.join(','),
    // A step of the marked copy (ADR 0028): its number, its part, then each variable that
    // changed and its value. False once the run keeps no more, so the program stops noting.
    step: (n: unknown, part: unknown, ...changed: unknown[]) => {
      if (steps.length >= MAX_STEPS || stepsText > MAX_STEPS_TEXT) {
        stepsCut = true;
        return false;
      }
      const variables: Record<string, SensorReading['value']> = {};
      for (let i = 0; i + 1 < changed.length; i += 2) {
        const name = asName(changed[i]);
        const value = stepValue(changed[i + 1]);
        variables[name] = value;
        stepsText += name.length + String(value).length;
      }
      steps.push({
        n: Number(n),
        timeMs: sim.time,
        part: part === null || part === undefined ? null : asName(part),
        ...(changed.length > 0 ? { variables } : {}),
      });
      return true;
    },
  };
  // In a team, a call that does more than read means the robot takes its turn next round.
  const calls: Record<string, (...args: never[]) => unknown> = { ...bridge };
  if (team) {
    for (const [name, call] of Object.entries(bridge)) {
      if (READ_ONLY_CALLS.has(name)) continue;
      calls[name] = (...args: never[]) => {
        commanded = true;
        return (call as (...a: never[]) => unknown)(...args);
      };
    }
  }
  mp.registerJsModule('_simjs', calls);
  mp.FS.writeFile('/_sim.py', simModule(Object.keys(bridge)));

  mp.FS.mkdir('/pybricks');
  for (const [path, code] of Object.entries(PYBRICKS_FILES)) mp.FS.writeFile(`/${path}`, code);
  const main = input.files.find((file) => file.name === 'main.py') ?? input.files[0];
  for (const file of input.files) {
    if (file !== main) mp.FS.writeFile(`/${file.name}`, file.code);
  }

  let end: SimEnd = { reason: 'finished' };
  let trace: TraceLine[] = [];
  /** When the program ended by itself, ms; `null` while it runs, and when the simulation stopped it. */
  let endedAt: number | null = null;
  const ended = () => {
    if (!sim.over && unsupported === null) endedAt = sim.time;
  };
  const failed = (error: unknown) => {
    const text = error instanceof Error ? error.message : String(error);
    const { message, file, line } = readTraceback(text);
    if (/SystemExit/.test(text)) {
      // "stop the program" just ends it. A list block that could not do what it was told raises
      // SystemExit with a sentence that says why (ADR 0041, D4). The line it names is its helper's,
      // so none is given; the block is found from the lines that called the helper.
      const why = message.replace(/^SystemExit:\s*/, '');
      if (!listMistake(why)) {
        end = { reason: 'finished' };
        return;
      }
      end = { reason: 'error', message: shorten(why), file: null, line: null };
    } else {
      end = { reason: 'error', message: shorten(message), file: file && asName(file), line };
    }
    trace = traceLines(text, input.files);
  };
  let step: (() => boolean) | null = null;
  return {
    sim,
    start: () => {
      try {
        // One `random` for every file of the program, so it goes on from here (./runner.test.ts).
        if (input.randomSeed !== undefined) {
          mp.runPython(`__import__('random').seed(${Math.trunc(input.randomSeed)})`);
        }
        // The marked copy's `_mp_step` builtin, imported without binding a name in main.py.
        if (stepping) mp.runPython(`__import__('${STEPS_MODULE}')`);
        mp.runPython(main?.code ?? '');
      } catch (error) {
        const text = error instanceof Error ? error.message : String(error);
        if (team && /TeamHandover/.test(text)) {
          // pyimport gives the package, as `import pybricks._tasks` binds it. The function is
          // fetched once: each fetch makes a new JavaScript proxy of it, every round.
          const { _tasks: tasks } = mp.pyimport('pybricks') as { _tasks: { step: () => boolean } };
          const stepTask = tasks.step;
          step = () => stepTask();
          return 'handed-over';
        }
        failed(error);
      }
      ended();
      return 'ended';
    },
    step: () => {
      if (!step) return true;
      roundReads = 0;
      wakes = [];
      commanded = false;
      try {
        const done = step() === true;
        if (done) ended();
        return done;
      } catch (error) {
        failed(error);
        ended();
        return true;
      } finally {
        waitingFor = commanded || wakes.length === 0 ? null : wakes;
      }
    },
    ready: () =>
      waitingFor === null ||
      waitingFor.some((wake) => {
        switch (wake.kind) {
          case 'round':
            return true;
          case 'time':
            return sim.time >= wake.at;
          case 'drive':
            return sim.driveDone();
          case 'motor':
            return sim.motorDone(wake.port);
          case 'stall':
            return sim.stallReached(wake.port);
        }
      }),
    refresh: () => {
      if (!team) return;
      fixed.length = fixedSolids.length;
      fixed.push(...team.others());
    },
    stopAll: () => {
      if (programDrive) sim.stopDrive();
      for (const port of ports) sim.stopMotor(port);
    },
    result: () => {
      if (unsupported !== null) end = { reason: 'unsupported', what: unsupported };
      else if (sim.over && end.reason !== 'error') end = { reason: 'time' };
      sim.finish();
      pushable?.free();
      const hub = hubLights.result(endedAt);
      return {
        frames: sim.frames,
        events: output.events,
        ...(output.cut || hubLights.cut ? { outputCut: true } : {}),
        ...(hub ? { hub } : {}),
        ...(taskGroups.size > 0 ? { tasks: [...taskGroups.values()] } : {}),
        end,
        ...(end.reason === 'error' && trace.length > 0 ? { trace } : {}),
        timeMs: sim.time,
        sensorsMissing: [...missing.values()],
        wallContacts: [...sim.wallContacts],
        physics: physics
          ? {
              pushable: pushable ? [...pushable.solids] : [],
              contacts: [...sim.contacts],
              ...(moving.length > 0
                ? { moving: moving.map(({ name, port }) => ({ name, port })) }
                : {}),
            }
          : null,
        programDrive,
        ...(stepping ? { steps, stepsCut, readings } : {}),
        ...(drift ? { drift } : {}),
      };
    },
  };
}
