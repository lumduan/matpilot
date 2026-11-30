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
 * sees the line (or a colour), and "Follow line" follows one edge of it. Where it stops is worked out from the mat's picture, as the
 * simulated sensor would read it (../sim/sensors.ts), so every move after it is planned from
 * there. Its Python is in ../robots/line-program.ts.
 *
 * MAT frame: counter-clockwise positive. Pybricks turns clockwise for a positive angle (cited in
 * ../robots/drive-program.ts), so a step's `degrees` is the MAT frame's turn negated.
 */
import { PORTS, type PortName } from '../blocks/pybricks';
import {
  FOLLOW_SPEED_DEFAULT_MM_S,
  LINE_WIDTH_DEFAULT_MM,
  betweenConfig,
  followBetweenHelper,
  followBetweenUntilHelper,
  spacingAdvice,
  steerBetweenHelper,
  LINE_UP_GAIN_DEFAULT,
  LINE_UP_MAX_STEPS,
  LINE_UP_SPEED_DEFAULT_DEG_S,
  LINE_EDGES,
  LINE_NAMES,
  LINE_SEARCH_DEFAULT_MM,
  LINE_TARGETS,
  edgeNumber,
  followConfig,
  followHelper,
  followUntilHelper,
  lineConfig,
  lineErrorHelper,
  lineSetup,
  lineUpConfig,
  lineUpHelper,
  seesLineHelper,
  setLineHelper,
  untilColorHelper,
  steerHelper,
  untilLineHelper,
  type LineEdge,
  type LineTarget,
} from '../robots/line-program';
import type { RobotProfile } from '../robots/profile';
import {
  WALL_NAMES,
  WALL_SECONDS_DEFAULT,
  squareOnWallHelper,
  wallConfig,
} from '../robots/wall-program';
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
    }
  /** "line up on the line": each wheel to the line's edge under its own side's sensor (14c). */
  | {
      readonly kind: 'lineUp';
      readonly backward: boolean;
      readonly leftPort: PortName;
      readonly rightPort: PortName;
    }
  /** "square up on the wall": push against the wall for a time (ADR 0021, 14a). */
  | { readonly kind: 'wall'; readonly forward: boolean; readonly seconds: number }
  /** "follow the line between … and … for … mm": two sensors, the line between them. */
  | {
      readonly kind: 'followBetween';
      readonly leftPort: PortName;
      readonly rightPort: PortName;
      readonly mm: number;
    }
  /** "follow the line between … and … until both see a crossing line". */
  | {
      readonly kind: 'followBetweenUntil';
      readonly leftPort: PortName;
      readonly rightPort: PortName;
    }
  /** "follow the line … for … mm": follow one edge of the line with the sensor on `port`. */
  | {
      readonly kind: 'follow';
      readonly port: PortName;
      readonly edge: LineEdge;
      readonly mm: number;
    }
  /** "follow the line … until … sees the line": until the sensor on `stopPort` meets a crossing. */
  | {
      readonly kind: 'followUntil';
      readonly port: PortName;
      readonly edge: LineEdge;
      readonly stopPort: PortName;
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
  /** "Follow line" (ADR 0021): follow one edge of the line, for so many mm or to a crossing. */
  | {
      readonly kind: 'follow';
      readonly port: PortName;
      readonly edge: LineEdge;
      readonly until: 'mm' | 'cross';
      readonly mm: number;
      readonly stopPort: PortName;
    }
  /** "Follow line" with two sensors, the line between them (ADR 0021, amendment). */
  | {
      readonly kind: 'followBetween';
      readonly leftPort: PortName;
      readonly rightPort: PortName;
      readonly until: 'mm' | 'cross';
      readonly mm: number;
    }
  /** "Line up" (ADR 0021): square up on the line with two colour sensors, one on each side. */
  | {
      readonly kind: 'lineUp';
      readonly backward?: boolean;
      readonly leftPort: PortName;
      readonly rightPort: PortName;
    }
  /** "Wall" (ADR 0021): drive close to the wall the robot's back (or front) meets, then push. */
  | { readonly kind: 'wall'; readonly forward?: boolean; readonly seconds: number }
  | Exclude<
      PathStep,
      {
        readonly kind:
          | 'line'
          | 'untilLine'
          | 'follow'
          | 'followUntil'
          | 'wall'
          | 'lineUp'
          | 'followBetween'
          | 'followBetweenUntil';
      }
    >;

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
  followMm: { min: 10, max: 3000 },
  wallSeconds: { min: 0.2, max: 5 },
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
  // The ports are the robot's colour sensors that look down (followItem).
  follow: { kind: 'follow', port: 'C', edge: 'LEFT', until: 'mm', mm: 300, stopPort: 'D' },
  wall: { kind: 'wall', seconds: WALL_SECONDS_DEFAULT },
  // The ports are the robot's two colour sensors that look down (lineUpItem).
  lineUp: { kind: 'lineUp', leftPort: 'C', rightPort: 'D' },
  followBetween: { kind: 'followBetween', leftPort: 'C', rightPort: 'D', until: 'mm', mm: 300 },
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
    case 'followBetween':
      return {
        kind: 'followBetween',
        leftPort: PORTS.includes(item.leftPort) ? item.leftPort : 'C',
        rightPort: PORTS.includes(item.rightPort) ? item.rightPort : 'D',
        until: item.until === 'cross' ? 'cross' : 'mm',
        mm: signedWhole(Math.abs(item.mm), PATH_LIMITS.followMm),
      };
    case 'lineUp':
      return {
        kind: 'lineUp',
        leftPort: PORTS.includes(item.leftPort) ? item.leftPort : 'C',
        rightPort: PORTS.includes(item.rightPort) ? item.rightPort : 'D',
        ...(item.backward ? { backward: true } : {}),
      };
    case 'wall': {
      const { min, max } = PATH_LIMITS.wallSeconds;
      const seconds = Number.isFinite(item.seconds) ? item.seconds : WALL_SECONDS_DEFAULT;
      return {
        kind: 'wall',
        seconds: Math.round(clamp(seconds, min, max) * 10) / 10,
        ...(item.forward ? { forward: true } : {}),
      };
    }
    case 'follow':
      return {
        kind: 'follow',
        port: PORTS.includes(item.port) ? item.port : 'C',
        edge: LINE_EDGES.includes(item.edge) ? item.edge : 'LEFT',
        until: item.until === 'cross' ? 'cross' : 'mm',
        mm: signedWhole(Math.abs(item.mm), PATH_LIMITS.followMm),
        stopPort: PORTS.includes(item.stopPort) ? item.stopPort : 'D',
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

/**
 * "Follow line": with two colour sensors looking down, the line between them (straighter, the
 * amendment's experiment), the leftmost on the left; with one, on the line's edge.
 */
export function followItem(robot: RobotProfile | null): PathItem {
  const sensors = robot
    ? [...downSensors(robot)].sort(([, a], [, b]) => b.yMm - a.yMm).map(([port]) => port)
    : [];
  if (sensors.length >= 2) {
    return { ...NEW_ITEMS.followBetween, leftPort: sensors[0]!, rightPort: sensors.at(-1)! };
  }
  return followEdgeItem(robot);
}

/** "Follow line" on the line's edge, with the robot's first colour sensor that looks down. */
export function followEdgeItem(robot: RobotProfile | null): PathItem {
  const ports = robot ? [...downSensors(robot).keys()] : [];
  const port = ports[0] ?? NEW_ITEMS.follow.port;
  const stopPort = ports.find((each) => each !== port) ?? NEW_ITEMS.follow.stopPort;
  return { ...NEW_ITEMS.follow, port, stopPort, until: ports.length > 1 ? 'cross' : 'mm' };
}

/** "Line up" with the robot's two colour sensors that look down: the leftmost on the left. */
export function lineUpItem(robot: RobotProfile | null): PathItem {
  const sensors = robot
    ? [...downSensors(robot)].sort(([, a], [, b]) => b.yMm - a.yMm).map(([port]) => port)
    : [];
  return {
    ...NEW_ITEMS.lineUp,
    leftPort: sensors[0] ?? NEW_ITEMS.lineUp.leftPort,
    rightPort: sensors.at(-1) ?? NEW_ITEMS.lineUp.rightPort,
  };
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
  /**
   * The line's readings; `color`: what color() gives on the line, when it was picked; `widthMm`:
   * its width measured on the picture, when it was picked.
   */
  readonly line: {
    readonly onLine: number;
    readonly onMat: number;
    readonly color: string | null;
    readonly widthMm?: number | null;
  };
  /** The robot's colour sensors that look down, by port (ROBOT frame). */
  readonly sensors: ReadonlyMap<PortName, { readonly xMm: number; readonly yMm: number }>;
  readonly searchMm?: number;
  /** The robot's wheels, for "Line up", which turns them one by one (mm). */
  readonly wheels?: { readonly diameterMm: number; readonly trackMm: number };
}

/** Words for what "To a line" looks for. */
export const targetText = (target: LineTarget) =>
  target === 'LINE' ? 'the line' : target.toLowerCase();

/**
 * The room the robot drives in, for the walls (ADR 0021, 14a): the mat's size, whether walls are
 * round it, and the robot's outline in the ROBOT frame (../robots/shape.ts, footprint).
 */
export interface PathRoom {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly walls: boolean;
  readonly outline: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
  };
  /** How fast the wheels go when pushing, mm/s (the push's share of the top speed). */
  readonly pushMmS: number;
}

type Wall = 'bottom' | 'top' | 'left' | 'right';
const WALL_NORMALS: readonly { readonly wall: Wall; readonly nx: number; readonly ny: number }[] = [
  { wall: 'bottom', nx: 0, ny: -1 },
  { wall: 'top', nx: 0, ny: 1 },
  { wall: 'left', nx: -1, ny: 0 },
  { wall: 'right', nx: 1, ny: 0 },
];
/** "Wall" drives to this far from the wall, then pushes, mm. */
export const WALL_APPROACH_MM = 40;
/** Meeting the wall more than this far off square, the robot may slide along it, degrees. */
export const WALL_SLIDE_DEG = 30;

function outlineCorners(pose: Pose, room: PathRoom) {
  const o = room.outline;
  const a = radians(pose.headingDeg);
  return [
    [o.minX, o.minY],
    [o.minX, o.maxY],
    [o.maxX, o.minY],
    [o.maxX, o.maxY],
  ].map(([x, y]) => ({
    x: pose.xMm + x! * Math.cos(a) - y! * Math.sin(a),
    y: pose.yMm + x! * Math.sin(a) + y! * Math.cos(a),
  }));
}

const depthIn = (c: { x: number; y: number }, wall: Wall, room: PathRoom) =>
  wall === 'left'
    ? -c.x
    : wall === 'right'
      ? c.x - room.widthMm
      : wall === 'bottom'
        ? -c.y
        : c.y - room.heightMm;

/** The wall the robot's outline is through at `pose` (more than 1 mm), if any. */
function wallHit(pose: Pose, room: PathRoom | null): Wall | null {
  if (!room?.walls) return null;
  const corners = outlineCorners(pose, room);
  return (
    WALL_NORMALS.find(({ wall }) => corners.some((c) => depthIn(c, wall, room) > 1))?.wall ?? null
  );
}

/** Which wall the robot's outline meets first going straight (1 forward, -1 back), and after how far. */
function wallAhead(pose: Pose, direction: 1 | -1, room: PathRoom) {
  const a = radians(pose.headingDeg);
  const dx = direction * Math.cos(a);
  const dy = direction * Math.sin(a);
  let best: { wall: Wall; nx: number; ny: number; mm: number; offDeg: number } | null = null;
  for (const each of WALL_NORMALS) {
    const toward = dx * each.nx + dy * each.ny;
    if (toward <= 1e-6) continue;
    const mm = Math.min(
      ...outlineCorners(pose, room).map((c) => -depthIn(c, each.wall, room) / toward),
    );
    if (!best || mm < best.mm) {
      best = { ...each, mm, offDeg: (Math.acos(Math.min(1, toward)) * 180) / Math.PI };
    }
  }
  return best;
}

/** Which way the robot faces, in words for the mat as it is shown. */
function facingWords(headingDeg: number): string {
  const h = normalHeading(headingDeg);
  const near = (target: number) => Math.abs(normalHeading(h - target)) < 1;
  if (near(90)) return 'facing up';
  if (near(-90)) return 'facing down';
  if (near(0)) return 'facing right';
  if (near(180)) return 'facing left';
  return `facing ${Math.round(h)}°`;
}

/** Words for the edge a sensor follows. */
export const edgeText = (edge: LineEdge) => (edge === 'LEFT' ? 'left' : 'right');

/** The follower's steps, s: the Python's wait(10) (../robots/line-program.ts). */
const FOLLOW_STEP_S = 0.01;
/** The sensor reads only the mat for this far: it has lost the line, mm. */
const LOST_MM = 120;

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
  /** Advice that does not stop it working, such as the sensors' spacing. */
  readonly notes: readonly string[];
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
export function findLine(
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

/** Where the robot is along a follow, and the sensor's place on the mat. */
function sensorAt(pose: Pose, sensor: { xMm: number; yMm: number }) {
  const a = radians(pose.headingDeg);
  return {
    x: pose.xMm + sensor.xMm * Math.cos(a) - sensor.yMm * Math.sin(a),
    y: pose.yMm + sensor.xMm * Math.sin(a) + sensor.yMm * Math.cos(a),
  };
}

/**
 * "Follow line": the same steering rule as the Python (steer_on_line in
 * ../robots/line-program.ts), every 10 ms over the mat's picture, at the follower's speed. It
 * ends after so many mm, or when the other sensor meets a line it was not already on; it stops
 * early when the sensor reads only the mat (the line is lost) or leaves the mat.
 */
export function followLine(
  start: Pose,
  item: Extract<PathItem, { kind: 'follow' }>,
  sensing: PathSensing | null,
): { poses: Pose[]; problems: string[] } {
  if (!sensing) {
    return {
      poses: [],
      problems: ['The mat’s picture is not drawn yet, so the page cannot see the line.'],
    };
  }
  const sensor = sensing.sensors.get(item.port);
  const stop = item.until === 'cross' ? sensing.sensors.get(item.stopPort) : undefined;
  const missing = [item.port, ...(item.until === 'cross' ? [item.stopPort] : [])].filter(
    (port) => !sensing.sensors.has(port),
  );
  if (!sensor || (item.until === 'cross' && !stop)) {
    return {
      poses: [],
      problems: [
        `The robot has no colour sensor looking down on port ${missing[0]}. Choose another port, or add the sensor on the Robots page.`,
      ],
    };
  }
  if (item.until === 'cross' && item.stopPort === item.port) {
    return {
      poses: [],
      problems: [
        'This move needs two colour sensors: choose another port for the one that looks for the crossing line.',
      ],
    };
  }
  const { onLine, onMat } = sensing.line;
  const threshold = (onLine + onMat) / 2;
  const dark = onLine < onMat;
  const sees = (p: { x: number; y: number }) => {
    const r = sensing.reflectionAt(p.x, p.y);
    return dark ? r < threshold : r > threshold;
  };
  const speed = FOLLOW_SPEED_DEFAULT_MM_S;
  const gain = speed / 100;
  const edge = edgeNumber(item.edge);
  const limit = item.until === 'mm' ? item.mm : (sensing.searchMm ?? LINE_SEARCH_DEFAULT_MM);
  const poses: Pose[] = [start];
  const problems: string[] = [];
  let pose = start;
  let gone = 0;
  let lost = 0;
  let away = stop ? !sees(sensorAt(pose, stop)) : true;
  let crossed = false;
  const offMat = (p: { x: number; y: number }) =>
    p.x < 0 || p.y < 0 || p.x > sensing.widthMm || p.y > sensing.heightMm;
  while (gone < limit) {
    if (stop) {
      const seen = sees(sensorAt(pose, stop));
      if (away && seen) {
        crossed = true;
        break;
      }
      if (!seen) away = true;
    }
    const at = sensorAt(pose, sensor);
    if (offMat(at)) {
      problems.push(`${item.port} reaches the mat’s edge while following the line.`);
      break;
    }
    const r = sensing.reflectionAt(at.x, at.y);
    const error = (r - threshold) * (dark ? 1 : -1);
    // Pybricks turns clockwise for a positive turn rate; the MAT frame counts the other way.
    const turn = -edge * gain * error * FOLLOW_STEP_S;
    const step = speed * FOLLOW_STEP_S;
    const h = radians(pose.headingDeg + turn / 2);
    pose = {
      xMm: pose.xMm + step * Math.cos(h),
      yMm: pose.yMm + step * Math.sin(h),
      headingDeg: pose.headingDeg + turn,
    };
    gone += step;
    poses.push(pose);
    lost = Math.abs(r - onMat) < 3 ? lost + step : 0;
    if (lost > LOST_MM) {
      problems.push(
        `The robot loses the line ${Math.round(gone - lost)} mm on: ${item.port} reads only the mat. Start with ${item.port} on the line’s ${edgeText(item.edge)} edge.`,
      );
      break;
    }
  }
  if (problems.length === 0 && stop && !crossed) {
    problems.push(
      `${item.stopPort} sees no crossing line within ${Math.round(limit)} mm: the robot stops there.`,
    );
  }
  // A follower that turns round instead of following (it started on the wrong side of the edge).
  const straight = Math.hypot(pose.xMm - start.xMm, pose.yMm - start.yMm);
  if (problems.length === 0 && gone > 100 && straight < 0.8 * gone) {
    problems.push(
      `It turns round instead of following: put ${item.port} on the line’s ${edgeText(item.edge)} edge before this move, or follow the other edge.`,
    );
  }
  return { poses, problems };
}

/**
 * The push of "Wall" from where the robot is: up to the push speed for the time, less a quarter
 * second to get going. If it reaches the wall it ends flat against it: turned about the corner
 * that touches first (as the run on the page does, ../sim/engine.ts), its back (or front) on the
 * wall. Otherwise it ends `short` of it.
 */
export function pushToWall(
  pose: Pose,
  forward: boolean,
  seconds: number,
  room: PathRoom,
): { pose: Pose; wall: Wall } | { pose: Pose; short: number } | null {
  const direction = forward ? 1 : -1;
  const ahead = room.walls ? wallAhead(pose, direction, room) : null;
  if (!ahead) return null;
  const reach = room.pushMmS * Math.max(0, seconds - 0.25);
  const a = radians(pose.headingDeg);
  if (reach < ahead.mm + 5) {
    return {
      pose: {
        ...pose,
        xMm: pose.xMm + direction * reach * Math.cos(a),
        yMm: pose.yMm + direction * reach * Math.sin(a),
      },
      short: ahead.mm,
    };
  }
  const out = forward ? { x: ahead.nx, y: ahead.ny } : { x: -ahead.nx, y: -ahead.ny };
  const headingDeg = (Math.atan2(out.y, out.x) * 180) / Math.PI;
  const gap = forward ? room.outline.maxX : -room.outline.minX;
  const touch: Pose = {
    ...pose,
    xMm: pose.xMm + direction * ahead.mm * Math.cos(a),
    yMm: pose.yMm + direction * ahead.mm * Math.sin(a),
  };
  const corner = outlineCorners(touch, room).reduce((best, c) =>
    depthIn(c, ahead.wall, room) > depthIn(best, ahead.wall, room) ? c : best,
  );
  const turn = normalHeading(headingDeg - touch.headingDeg);
  const cos = Math.cos(radians(turn));
  const sin = Math.sin(radians(turn));
  const rx = touch.xMm - corner.x;
  const ry = touch.yMm - corner.y;
  const turned = { x: corner.x + rx * cos - ry * sin, y: corner.y + rx * sin + ry * cos };
  const flat =
    ahead.wall === 'bottom'
      ? { xMm: turned.x, yMm: gap }
      : ahead.wall === 'top'
        ? { xMm: turned.x, yMm: room.heightMm - gap }
        : ahead.wall === 'left'
          ? { xMm: gap, yMm: turned.y }
          : { xMm: room.widthMm - gap, yMm: turned.y };
  return { pose: { ...flat, headingDeg: touch.headingDeg + turn }, wall: ahead.wall };
}

/** The line-up's steps, s (the Python's wait(5)), and its "on the edge" band, % (line-program.ts). */
const LINE_UP_STEP_S = 0.005;
const LINE_UP_BAND = 10;
const LINE_UP_SETTLE_STEPS = 10;

/**
 * "Line up": the same rule as the Python (line_up in ../robots/line-program.ts), every 5 ms over
 * the mat's picture: each wheel heads for the line's edge under the sensor on its own side, at
 * up to LINE_UP_SPEED, until both read the edge for 50 ms.
 */
export function lineUp(
  start: Pose,
  item: Extract<PathItem, { kind: 'lineUp' }>,
  sensing: PathSensing | null,
): { poses: Pose[]; problems: string[] } {
  if (!sensing) {
    return {
      poses: [],
      problems: ['The mat’s picture is not drawn yet, so the page cannot see the line.'],
    };
  }
  const left = sensing.sensors.get(item.leftPort);
  const right = sensing.sensors.get(item.rightPort);
  if (sensing.sensors.size < 2) {
    return {
      poses: [],
      problems: [
        'Line up needs two colour sensors looking down, one on each side of the robot: add them on the Robots page.',
      ],
    };
  }
  if (!left || !right) {
    const missing = !left ? item.leftPort : item.rightPort;
    return {
      poses: [],
      problems: [
        `The robot has no colour sensor looking down on port ${missing}. Choose another port.`,
      ],
    };
  }
  if (item.leftPort === item.rightPort) {
    return {
      poses: [],
      problems: [
        'Line up needs two colour sensors, one on each side: choose another port for one of them.',
      ],
    };
  }
  if (left.yMm <= right.yMm) {
    return {
      poses: [],
      problems: [`${item.leftPort} is not on the robot’s left of ${item.rightPort}: swap them.`],
    };
  }
  const { onLine, onMat } = sensing.line;
  const threshold = (onLine + onMat) / 2;
  const dark = onLine < onMat;
  const error = (p: { x: number; y: number }) =>
    (sensing.reflectionAt(p.x, p.y) - threshold) * (dark ? 1 : -1);
  const wheel = sensing.wheels ?? { diameterMm: 56, trackMm: 112 };
  const perDeg = (Math.PI * wheel.diameterMm) / 360;
  const direction = item.backward ? -1 : 1;
  const top = LINE_UP_SPEED_DEFAULT_DEG_S;
  const speedOf = (e: number) =>
    direction * Math.max(-top, Math.min(top, LINE_UP_GAIN_DEFAULT * e)) * perDeg;
  const limit = sensing.searchMm ?? LINE_SEARCH_DEFAULT_MM;
  const poses: Pose[] = [start];
  let pose = start;
  let settled = 0;
  let travelled = 0;
  let steps = 0;
  while (settled < LINE_UP_SETTLE_STEPS) {
    const l = sensorAt(pose, left);
    const r = sensorAt(pose, right);
    for (const p of [l, r]) {
      if (p.x < 0 || p.y < 0 || p.x > sensing.widthMm || p.y > sensing.heightMm) {
        return { poses, problems: ['A sensor reaches the mat’s edge before both see the line.'] };
      }
    }
    const el = error(l);
    const er = error(r);
    const vl = speedOf(el);
    const vr = speedOf(er);
    settled = Math.abs(el) < LINE_UP_BAND && Math.abs(er) < LINE_UP_BAND ? settled + 1 : 0;
    const forward = ((vl + vr) / 2) * LINE_UP_STEP_S;
    const turn = (((vr - vl) / wheel.trackMm) * LINE_UP_STEP_S * 180) / Math.PI;
    const h = radians(pose.headingDeg + turn / 2);
    pose = {
      xMm: pose.xMm + forward * Math.cos(h),
      yMm: pose.yMm + forward * Math.sin(h),
      headingDeg: pose.headingDeg + turn,
    };
    travelled += forward;
    steps += 1;
    if (steps % 4 === 0) poses.push(pose);
    if (Math.abs(travelled) > limit) {
      return {
        poses,
        problems: [
          `Both sensors do not reach the line within ${Math.round(limit)} mm: the robot stops there.`,
        ],
      };
    }
    if (steps > LINE_UP_MAX_STEPS) {
      return {
        poses,
        problems: [
          'The robot does not settle on the line’s edge within 6 s: the sensors rock across it. Meet the line less slanted, or lower LINE_UP_GAIN.',
        ],
      };
    }
  }
  poses.push(pose);
  return { poses, problems: [] };
}

/**
 * "Follow line" with two sensors: the same rule as the Python (steer_between in
 * ../robots/line-program.ts), every 10 ms over the mat's picture: steer so both read alike. It
 * ends after so many mm, or when both see a line together that they were not already on.
 */
export function followBetween(
  start: Pose,
  item: Extract<PathItem, { kind: 'followBetween' }>,
  sensing: PathSensing | null,
): { poses: Pose[]; problems: string[] } {
  if (!sensing) {
    return {
      poses: [],
      problems: ['The mat’s picture is not drawn yet, so the page cannot see the line.'],
    };
  }
  const left = sensing.sensors.get(item.leftPort);
  const right = sensing.sensors.get(item.rightPort);
  if (sensing.sensors.size < 2) {
    return {
      poses: [],
      problems: [
        'Following between two sensors needs two colour sensors looking down: add them on the Robots page.',
      ],
    };
  }
  if (!left || !right) {
    const missing = !left ? item.leftPort : item.rightPort;
    return {
      poses: [],
      problems: [
        `The robot has no colour sensor looking down on port ${missing}. Choose another port.`,
      ],
    };
  }
  if (item.leftPort === item.rightPort) {
    return {
      poses: [],
      problems: [
        'This move needs two colour sensors, one on each side of the line: choose another port for one of them.',
      ],
    };
  }
  if (left.yMm <= right.yMm) {
    return {
      poses: [],
      problems: [`${item.leftPort} is not on the robot’s left of ${item.rightPort}: swap them.`],
    };
  }
  const { onLine, onMat } = sensing.line;
  const threshold = (onLine + onMat) / 2;
  const dark = onLine < onMat;
  const error = (p: { x: number; y: number }) =>
    (sensing.reflectionAt(p.x, p.y) - threshold) * (dark ? 1 : -1);
  const sees = (p: { x: number; y: number }) => error(p) < 0;
  const speed = FOLLOW_SPEED_DEFAULT_MM_S;
  const gain = speed / 200;
  const limit = item.until === 'mm' ? item.mm : (sensing.searchMm ?? LINE_SEARCH_DEFAULT_MM);
  const poses: Pose[] = [start];
  const problems: string[] = [];
  let pose = start;
  let gone = 0;
  let lost = 0;
  let away = !(sees(sensorAt(pose, left)) && sees(sensorAt(pose, right)));
  let crossed = false;
  while (gone < limit) {
    const l = sensorAt(pose, left);
    const r = sensorAt(pose, right);
    if (item.until === 'cross') {
      const both = sees(l) && sees(r);
      if (away && both) {
        crossed = true;
        break;
      }
      if (!both) away = true;
    }
    if ([l, r].some((p) => p.x < 0 || p.y < 0 || p.x > sensing.widthMm || p.y > sensing.heightMm)) {
      problems.push('A sensor reaches the mat’s edge while following the line.');
      break;
    }
    const el = error(l);
    const er = error(r);
    // Pybricks turns clockwise for a positive turn rate; the MAT frame counts the other way.
    const turn = -gain * (el - er) * FOLLOW_STEP_S;
    const step = speed * FOLLOW_STEP_S;
    const h = radians(pose.headingDeg + turn / 2);
    pose = {
      xMm: pose.xMm + step * Math.cos(h),
      yMm: pose.yMm + step * Math.sin(h),
      headingDeg: pose.headingDeg + turn,
    };
    gone += step;
    poses.push(pose);
    // Lost: no line under or between the two sensors (both reading the mat is normal when the
    // sensors are wider apart than the line).
    const between = Array.from({ length: 9 }, (_, k) => ({
      x: l.x + ((r.x - l.x) * k) / 8,
      y: l.y + ((r.y - l.y) * k) / 8,
    }));
    lost = between.some(sees) ? 0 : lost + step;
    if (lost > LOST_MM) {
      problems.push(
        `The robot loses the line ${Math.round(gone - lost)} mm on: both sensors read only the mat. Start with the line between them.`,
      );
      break;
    }
  }
  if (problems.length === 0 && item.until === 'cross' && !crossed) {
    problems.push(
      `The sensors see no crossing line together within ${Math.round(limit)} mm: the robot stops there.`,
    );
  }
  const straight = Math.hypot(pose.xMm - start.xMm, pose.yMm - start.yMm);
  if (problems.length === 0 && gone > 100 && straight < 0.8 * gone) {
    problems.push(
      'It turns round instead of following: start with the line between the two sensors.',
    );
  }
  return { poses, problems };
}

/**
 * Where the robot's outline first goes through a wall while these steps run from `from` (turns
 * every 5°, drives every 20 mm), and whether a turn or a drive did it (mockup finding 2: a turn
 * beside a wall sweeps the robot into it).
 */
function sweepHits(
  from: Pose,
  steps: readonly PathStep[],
  room: PathRoom | null,
): { wall: Wall; by: 'turn' | 'drive' } | null {
  if (!room?.walls) return null;
  let pose = from;
  for (const step of steps) {
    if (step.kind === 'turn') {
      const n = Math.max(1, Math.ceil(Math.abs(step.degrees) / 5));
      for (let i = 1; i <= n; i += 1) {
        const at = { ...pose, headingDeg: pose.headingDeg - (step.degrees * i) / n };
        const wall = wallHit(at, room);
        if (wall) return { wall, by: 'turn' };
      }
      pose = { ...pose, headingDeg: pose.headingDeg - step.degrees };
    } else if (step.kind === 'straight') {
      const n = Math.max(1, Math.ceil(Math.abs(step.mm) / 20));
      const a = radians(pose.headingDeg);
      for (let i = 1; i <= n; i += 1) {
        const mm = (step.mm * i) / n;
        const at = { ...pose, xMm: pose.xMm + mm * Math.cos(a), yMm: pose.yMm + mm * Math.sin(a) };
        const wall = wallHit(at, room);
        if (wall) return { wall, by: 'drive' };
      }
      pose = {
        ...pose,
        xMm: pose.xMm + step.mm * Math.cos(a),
        yMm: pose.yMm + step.mm * Math.sin(a),
      };
    }
  }
  return null;
}

export function planPath(
  start: Pose,
  list: readonly PathItem[],
  sensing: PathSensing | null = null,
  room: PathRoom | null = null,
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
    const notes: string[] = [];
    let resets: string | null = null;
    const before = pose;
    if (item.kind === 'wall') {
      const direction = item.forward ? 1 : -1;
      const ahead = room?.walls ? wallAhead(pose, direction, room) : null;
      if (!room?.walls || !ahead) {
        problems.push('This mat has no walls round it (Mat tab › Walls round the mat).');
        made.push({ kind: 'wall', forward: Boolean(item.forward), seconds: item.seconds });
      } else {
        const approach = Math.round(ahead.mm - WALL_APPROACH_MM);
        if (approach >= MIN_SEGMENT_MM) made.push(drive(direction * approach));
        made.push({ kind: 'wall', forward: Boolean(item.forward), seconds: item.seconds });
        const pushed = pushToWall(pose, Boolean(item.forward), item.seconds, room);
        if (!pushed || 'short' in pushed) {
          const left = pushed && 'short' in pushed ? pushed.short : ahead.mm;
          problems.push(
            `A ${item.seconds} s push does not reach the wall, ${Math.round(left)} mm away: push for longer.`,
          );
        } else {
          const end = pushed.pose;
          segments.push({ from: pose, to: end, backward: !item.forward });
          lengthMm += Math.hypot(end.xMm - pose.xMm, end.yMm - pose.yMm);
          pose = end;
          if (ahead.offDeg > WALL_SLIDE_DEG) {
            problems.push(
              `It meets the ${ahead.wall} wall ${Math.round(ahead.offDeg)}° off square. It may slide along it: turn to face the wall first.`,
            );
          } else {
            resets = `${facingWords(pose.headingDeg)}, its ${item.forward ? 'front' : 'back'} flat against the ${ahead.wall} wall`;
          }
        }
      }
    } else if (item.kind === 'toLine') {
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
    } else if (item.kind === 'followBetween') {
      looksForLine = true;
      const followed = followBetween(pose, item, sensing);
      problems.push(...followed.problems);
      made.push(
        item.until === 'cross'
          ? { kind: 'followBetweenUntil', leftPort: item.leftPort, rightPort: item.rightPort }
          : {
              kind: 'followBetween',
              leftPort: item.leftPort,
              rightPort: item.rightPort,
              mm: item.mm,
            },
      );
      let from = followed.poses[0];
      for (const [index, each] of followed.poses.entries()) {
        if (!from || (index % 7 !== 0 && index !== followed.poses.length - 1)) continue;
        if (each !== from) {
          segments.push({ from, to: each, backward: false });
          lengthMm += Math.hypot(each.xMm - from.xMm, each.yMm - from.yMm);
        }
        from = each;
      }
      pose = followed.poses.at(-1) ?? pose;
      // The sensors' spacing against the line's width (the amendment's experiment).
      const l = sensing?.sensors.get(item.leftPort);
      const r = sensing?.sensors.get(item.rightPort);
      if (l && r) {
        const advice = spacingAdvice(
          Math.hypot(l.xMm - r.xMm, l.yMm - r.yMm),
          sensing?.line.widthMm ?? LINE_WIDTH_DEFAULT_MM,
        );
        if (advice) notes.push(advice);
      }
      if (problems.length === 0) resets = 'on the line’s middle, facing along it';
    } else if (item.kind === 'lineUp') {
      looksForLine = true;
      const lined = lineUp(pose, item, sensing);
      problems.push(...lined.problems);
      made.push({
        kind: 'lineUp',
        backward: Boolean(item.backward),
        leftPort: item.leftPort,
        rightPort: item.rightPort,
      });
      let from = lined.poses[0];
      for (const [index, each] of lined.poses.entries()) {
        if (!from || (index % 5 !== 0 && index !== lined.poses.length - 1)) continue;
        if (each !== from) {
          segments.push({ from, to: each, backward: Boolean(item.backward) });
          lengthMm += Math.hypot(each.xMm - from.xMm, each.yMm - from.yMm);
        }
        from = each;
      }
      pose = lined.poses.at(-1) ?? pose;
      if (problems.length === 0) {
        resets = `square to the line, both sensors on its edge, ${facingWords(pose.headingDeg)}`;
      }
    } else if (item.kind === 'follow') {
      looksForLine = true;
      const followed = followLine(pose, item, sensing);
      problems.push(...followed.problems);
      made.push(
        item.until === 'cross'
          ? { kind: 'followUntil', port: item.port, edge: item.edge, stopPort: item.stopPort }
          : { kind: 'follow', port: item.port, edge: item.edge, mm: item.mm },
      );
      // The curve, drawn as short drives.
      let from = followed.poses[0];
      for (const [index, each] of followed.poses.entries()) {
        if (!from || (index % 7 !== 0 && index !== followed.poses.length - 1)) continue;
        if (each !== from) {
          segments.push({ from, to: each, backward: false });
          lengthMm += Math.hypot(each.xMm - from.xMm, each.yMm - from.yMm);
        }
        from = each;
      }
      pose = followed.poses.at(-1) ?? pose;
      if (problems.length === 0) {
        resets = `on the line’s ${edgeText(item.edge)} edge, facing along it`;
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
    if (item.kind !== 'wall') {
      const hit =
        sweepHits(before, made, room) ??
        (wallHit(pose, room) ? { wall: wallHit(pose, room)!, by: 'drive' as const } : null);
      if (hit) {
        problems.push(
          hit.by === 'turn'
            ? `The robot turns into the ${hit.wall} wall here: drive away from it before turning.`
            : `The robot drives into the ${hit.wall} wall here: the wall stops it.`,
        );
        resets = null;
      }
    }
    steps.push(...made);
    items.push({ steps: made, pose, problems, notes, resets });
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
    case 'lineUp':
      return `line up on the line going ${step.backward ? 'backward' : 'forward'} with ${step.leftPort} on the left and ${step.rightPort} on the right`;
    case 'wall':
      return `square up on the wall going ${step.forward ? 'forward' : 'backward'} for ${step.seconds} seconds`;
    case 'followBetween':
      return `follow the line between ${step.leftPort} and ${step.rightPort} for ${step.mm} mm`;
    case 'followBetweenUntil':
      return `follow the line between ${step.leftPort} and ${step.rightPort} until both see a crossing line`;
    case 'follow':
      return `follow the line with ${step.port} on its ${edgeText(step.edge)} edge for ${step.mm} mm`;
    case 'followUntil':
      return `follow the line with ${step.port} on its ${edgeText(step.edge)} edge until ${step.stopPort} sees the line`;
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
  const follows = steps.filter(
    (step): step is Extract<PathStep, { kind: 'follow' | 'followUntil' }> =>
      step.kind === 'follow' || step.kind === 'followUntil',
  );
  const lineUps = steps.filter(
    (step): step is Extract<PathStep, { kind: 'lineUp' }> => step.kind === 'lineUp',
  );
  const betweens = steps.filter(
    (step): step is Extract<PathStep, { kind: 'followBetween' | 'followBetweenUntil' }> =>
      step.kind === 'followBetween' || step.kind === 'followBetweenUntil',
  );
  const ports = [
    ...new Set([
      ...searches.map((step) => step.port),
      ...lineUps.flatMap((step) => [step.leftPort, step.rightPort]),
      ...betweens.flatMap((step) => [step.leftPort, step.rightPort]),
      ...follows.flatMap((step) =>
        step.kind === 'followUntil' ? [step.port, step.stopPort] : [step.port],
      ),
    ]),
  ].sort();
  const until = follows.some((step) => step.kind === 'followUntil');
  const betweenUntil = betweens.some((step) => step.kind === 'followBetweenUntil');
  const lines = searches.some((step) => step.target === 'LINE') || until || betweenUntil;
  const colors = searches.some((step) => step.target !== 'LINE');
  const sensing =
    searches.length > 0 || follows.length > 0 || lineUps.length > 0 || betweens.length > 0;
  const walls = steps.some((step) => step.kind === 'wall');
  return driveBaseProgram({
    robot,
    title: 'MatPilot: a path drawn on the mat',
    waits: steps.some((step) => step.kind === 'wait') || sensing || walls,
    hub: sensing,
    parameters: colors ? ['Color'] : [],
    pupdevices: sensing ? ['ColorSensor'] : [],
    config: [
      ...ports.map((port) => `${sensorName(port).toUpperCase()}_PORT = Port.${port}`),
      ...(sensing ? [lineConfig()] : []),
      ...(follows.length > 0 || betweens.length > 0 ? followConfig() : []),
      ...(betweens.length > 0 ? [betweenConfig()] : []),
      ...(walls ? [wallConfig()] : []),
      ...(lineUps.length > 0 ? lineUpConfig() : []),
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
      ...(lines ? [seesLineHelper()] : []),
      ...(searches.some((step) => step.target === 'LINE') ? [untilLineHelper('robot', 'hub')] : []),
      ...(colors ? [untilColorHelper('robot', 'hub')] : []),
      ...(follows.length > 0 ? [steerHelper('robot')] : []),
      ...(follows.some((step) => step.kind === 'follow') ? [followHelper('robot')] : []),
      ...(until ? [followUntilHelper('robot', 'hub')] : []),
      ...(walls ? [squareOnWallHelper('left', 'right', 'robot')] : []),
      ...(lineUps.length > 0 || betweens.length > 0 ? [lineErrorHelper()] : []),
      ...(lineUps.length > 0 ? [lineUpHelper('left', 'right', 'robot', 'hub')] : []),
      ...(betweens.length > 0 ? [steerBetweenHelper('robot')] : []),
      ...(betweens.some((step) => step.kind === 'followBetween')
        ? [followBetweenHelper('robot')]
        : []),
      ...(betweenUntil ? [followBetweenUntilHelper('robot', 'hub')] : []),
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
        case 'follow':
          return `${LINE_NAMES.follow}(${sensorName(step.port)}, ${edgeNumber(step.edge)}, ${step.mm})`;
        case 'followBetween':
          return `${LINE_NAMES.between}(${sensorName(step.leftPort)}, ${sensorName(step.rightPort)}, ${step.mm})`;
        case 'followBetweenUntil':
          return `${LINE_NAMES.betweenUntil}(${sensorName(step.leftPort)}, ${sensorName(step.rightPort)})`;
        case 'lineUp':
          return `${LINE_NAMES.lineUp}(${sensorName(step.leftPort)}, ${sensorName(step.rightPort)}, ${step.backward ? -1 : 1})`;
        case 'wall':
          return `${WALL_NAMES.square}(${step.forward ? 1 : -1}, ${Math.round(step.seconds * 1000)})`;
        case 'followUntil':
          return `${LINE_NAMES.followUntil}(${sensorName(step.port)}, ${edgeNumber(step.edge)}, ${sensorName(step.stopPort)})`;
      }
    }),
  });
}
