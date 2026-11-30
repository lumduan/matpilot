/**
 * A path on the mat, made into moves (ADR 0016; more moves added 2026-11-10). It is a list of
 * moves the child puts together on the Mats page's Path tab:
 * - a point clicked on the mat: the robot turns to face it (or, driving backward, to put its back
 *   to it), then drives straight to it;
 * - a move of its own: forward or backward so many millimetres, a turn, a wait, or a new speed.
 *
 * The moves are what the simple blocks "move … mm", "turn", "wait … seconds" and "set movement
 * speed" do (src/lib/blocks/incoming.ts makes them into those blocks), and what
 * `DriveBase.straight`, `turn`, `wait` and the blocks' `set_movement_speed` do in Python
 * (../robots/drive-program.ts, where the Pybricks names are cited).
 *
 * Turns and distances are whole degrees and millimetres, as a child would type them. Each point's
 * moves are worked out from where the robot really is after the moves before it (with their
 * rounding), so rounding does not add up along the path, and a move put in before a point changes
 * how the robot gets to it, not where the point is.
 *
 * Finding the robot's place (ADR 0021): "To a line" drives until a colour sensor that looks down
 * sees the line (or a colour). Where it stops is worked out from the mat's picture, as the
 * simulated sensor would read it (../sim/sensors.ts), so every move after it is planned from
 * there. Its Python is in ../robots/line-program.ts.
 *
 * MAT frame: counter-clockwise positive. Pybricks turns clockwise for a positive angle (cited in
 * ../robots/drive-program.ts), so a step's `degrees` is the MAT frame's turn negated.
 */
import { PORTS, type PortName } from '../blocks/pybricks';
import {
  LINE_NAMES,
  LINE_SEARCH_DEFAULT_MM,
  LINE_TARGETS,
  lineConfig,
  lineSetup,
  seesLineHelper,
  setLineHelper,
  untilColorHelper,
  untilLineHelper,
  type LineTarget,
} from '../robots/line-program';
import type { RobotProfile } from '../robots/profile';
import {
  MOVEMENT_SPEED_FUNCTION,
  driveBaseProgram,
  movementSpeedHelper,
} from '../robots/drive-program';
import { normalHeading } from './pose';

export interface PathPoint {
  readonly xMm: number;
  readonly yMm: number;
}

/** One block's move. */
export type PathStep =
  /** Pybricks' sign: positive is clockwise (right). */
  | { readonly kind: 'turn'; readonly degrees: number }
  /** Negative drives backward. */
  | { readonly kind: 'straight'; readonly mm: number }
  | { readonly kind: 'wait'; readonly seconds: number }
  /** A share of the top speed, as the block "set movement speed" takes it. */
  | { readonly kind: 'speed'; readonly percent: number }
  /** "set the line": what the sensor reads on the line and on the mat beside it, in %. */
  | { readonly kind: 'line'; readonly onLine: number; readonly onMat: number }
  /** "move … until … sees …": drive until the colour sensor on `port` sees the line or a colour. */
  | {
      readonly kind: 'untilLine';
      readonly backward: boolean;
      readonly port: PortName;
      readonly target: LineTarget;
    };

/** One move in the child's list: a point clicked on the mat, or a block's move. */
export type PathItem =
  | {
      readonly kind: 'point';
      readonly xMm: number;
      readonly yMm: number;
      /** Drive there backward: turn the robot's back to the point first. */
      readonly backward?: boolean;
    }
  /** "To a line" (ADR 0021): one block, "move … until … sees …". */
  | {
      readonly kind: 'toLine';
      readonly backward?: boolean;
      readonly port: PortName;
      readonly target: LineTarget;
    }
  | Exclude<PathStep, { readonly kind: 'line' | 'untilLine' }>;

export type PathItemKind = PathItem['kind'];

interface Pose {
  readonly xMm: number;
  readonly yMm: number;
  readonly headingDeg: number;
}

/** Points closer than this to where the robot is are skipped, mm. */
export const MIN_SEGMENT_MM = 5;
/** At most this many moves in the list (a point makes at most two blocks). */
export const MAX_PATH_ITEMS = 60;

/** What a child may type for each move (the blocks take more; these keep a path sensible). */
export const PATH_LIMITS = {
  turnDegrees: { min: 1, max: 360 },
  straightMm: { min: 1, max: 5000 },
  waitSeconds: { min: 0.1, max: 60 },
  speedPercent: { min: 5, max: 100 },
} as const;

/**
 * The move each "add" button puts in. 40 % is the drive base's own straight speed (cited in
 * ../blocks/pybricks.ts).
 */
export const NEW_ITEMS = {
  forward: { kind: 'straight', mm: 100 },
  backward: { kind: 'straight', mm: -100 },
  turn: { kind: 'turn', degrees: 90 },
  wait: { kind: 'wait', seconds: 1 },
  speed: { kind: 'speed', percent: 40 },
  // The port is the robot's first colour sensor that looks down (toLineItem).
  toLine: { kind: 'toLine', port: 'C', target: 'LINE' },
} as const satisfies Record<string, PathItem>;

export type NewItemKind = keyof typeof NEW_ITEMS;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** A whole number of `limit` with the sign of `value`; NaN becomes the smallest. */
const signedWhole = (value: number, limit: { min: number; max: number }) => {
  const size = clamp(Math.round(Math.abs(value)) || limit.min, limit.min, limit.max);
  return value < 0 ? -size : size;
};

/** The move as the list keeps it: whole numbers where the blocks have them, inside the limits. */
export function cleanItem(item: PathItem): PathItem {
  switch (item.kind) {
    case 'point':
      return {
        kind: 'point',
        xMm: Math.round(item.xMm * 10) / 10,
        yMm: Math.round(item.yMm * 10) / 10,
        ...(item.backward ? { backward: true } : {}),
      };
    case 'turn':
      return { kind: 'turn', degrees: signedWhole(item.degrees, PATH_LIMITS.turnDegrees) };
    case 'straight':
      return { kind: 'straight', mm: signedWhole(item.mm, PATH_LIMITS.straightMm) };
    case 'wait': {
      const { min, max } = PATH_LIMITS.waitSeconds;
      const seconds = Number.isFinite(item.seconds) ? item.seconds : 1;
      return { kind: 'wait', seconds: Math.round(clamp(seconds, min, max) * 10) / 10 };
    }
    case 'speed': {
      const { min, max } = PATH_LIMITS.speedPercent;
      const percent = Number.isFinite(item.percent) ? Math.round(item.percent) : 40;
      return { kind: 'speed', percent: clamp(percent, min, max) };
    }
    case 'toLine':
      return {
        kind: 'toLine',
        port: PORTS.includes(item.port) ? item.port : 'C',
        target: LINE_TARGETS.includes(item.target) ? item.target : 'LINE',
        ...(item.backward ? { backward: true } : {}),
      };
  }
}

/** The colour sensors that look down, by port, where they are in the ROBOT frame. */
export function downSensors(robot: RobotProfile): Map<PortName, { xMm: number; yMm: number }> {
  return new Map(
    robot.sensors
      .filter((sensor) => sensor.type === 'color' && sensor.facing === 'down')
      .map((sensor) => [sensor.port, { xMm: sensor.xMm, yMm: sensor.yMm }]),
  );
}

/** "To a line" with the robot's first colour sensor that looks down. */
export function toLineItem(robot: RobotProfile | null): PathItem {
  const port = robot ? [...downSensors(robot).keys()][0] : undefined;
  return { ...NEW_ITEMS.toLine, port: port ?? NEW_ITEMS.toLine.port };
}

/**
 * What the plan needs to know where "To a line" stops: the mat's picture as the colour sensor
 * would read it (the estimate of ../sim/sensors.ts), the line's readings, and the robot's sensors.
 */
export interface PathSensing {
  readonly widthMm: number;
  readonly heightMm: number;
  /** The estimated reflection at a point of the mat, in %. */
  readonly reflectionAt: (x: number, y: number) => number;
  /** What color() would give there (RED, NONE, ...). */
  readonly colorAt: (x: number, y: number) => string;
  /** The line's readings; `color`: what color() gives on the line, when it was picked. */
  readonly line: { readonly onLine: number; readonly onMat: number; readonly color: string | null };
  /** The robot's colour sensors that look down, by port (ROBOT frame). */
  readonly sensors: ReadonlyMap<PortName, { readonly xMm: number; readonly yMm: number }>;
  readonly searchMm?: number;
}

/** Words for what "To a line" looks for. */
export const targetText = (target: LineTarget) =>
  target === 'LINE' ? 'the line' : target.toLowerCase();

/** A straight drive drawn on the mat. */
export interface PathSegment {
  readonly from: PathPoint;
  readonly to: PathPoint;
  readonly backward: boolean;
}

export interface PlannedItem {
  /** The blocks this move becomes (a point: a turn and a drive; a point on the robot: none). */
  readonly steps: readonly PathStep[];
  /** Where the robot is after it. */
  readonly pose: Pose;
  /** What may go wrong with it, in words for the child. */
  readonly problems: readonly string[];
  /** For a move that finds the robot's place again: what it resets, in words. */
  readonly resets: string | null;
}

export interface PathPlan {
  /** Every block, in order ("set the line" first when a move looks for the line). */
  readonly steps: readonly PathStep[];
  /** One for each move in the list. */
  readonly items: readonly PlannedItem[];
  /** The straight drives, for the mat. */
  readonly segments: readonly PathSegment[];
  /** Where the robot ends. */
  readonly end: Pose;
  /** How far it drives in all, forward and backward, mm. */
  readonly lengthMm: number;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * Where "To a line" stops: the sensor moves 1 mm at a time over the picture until the reading
 * passes the halfway point between the line and the mat (or color() gives the colour).
 */
function findLine(
  pose: Pose,
  item: Extract<PathItem, { kind: 'toLine' }>,
  sensing: PathSensing | null,
): { mm: number; problems: string[] } {
  const what = targetText(item.target);
  if (!sensing) {
    return {
      mm: 0,
      problems: ['The mat’s picture is not drawn yet, so the page cannot see the line.'],
    };
  }
  const sensor = sensing.sensors.get(item.port);
  if (!sensor) {
    return {
      mm: 0,
      problems: [
        `The robot has no colour sensor looking down on port ${item.port}. Choose another port, or add the sensor on the Robots page.`,
      ],
    };
  }
  const direction = item.backward ? -1 : 1;
  const a = radians(pose.headingDeg);
  const at = (mm: number) => {
    const x =
      pose.xMm + direction * mm * Math.cos(a) + sensor.xMm * Math.cos(a) - sensor.yMm * Math.sin(a);
    const y =
      pose.yMm + direction * mm * Math.sin(a) + sensor.xMm * Math.sin(a) + sensor.yMm * Math.cos(a);
    return { x, y };
  };
  const { onLine, onMat } = sensing.line;
  const threshold = (onLine + onMat) / 2;
  const sees = (p: { x: number; y: number }) => {
    if (item.target !== 'LINE') return sensing.colorAt(p.x, p.y) === item.target;
    const r = sensing.reflectionAt(p.x, p.y);
    return onLine < onMat ? r < threshold : r > threshold;
  };
  const limit = Math.round(sensing.searchMm ?? LINE_SEARCH_DEFAULT_MM);
  for (let mm = 0; mm <= limit; mm += 1) {
    const p = at(mm);
    if (p.x < 0 || p.y < 0 || p.x > sensing.widthMm || p.y > sensing.heightMm) {
      return {
        mm: Math.max(0, mm - 1),
        problems: [`${item.port} reaches the mat’s edge before it sees ${what}.`],
      };
    }
    if (!sees(p)) continue;
    const problems: string[] = [];
    // What it stopped on, a little further in: the chosen line, or something else dark?
    const inside = at(mm + 6);
    const seen = sensing.colorAt(inside.x, inside.y);
    if (item.target === 'LINE' && sensing.line.color && seen !== sensing.line.color) {
      problems.push(
        `${item.port} stops on something that is not the chosen line (it looks ${seen === 'NONE' ? 'black' : seen.toLowerCase()} there), such as a start area’s border. Drive past it first.`,
      );
    }
    return { mm, problems };
  }
  return {
    mm: limit,
    problems: [
      `${item.port} finds no ${what === 'the line' ? 'line' : what} within ${limit} mm: the robot stops there.`,
    ],
  };
}

export function planPath(
  start: Pose,
  list: readonly PathItem[],
  sensing: PathSensing | null = null,
): PathPlan {
  const steps: PathStep[] = [];
  const items: PlannedItem[] = [];
  const segments: PathSegment[] = [];
  let pose = start;
  let lengthMm = 0;
  const drive = (mm: number): PathStep => {
    const to = {
      xMm: pose.xMm + mm * Math.cos(radians(pose.headingDeg)),
      yMm: pose.yMm + mm * Math.sin(radians(pose.headingDeg)),
      headingDeg: pose.headingDeg,
    };
    segments.push({ from: pose, to, backward: mm < 0 });
    lengthMm += Math.abs(mm);
    pose = to;
    return { kind: 'straight', mm };
  };
  let looksForLine = false;
  for (const item of list.slice(0, MAX_PATH_ITEMS)) {
    const made: PathStep[] = [];
    const problems: string[] = [];
    let resets: string | null = null;
    if (item.kind === 'toLine') {
      const found = findLine(pose, item, sensing);
      problems.push(...found.problems);
      made.push({
        kind: 'untilLine',
        backward: Boolean(item.backward),
        port: item.port,
        target: item.target,
      });
      if (found.mm > 0) drive(item.backward ? -found.mm : found.mm);
      if (item.target === 'LINE') looksForLine = true;
      if (problems.length === 0) {
        resets = `its place along the way it drives: ${item.port} on ${item.target === 'LINE' ? 'the line’s edge' : targetText(item.target)}`;
      }
    } else if (item.kind === 'point') {
      const dx = item.xMm - pose.xMm;
      const dy = item.yMm - pose.yMm;
      if (Math.hypot(dx, dy) >= MIN_SEGMENT_MM) {
        const facing = (Math.atan2(dy, dx) * 180) / Math.PI + (item.backward ? 180 : 0);
        const turn = Math.round(normalHeading(facing - pose.headingDeg));
        if (turn !== 0) {
          made.push({ kind: 'turn', degrees: -turn });
          pose = { ...pose, headingDeg: pose.headingDeg + turn };
        }
        // Straight on along the heading it has, as far as the point is ahead of it (or behind).
        const along =
          dx * Math.cos(radians(pose.headingDeg)) + dy * Math.sin(radians(pose.headingDeg));
        const mm = Math.round(along);
        if (Math.abs(mm) >= MIN_SEGMENT_MM) made.push(drive(mm));
      }
    } else if (item.kind === 'turn') {
      made.push(item);
      pose = { ...pose, headingDeg: pose.headingDeg - item.degrees };
    } else if (item.kind === 'straight') {
      made.push(drive(item.mm));
    } else {
      made.push(item);
    }
    steps.push(...made);
    items.push({ steps: made, pose, problems, resets });
  }
  if (looksForLine) {
    const line = sensing?.line;
    steps.unshift({
      kind: 'line',
      onLine: Math.round((line?.onLine ?? 10) * 10) / 10,
      onMat: Math.round((line?.onMat ?? 90) * 10) / 10,
    });
  }
  return { steps, items, segments, end: pose, lengthMm };
}

/** A step as the blocks say it. */
export function stepText(step: PathStep): string {
  switch (step.kind) {
    case 'straight':
      return `move ${step.mm < 0 ? 'backward' : 'forward'} ${Math.abs(step.mm)} mm`;
    case 'turn':
      return `turn ${step.degrees > 0 ? 'right' : 'left'} ${Math.abs(step.degrees)}°`;
    case 'wait':
      return `wait ${step.seconds} seconds`;
    case 'speed':
      return `set movement speed to ${step.percent} %`;
    case 'line':
      return `set the line: on the line ${step.onLine} %, on the mat ${step.onMat} %`;
    case 'untilLine':
      return `move ${step.backward ? 'backward' : 'forward'} until ${step.port} sees ${targetText(step.target)}`;
  }
}

/** The colour sensor's name in a path's program, as the simple blocks name it. */
const sensorName = (port: PortName) => `colour_sensor_${port.toLowerCase()}`;

/** The path as a program to run on the mat (or the hub), with the robot's drive base. */
export function pathProgram(robot: RobotProfile, steps: readonly PathStep[]): string {
  const speeds = steps.some((step) => step.kind === 'speed');
  const searches = steps.filter(
    (step): step is Extract<PathStep, { kind: 'untilLine' }> => step.kind === 'untilLine',
  );
  const ports = [...new Set(searches.map((step) => step.port))].sort();
  const lines = searches.some((step) => step.target === 'LINE');
  const colors = searches.some((step) => step.target !== 'LINE');
  const sensing = searches.length > 0;
  return driveBaseProgram({
    robot,
    title: 'MatPilot: a path drawn on the mat',
    waits: steps.some((step) => step.kind === 'wait') || sensing,
    hub: sensing,
    parameters: colors ? ['Color'] : [],
    pupdevices: sensing ? ['ColorSensor'] : [],
    config: [
      ...ports.map((port) => `${sensorName(port).toUpperCase()}_PORT = Port.${port}`),
      ...(sensing ? [lineConfig()] : []),
    ],
    setup: [
      ...(sensing ? ['hub = PrimeHub()'] : []),
      ...ports.map(
        (port) => `${sensorName(port)} = ColorSensor(${sensorName(port).toUpperCase()}_PORT)`,
      ),
      ...(sensing ? lineSetup() : []),
    ],
    helpers: [
      ...(speeds ? [movementSpeedHelper('robot')] : []),
      ...(steps.some((step) => step.kind === 'line') ? [setLineHelper()] : []),
      ...(lines ? [seesLineHelper(), untilLineHelper('robot', 'hub')] : []),
      ...(colors ? [untilColorHelper('robot', 'hub')] : []),
    ],
    main: steps.map((step) => {
      switch (step.kind) {
        case 'straight':
          return `robot.straight(${step.mm})`;
        case 'turn':
          return `robot.turn(${step.degrees})`;
        case 'wait':
          return `wait(${Math.round(step.seconds * 1000)})`;
        case 'speed':
          return `${MOVEMENT_SPEED_FUNCTION}(${step.percent})`;
        case 'line':
          return `${LINE_NAMES.setLine}(${step.onLine}, ${step.onMat})`;
        case 'untilLine': {
          const direction = step.backward ? -1 : 1;
          return step.target === 'LINE'
            ? `${LINE_NAMES.untilLine}(${sensorName(step.port)}, ${direction})`
            : `${LINE_NAMES.untilColor}(${sensorName(step.port)}, ${direction}, Color.${step.target})`;
        }
      }
    }),
  });
}
