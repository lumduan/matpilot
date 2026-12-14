/**
 * The help pictures of the Movement blocks beyond the first ones (following and finding lines,
 * squaring on a wall, steering, stopping, speed, the robot's motors and wheels) and the Where am I
 * blocks (../draw.ts; the maintainer's ask of 2026-12-14): each shows what its block does, with
 * the block's own values, as "Every block" (../../reference.ts) says it.
 *
 * A black line is drawn with a strip of the white mat each side: the stage is the theme's, dark in
 * the dark theme, and the strip keeps the line seen there (the robot, ticks and numbers stay on the
 * stage, in the theme's colours). A colour sensor that sees a line lights yellow, as in ../draw.ts.
 * The Where am I pictures show
 * the mat as a small grid, 2400 × 1200 mm, its corner at the bottom left (x right, y up, facing 0°
 * to the right and 90° up), so the block's numbers land where the mat has them.
 *
 * Pure when picking; drawing makes DOM nodes (browser-only).
 */
import { DEFAULT_LINE } from '../../../robots/line-program';
import { WALL_SECONDS_DEFAULT } from '../../../robots/wall-program';
import {
  COLOURS,
  HEIGHT,
  WIDTH,
  clamp,
  el,
  ghost,
  label,
  play,
  pose,
  robot,
  round,
  tick,
} from '../kit';
import { numberOr, type SceneGroup, type SceneSource } from '../types';

export type LineEdge = 'LEFT' | 'RIGHT';

/** A scene of this group; `mm` absent on a follow scene means "until a crossing line". */
export type MovementScene = { readonly group: 'movement' } & (
  | { readonly kind: 'lineSet'; readonly onLine: number; readonly onMat: number }
  | { readonly kind: 'followEdge'; readonly edge: LineEdge; readonly mm?: number }
  | { readonly kind: 'followBetween'; readonly mm?: number }
  | { readonly kind: 'lineUp'; readonly backward: boolean }
  | { readonly kind: 'squareWall'; readonly backward: boolean; readonly seconds: number }
  | { readonly kind: 'stalled' }
  | { readonly kind: 'steer'; readonly steering: number }
  | { readonly kind: 'stop' }
  | { readonly kind: 'speed'; readonly percent: number }
  | { readonly kind: 'motors'; readonly left: string; readonly right: string }
  | { readonly kind: 'wheels'; readonly wheel: number; readonly track: number }
  | {
      readonly kind: 'navStart';
      readonly x: number;
      readonly y: number;
      readonly facing: number;
    }
  | { readonly kind: 'navLine'; readonly axis: 'X' | 'Y'; readonly at: number }
  | { readonly kind: 'navWhere'; readonly what: 'X' | 'Y' | 'FACING' }
  | { readonly kind: 'navDriveTo'; readonly x: number; readonly y: number }
  | { readonly kind: 'navFace'; readonly facing: number }
);

const TYPES = [
  'mp_line_set',
  'mp_follow_line',
  'mp_follow_line_until',
  'mp_follow_between',
  'mp_follow_between_until',
  'mp_line_up',
  'mp_square_wall',
  'mp_move_stalled',
  'mp_move_start_steering',
  'mp_move_stop',
  'mp_move_speed',
  'mp_move_motors',
  'mp_move_wheels',
  'mp_nav_start',
  'mp_nav_line',
  'mp_nav_where',
  'mp_nav_drive_to',
  'mp_nav_face',
] as const;

/** The toolbox's "follow … for 300 mm". */
const FOLLOW_MM = 300;

/** A field's number (a number field such as the wheel's size), or `fallback`. */
const fieldNumber = (source: SceneSource, name: string, fallback: number) => {
  const value = source.field(name);
  return value === null || value.trim() === '' ? fallback : numberOr(Number(value), fallback);
};

function pick(source: SceneSource): MovementScene | null {
  const group = 'movement' as const;
  const edge: LineEdge = source.field('EDGE') === 'RIGHT' ? 'RIGHT' : 'LEFT';
  switch (source.type) {
    case 'mp_line_set':
      return {
        group,
        kind: 'lineSet',
        onLine: numberOr(source.number('ON_LINE'), DEFAULT_LINE.onLine),
        onMat: numberOr(source.number('ON_MAT'), DEFAULT_LINE.onMat),
      };
    case 'mp_follow_line':
      return { group, kind: 'followEdge', edge, mm: numberOr(source.number('MM'), FOLLOW_MM) };
    case 'mp_follow_line_until':
      return { group, kind: 'followEdge', edge };
    case 'mp_follow_between':
      return { group, kind: 'followBetween', mm: numberOr(source.number('MM'), FOLLOW_MM) };
    case 'mp_follow_between_until':
      return { group, kind: 'followBetween' };
    case 'mp_line_up':
      return { group, kind: 'lineUp', backward: source.field('DIRECTION') === 'BACKWARD' };
    case 'mp_square_wall':
      // Backward is the block's first choice: robots usually back into the wall.
      return {
        group,
        kind: 'squareWall',
        backward: source.field('DIRECTION') !== 'FORWARD',
        seconds: numberOr(source.number('SECONDS'), WALL_SECONDS_DEFAULT),
      };
    case 'mp_move_stalled':
      return { group, kind: 'stalled' };
    case 'mp_move_start_steering':
      return {
        group,
        kind: 'steer',
        steering: clamp(numberOr(source.number('STEERING'), 30), -100, 100),
      };
    case 'mp_move_stop':
      return { group, kind: 'stop' };
    case 'mp_move_speed':
      return { group, kind: 'speed', percent: numberOr(source.number('SPEED'), 50) };
    case 'mp_move_motors': {
      const ports = source.field('PORTS') ?? 'AB';
      return { group, kind: 'motors', left: ports[0] ?? 'A', right: ports[1] ?? 'B' };
    }
    case 'mp_move_wheels':
      return {
        group,
        kind: 'wheels',
        wheel: fieldNumber(source, 'WHEEL', 56),
        track: fieldNumber(source, 'TRACK', 112),
      };
    case 'mp_nav_start':
      return {
        group,
        kind: 'navStart',
        x: numberOr(source.number('X'), 200),
        y: numberOr(source.number('Y'), 300),
        facing: numberOr(source.number('FACING'), 0),
      };
    case 'mp_nav_line':
      return {
        group,
        kind: 'navLine',
        axis: source.field('AXIS') === 'Y' ? 'Y' : 'X',
        at: numberOr(source.number('AT'), 600),
      };
    case 'mp_nav_where': {
      const what = source.field('WHAT');
      return { group, kind: 'navWhere', what: what === 'Y' || what === 'FACING' ? what : 'X' };
    }
    case 'mp_nav_drive_to':
      return {
        group,
        kind: 'navDriveTo',
        x: numberOr(source.number('X'), 800),
        y: numberOr(source.number('Y'), 300),
      };
    case 'mp_nav_face':
      return { group, kind: 'navFace', facing: numberOr(source.number('FACING'), 90) };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------------------------
// What the pictures share
// ---------------------------------------------------------------------------------------------

/** A robot's place in the picture: its middle, and its heading clockwise from up, as `pose`. */
interface Pose {
  readonly x: number;
  readonly y: number;
  readonly h: number;
}

const DEG = Math.PI / 180;
const transformOf = (p: Pose) => pose(p.x, p.y, p.h);

/** A point of the robot's own drawing (+y back, before kit's 1.3 scale) where the robot is. */
function onRobot(p: Pose, x: number, y: number): { x: number; y: number } {
  const sx = x * 1.3;
  const sy = y * 1.3;
  const c = Math.cos(p.h * DEG);
  const s = Math.sin(p.h * DEG);
  return { x: p.x + sx * c - sy * s, y: p.y + sx * s + sy * c };
}

/** The robot's middle when a point of its drawing is at `at`, the robot at heading `h`. */
function placed(at: { x: number; y: number }, h: number, x: number, y: number): Pose {
  const offset = onRobot({ x: 0, y: 0, h }, x, y);
  return { x: at.x - offset.x, y: at.y - offset.y, h };
}

/** The keyframes through `poses`, from offset `from` to `to`, at an even pace. */
function along(poses: readonly Pose[], from: number, to: number): Keyframe[] {
  const lengths = [0];
  for (let index = 1; index < poses.length; index += 1) {
    const a = poses[index - 1]!;
    const b = poses[index]!;
    // A turn on the spot counts too, so it takes time.
    lengths.push(
      lengths[index - 1]! + Math.hypot(b.x - a.x, b.y - a.y) + Math.abs(b.h - a.h) * 0.4,
    );
  }
  const total = lengths[lengths.length - 1] || 1;
  return poses.map((p, index) => ({
    transform: transformOf(p),
    offset: from + (to - from) * (lengths[index]! / total),
  }));
}

/** A whole loop: still at the first pose until `from`, along the poses, still at the last. */
function journey(poses: readonly Pose[], from: number, to: number): Keyframe[] {
  const first = poses[0]!;
  const last = poses[poses.length - 1]!;
  return [
    { transform: transformOf(first), offset: 0 },
    ...along(poses, from, to),
    { transform: transformOf(last), offset: 1 },
  ];
}

/** The course robot with colour sensors where its drawing says (kit's units, before 1.3×). */
function sensorRobot(points: readonly (readonly [number, number])[]): {
  body: SVGGElement;
  sensors: SVGCircleElement[];
} {
  const body = robot();
  const sensors = points.map(([x, y]) =>
    el('circle', { cx: x, cy: y, r: 2.6, class: 'bh-sensor' }),
  );
  body.firstElementChild?.append(...sensors);
  return { body, sensors };
}

/** Shows a node from `at` on (it is there in the still picture). */
function appear(node: SVGElement, at: number, total: number): void {
  play(
    node,
    [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: Math.max(0, at - 0.001) },
      { opacity: 1, offset: at },
      { opacity: 1, offset: 1 },
    ],
    total,
  );
}

/** Shows a node only between `from` and `to`. */
function between(node: SVGElement, from: number, to: number, total: number): void {
  play(
    node,
    [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: Math.max(0, from - 0.001) },
      { opacity: 1, offset: from },
      { opacity: 1, offset: Math.max(from, to - 0.001) },
      { opacity: 0, offset: to },
      { opacity: 0, offset: 1 },
    ],
    total,
  );
}

/** A colour sensor lights yellow from `at` on: it sees the line (as ../draw.ts's `until`). */
function sees(sensor: SVGElement, at: number, total: number): void {
  const lit = COLOURS.YELLOW!;
  play(
    sensor,
    [
      { fill: 'var(--muted)', offset: 0 },
      { fill: 'var(--muted)', offset: Math.max(0, at - 0.001) },
      { fill: lit, offset: at },
      { fill: lit, offset: 1 },
    ],
    total,
  );
}

const styled = <T extends SVGElement>(node: T, styles: Readonly<Record<string, string>>): T => {
  for (const [name, value] of Object.entries(styles)) node.style.setProperty(name, value);
  return node;
};

/** How wide the pictures' black lines are, and the strip of white mat drawn each side. */
const LINE = 8;
const EDGE = 3;

/** A line: the white strip under it, and the black line itself. */
type Line = readonly [SVGElement, SVGElement];

/**
 * A straight black line with a strip of the white mat each side. The stage is the theme's (dark in
 * the dark theme), so the strip keeps a black line seen; in the light theme it does not show.
 */
const straightLine = (x: number, y: number, width: number, height: number, edge = EDGE): Line => [
  el('rect', {
    x: x - edge,
    y: y - edge,
    width: width + 2 * edge,
    height: height + 2 * edge,
    rx: edge,
    fill: COLOURS.WHITE!,
  }),
  el('rect', { x, y, width, height, fill: COLOURS.LINE! }),
];

/** A curved black line along a path, with its strip of white mat. */
const curvedLine = (d: string): Line => [
  el('path', { d, fill: 'none', stroke: COLOURS.WHITE!, 'stroke-width': LINE + 2 * EDGE }),
  el('path', { d, fill: 'none', stroke: COLOURS.LINE!, 'stroke-width': LINE }),
];

/** Lines that cross: every white strip first, so none covers another's black. */
const putLines = (svg: SVGSVGElement, ...lines: Line[]) =>
  svg.append(...lines.map((line) => line[0]), ...lines.map((line) => line[1]));

/** A small text that is not the bottom-right label: a number or a port letter. */
const small = (text: string, x: number, y: number, size = 11, anchor = 'middle') =>
  styled(el('text', { x, y, class: 'bh-label', 'text-anchor': anchor }, text), {
    'font-size': `${size}px`,
  });

/** An arrow head at (x, y) pointing at `degrees` clockwise from right. */
const head = (x: number, y: number, degrees: number) =>
  el('path', {
    d: 'M-4 -3.5 L0 0 L-4 3.5',
    class: 'bh-arrow',
    transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${degrees.toFixed(1)})`,
  });

// ---------------------------------------------------------------------------------------------
// Lines
// ---------------------------------------------------------------------------------------------

function lineSet(svg: SVGSVGElement, onLine: number, onMat: number): void {
  const total = 3600;
  // A strip of the mat with a line across it; the robot's sensor reads the mat, then the line.
  svg.append(
    el('rect', {
      x: 6,
      y: 6,
      width: 88,
      height: 26,
      rx: 3,
      fill: COLOURS.WHITE!,
      class: 'bh-patch',
    }),
    el('rect', { x: 48, y: 6, width: 12, height: 26, fill: COLOURS.LINE! }),
  );
  const { body, sensors } = sensorRobot([[0, -15]]);
  const start = placed({ x: 26, y: 22 }, 0, 0, -15);
  const over = placed({ x: 54, y: 22 }, 0, 0, -15);
  svg.append(body);
  play(
    body,
    [
      { transform: transformOf(start), offset: 0 },
      { transform: transformOf(start), offset: 0.36 },
      { transform: transformOf(over), offset: 0.56, easing: 'ease-in-out' },
      { transform: transformOf(over), offset: 1 },
    ],
    total,
  );
  sees(sensors[0]!, 0.55, total);
  // Two bars: what the sensor reads on the mat, then on the line, in %.
  const top = 22;
  const tall = 48;
  const bar = (x: number, percent: number, swatch: string, at: number) => {
    const share = clamp(percent, 0, 100) / 100;
    svg.append(
      el('rect', { x, y: top, width: 14, height: tall, rx: 2, class: 'bh-patch', fill: 'none' }),
      el('rect', {
        x: x + 1,
        y: top + tall + 4,
        width: 12,
        height: 10,
        rx: 2,
        fill: swatch,
        class: 'bh-patch',
      }),
    );
    const level = styled(
      el('rect', {
        x: x + 2,
        y: top + tall - 2 - (tall - 4) * share,
        width: 10,
        height: Math.max(0.5, (tall - 4) * share),
        rx: 1.5,
        class: 'bh-block',
      }),
      { 'transform-box': 'fill-box', 'transform-origin': '50% 100%' },
    );
    svg.append(level);
    play(
      level,
      [
        { transform: 'scaleY(0)', offset: 0 },
        { transform: 'scaleY(0)', offset: at },
        { transform: 'scaleY(1)', offset: at + 0.12, easing: 'ease-out' },
        { transform: 'scaleY(1)', offset: 1 },
      ],
      total,
    );
    const number = small(`${round(percent)}%`, x + 7, top - 6, 10);
    svg.append(number);
    appear(number, at + 0.1, total);
  };
  bar(108, onMat, COLOURS.WHITE!, 0.08);
  bar(136, onLine, COLOURS.LINE!, 0.58);
}

/** The line the follow pictures follow: gentle curves, flat where a crossing line is. */
const CROSS_X = 128;
const curveY = (x: number) => 45 + 9 * Math.cos((2 * Math.PI * (x - CROSS_X)) / 128);
const curveSlope = (x: number) =>
  -9 * ((2 * Math.PI) / 128) * Math.sin((2 * Math.PI * (x - CROSS_X)) / 128);

function curvePath(): string {
  const points: string[] = [];
  for (let x = 4; x <= WIDTH - 4; x += 4) points.push(`${x} ${curveY(x).toFixed(1)}`);
  return `M${points.join(' L')}`;
}

/** Along the curve at `x`: its direction, and its left (the robot's left, driving right). */
function curveAt(x: number) {
  const slope = curveSlope(x);
  const length = Math.hypot(1, slope);
  const dx = 1 / length;
  const dy = slope / length;
  return { x, y: curveY(x), dx, dy, left: { x: dy, y: -dx }, h: Math.atan2(dy, dx) / DEG + 90 };
}

/**
 * Follows the curve while a point of the robot's drawing (`front`, the sensor's place) moves
 * from x `from` to `to`, `side` px to the left of the line's middle.
 */
function followPoses(from: number, to: number, side: number, front: readonly [number, number]) {
  const poses: Pose[] = [];
  const steps = Math.max(2, Math.ceil((to - from) / 4));
  for (let index = 0; index <= steps; index += 1) {
    const at = curveAt(from + ((to - from) * index) / steps);
    poses.push(
      placed({ x: at.x + at.left.x * side, y: at.y + at.left.y * side }, at.h, front[0], front[1]),
    );
  }
  return poses;
}

/** The follow pictures' line, and the crossing line when they stop at one. */
function followMat(svg: SVGSVGElement, crossing: boolean): void {
  const lines = [curvedLine(curvePath())];
  if (crossing) lines.push(straightLine(CROSS_X - LINE / 2, 7, LINE, HEIGHT - 14));
  putLines(svg, ...lines);
}

const followLength = (mm: number) => clamp(30 + Math.abs(mm) * 0.12, 36, 92);

function followEdge(svg: SVGSVGElement, edge: LineEdge, mm: number | undefined): void {
  const until = mm === undefined;
  followMat(svg, until);
  // On the left edge the line is on the sensor's right, seen the way the robot drives.
  const side = edge === 'LEFT' ? LINE / 2 : -LINE / 2;
  const from = 40;
  const to = until ? CROSS_X + 2 : from + followLength(mm);
  const poses = followPoses(from, to, side, [0, -15]);
  // The second sensor, on the robot's other side from the line, sees the crossing line.
  const second: [number, number] = [edge === 'LEFT' ? -8 : 8, -15];
  const { body, sensors } = sensorRobot(until ? [[0, -15], second] : [[0, -15]]);
  const total = 2600 + (to - from) * 12;
  const first = poses[0]!;
  svg.append(ghost(first.x, first.y, first.h), body);
  play(body, journey(poses, 0.12, 0.72), total);
  if (until) {
    sees(sensors[1]!, 0.72, total);
    const yes = tick(CROSS_X + 20, 22);
    svg.append(yes);
    appear(yes, 0.76, total);
  } else {
    svg.append(label(`${round(mm)} mm`));
  }
}

function followBetween(svg: SVGSVGElement, mm: number | undefined): void {
  const until = mm === undefined;
  followMat(svg, until);
  const from = 40;
  const to = until ? CROSS_X + 2 : from + followLength(mm);
  // Two sensors, one each side of the line, with the line in the middle between them.
  const poses = followPoses(from, to, 0, [0, -15]);
  const { body, sensors } = sensorRobot([
    [-6.5, -15],
    [6.5, -15],
  ]);
  const total = 2600 + (to - from) * 12;
  const first = poses[0]!;
  svg.append(ghost(first.x, first.y, first.h), body);
  play(body, journey(poses, 0.12, 0.72), total);
  if (until) {
    for (const sensor of sensors) sees(sensor, 0.72, total);
    const yes = tick(CROSS_X + 20, 22);
    svg.append(yes);
    appear(yes, 0.76, total);
  } else {
    svg.append(label(`${round(mm)} mm`));
  }
}

function lineUp(svg: SVGSVGElement, backward: boolean): void {
  const total = 3600;
  const lineY = backward ? 74 : 22;
  putLines(svg, straightLine(4, lineY - LINE / 2, WIDTH - 8, LINE));
  const front = backward ? 15 : -15;
  const points: [number, number][] = [
    [-9, front],
    [9, front],
  ];
  const { body, sensors } = sensorRobot(points);
  // Coming to the line turned a little: one side's sensor reaches it first.
  const tilt = -16;
  const reach = points.map(([x, y]) => onRobot({ x: 0, y: 0, h: tilt }, x, y).y);
  const firstIndex = backward ? (reach[0]! > reach[1]! ? 0 : 1) : reach[0]! < reach[1]! ? 0 : 1;
  const [px, py] = points[firstIndex]!;
  // Where that sensor stops on the line, so that the robot ends square in the middle.
  const stop = { x: 80 + px * 1.3, y: lineY };
  const touch = placed(stop, tilt, px, py);
  // Forward is the way the robot faces; backward the other way.
  const way = backward ? -1 : 1;
  const run = 30;
  const start: Pose = {
    x: touch.x - way * run * Math.sin(tilt * DEG),
    y: touch.y + way * run * Math.cos(tilt * DEG),
    h: tilt,
  };
  // Then the first side waits, and the other comes round until it is on the line too.
  const pivot: Pose[] = [];
  for (let index = 0; index <= 6; index += 1) {
    pivot.push(placed(stop, tilt - (tilt * index) / 6, px, py));
  }
  svg.append(ghost(start.x, start.y, start.h), body);
  play(
    body,
    [
      { transform: transformOf(start), offset: 0 },
      ...along([start, touch], 0.1, 0.42),
      ...along(pivot, 0.48, 0.74),
      { transform: transformOf(pivot[pivot.length - 1]!), offset: 1 },
    ],
    total,
  );
  sees(sensors[firstIndex]!, 0.42, total);
  sees(sensors[1 - firstIndex]!, 0.74, total);
  const yes = tick(136, backward ? 56 : 40);
  svg.append(yes);
  appear(yes, 0.78, total);
}

// ---------------------------------------------------------------------------------------------
// Walls, steering, stopping, speed
// ---------------------------------------------------------------------------------------------

/** The corners of the course robot's drawing: its body's and its wheels'. */
const CORNERS: readonly (readonly [number, number])[] = [
  [-10.5, -13],
  [10.5, -13],
  [-10.5, 13],
  [10.5, 13],
  [-14, -9],
  [14, -9],
  [-14, 9],
  [14, 9],
];

function squareWall(svg: SVGSVGElement, backward: boolean, seconds: number): void {
  const wall = 122;
  const y = 38;
  svg.append(el('rect', { x: wall, y: 6, width: 8, height: 70, rx: 2, class: 'bh-wall' }));
  // Square on the wall: facing away from it backing in, or facing it driving in.
  const square = backward ? -90 : 90;
  // Turned a little, so that it comes up from below the wall's middle.
  const tilt = square - 14;
  // The corner that meets the wall first, and where the robot is when it does.
  const reachOf = (h: number) =>
    CORNERS.map(([x, cy], index) => ({ index, x: onRobot({ x: 0, y: 0, h }, x, cy).x }));
  const firstCorner = reachOf(tilt).reduce((best, next) => (next.x > best.x ? next : best));
  const [cx, cy] = CORNERS[firstCorner.index]!;
  // Where that corner ends, the robot flat on the wall with its middle at y.
  const flatReach = Math.max(...reachOf(square).map((one) => one.x));
  const flat: Pose = { x: wall - flatReach, y, h: square };
  const corner = onRobot(flat, cx, cy);
  const contact = { x: wall, y: corner.y };
  const touch = placed(contact, tilt, cx, cy);
  const way = backward ? -1 : 1;
  // It starts close to the wall: the block pushes, it does not drive there.
  const run = 22;
  const start: Pose = {
    x: touch.x - way * run * Math.sin(tilt * DEG),
    y: touch.y + way * run * Math.cos(tilt * DEG),
    h: tilt,
  };
  const pivot: Pose[] = [];
  for (let index = 0; index <= 5; index += 1) {
    pivot.push(placed(contact, tilt + ((square - tilt) * index) / 5, cx, cy));
  }
  // Both wheels push for the block's seconds: back to the wall, flat against it, and on.
  const rest = 400;
  const push = clamp(seconds, 0.6, 3) * 1000;
  const total = rest + push + 800;
  const pushing = rest / total;
  const done = (rest + push) / total;
  const moving = Math.min(1300, push * 0.8) / total;
  svg.append(ghost(start.x, start.y, start.h));
  const body = robot();
  svg.append(body);
  play(
    body,
    [
      { transform: transformOf(start), offset: 0 },
      ...along([start, touch], pushing, pushing + moving * 0.45),
      ...along(pivot, pushing + moving * 0.5, pushing + moving),
      { transform: transformOf(flat), offset: 1 },
    ],
    total,
  );
  // The seconds it pushes, filling.
  const barX = 70;
  const barWidth = 52;
  svg.append(
    styled(el('rect', { x: barX, y: 84, width: barWidth, height: 5, rx: 2.5 }), {
      fill: 'var(--border)',
    }),
  );
  const fill = styled(
    el('rect', { x: barX, y: 84, width: barWidth, height: 5, rx: 2.5, class: 'bh-block' }),
    {
      'transform-box': 'fill-box',
      'transform-origin': '0 50%',
    },
  );
  svg.append(fill);
  play(
    fill,
    [
      { transform: 'scaleX(0)', offset: 0 },
      { transform: 'scaleX(0)', offset: pushing },
      { transform: 'scaleX(1)', offset: done },
      { transform: 'scaleX(1)', offset: 1 },
    ],
    total,
  );
  svg.append(label(`${round(seconds)} s`));
}

/** The course robot seen from the side, facing right, its wheel's axle at (0, 0). */
function sideRobot(): { body: SVGGElement; spokes: SVGGElement } {
  // The wheel's rim, with three spokes that show it turning.
  const spokes = el(
    'g',
    {},
    styled(el('circle', { cx: 0, cy: 0, r: 6.5 }), { fill: 'var(--bg)' }),
    styled(el('path', { d: 'M0 0 V-6.5 M0 0 L5.6 3.25 M0 0 L-5.6 3.25', fill: 'none' }), {
      stroke: 'var(--muted)',
      'stroke-width': '2',
      'stroke-linecap': 'round',
    }),
    styled(el('circle', { cx: 0, cy: 0, r: 1.8 }), { fill: 'var(--muted)' }),
  );
  const body = el(
    'g',
    {},
    el('rect', { x: -27, y: -23, width: 48, height: 16, rx: 4, class: 'bh-body' }),
    el('path', { d: 'M15 -15 L8 -19.5 L8 -10.5 Z', class: 'bh-nose' }),
    el('circle', { cx: -19, cy: 7, r: 4, class: 'bh-wheel' }),
    el('circle', { cx: 5, cy: 0, r: 11, class: 'bh-wheel' }),
    el('g', { transform: 'translate(5 0)' }, spokes),
  );
  return { body, spokes };
}

function stalled(svg: SVGSVGElement): void {
  const total = 3600;
  const floor = 80;
  const axle = floor - 11;
  const wall = 132;
  svg.append(
    el('line', { x1: 10, y1: floor, x2: wall, y2: floor, class: 'bh-floor' }),
    el('rect', { x: wall, y: 22, width: 8, height: floor - 22, rx: 2, class: 'bh-wall' }),
  );
  const from = 40;
  const to = wall - 21;
  const before = sideRobot();
  before.body.setAttribute('class', 'bh-ghost');
  before.body.style.transform = `translate(${from}px, ${axle}px)`;
  const { body, spokes } = sideRobot();
  svg.append(before.body, body);
  play(
    body,
    [
      { transform: `translate(${from}px, ${axle}px)`, offset: 0 },
      { transform: `translate(${to}px, ${axle}px)`, offset: 0.4 },
      { transform: `translate(${to}px, ${axle}px)`, offset: 1 },
    ],
    total,
  );
  // The wheel keeps turning all the time, against the wall too.
  play(spokes, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(1080deg)' }], total);
  const yes = tick(wall - 10, 16);
  svg.append(yes);
  appear(yes, 0.58, total);
}

/** The path of "start moving, steering s": an arc, a straight line or a spin on the spot. */
function steerPoses(steering: number): Pose[] {
  // Kit's robot's wheels are 31.2 px apart: the middle's radius is half that × (100 − |s|) / |s|.
  const half = 15.6;
  const side = Math.sign(steering) || 1;
  const radius =
    steering === 0 ? Infinity : (half * (100 - Math.abs(steering))) / Math.abs(steering);
  const room = { width: 104, height: 38 };
  const local = (travel: number): Pose => {
    if (!Number.isFinite(radius)) return { x: 0, y: -travel, h: 0 };
    const angle = travel / radius;
    return {
      x: side * (radius - radius * Math.cos(angle)),
      y: -radius * Math.sin(angle),
      h: (side * angle) / DEG,
    };
  };
  const turned = (p: Pose, by: number): Pose => {
    const c = Math.cos(by * DEG);
    const s = Math.sin(by * DEG);
    return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, h: p.h + by };
  };
  // Starting up the picture or across it, whichever shows more of the path.
  let best: Pose[] = [];
  // Small steps, by distance and by angle; once round a circle at most, so a small one loops.
  const step = Number.isFinite(radius) ? Math.min(3, radius * 10 * DEG) : 3;
  const most = Number.isFinite(radius) ? Math.min(radius * 2 * Math.PI, 260) : 260;
  for (const by of [0, 90]) {
    const poses: Pose[] = [];
    for (let travel = 0; travel <= most + 1e-6; travel += step) {
      const next = turned(local(travel), by);
      const all = [...poses, next];
      const xs = all.map((p) => p.x);
      const ys = all.map((p) => p.y);
      if (Math.max(...xs) - Math.min(...xs) > room.width) break;
      if (Math.max(...ys) - Math.min(...ys) > room.height) break;
      poses.push(next);
    }
    if (poses.length > best.length) best = poses;
  }
  const xs = best.map((p) => p.x);
  const ys = best.map((p) => p.y);
  const dx = 74 - (Math.max(...xs) + Math.min(...xs)) / 2;
  const dy = 40 - (Math.max(...ys) + Math.min(...ys)) / 2;
  return best.map((p) => ({ x: p.x + dx, y: p.y + dy, h: p.h }));
}

function steer(svg: SVGSVGElement, steering: number): void {
  const said = steering === 0 ? '0' : `${steering > 0 ? '↻' : '↺'} ${round(Math.abs(steering))}`;
  if (Math.abs(steering) >= 100) {
    // Spinning on the spot.
    const cx = 80;
    const cy = 46;
    const side = Math.sign(steering);
    svg.append(
      el('path', {
        d: `M${cx} ${cy - 30} A30 30 0 1 ${side > 0 ? 1 : 0} ${cx - side * 29.5} ${cy - 5}`,
        class: 'bh-track',
      }),
      head(cx - side * 29.5, cy - 5, side > 0 ? -80 : -100),
    );
    const body = robot();
    svg.append(body);
    play(body, [{ transform: pose(cx, cy, 0) }, { transform: pose(cx, cy, side * 360) }], 2400);
    svg.append(label(said));
    return;
  }
  const poses = steerPoses(steering);
  const first = poses[0]!;
  svg.append(
    el('path', {
      d: `M${poses.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')}`,
      class: 'bh-track',
    }),
    ghost(first.x, first.y, first.h),
  );
  const body = robot();
  svg.append(body);
  // It keeps going, with no stop: the picture starts it again.
  let travelled = 0;
  for (let index = 1; index < poses.length; index += 1) {
    const a = poses[index - 1]!;
    const b = poses[index]!;
    travelled += Math.hypot(b.x - a.x, b.y - a.y) + Math.abs(b.h - a.h) * 0.4;
  }
  play(body, along(poses, 0, 1), 1200 + travelled * 11);
  // The number where the path does not end: at the top when it ends at the bottom right.
  const last = poses[poses.length - 1]!;
  svg.append(last.x > 90 && last.y > 46 ? label(said, WIDTH - 8, 16) : label(said));
}

/** Three short lines behind a robot that moves (in its own drawing: behind is +y). */
const motionLines = () =>
  el(
    'g',
    {},
    ...[-7, 0, 7].map((x) =>
      el('line', { x1: x, y1: 22, x2: x, y2: 30 + Math.abs(x) * -0.4, class: 'bh-arrow' }),
    ),
  );

function stop(svg: SVGSVGElement): void {
  const total = 3000;
  const y = 46;
  const from = 26;
  const to = 98;
  svg.append(
    el('line', { x1: 10, y1: y + 22, x2: WIDTH - 10, y2: y + 22, class: 'bh-floor' }),
    el('line', { x1: from, y1: y, x2: to, y2: y, class: 'bh-track' }),
  );
  const body = robot();
  const lines = motionLines();
  body.append(lines);
  svg.append(body);
  // Already moving when the block runs; then it brakes, quickly.
  play(
    body,
    [
      { transform: pose(from, y, 90), offset: 0 },
      { transform: pose(to - 6, y, 90), offset: 0.42 },
      { transform: pose(to, y, 90), offset: 0.48, easing: 'ease-out' },
      { transform: pose(to, y, 90), offset: 1 },
    ],
    total,
  );
  between(lines, 0, 0.46, total);
  // A stop sign: an octagon, drawn.
  const octagon = (radius: number) => {
    const points: string[] = [];
    for (let index = 0; index < 8; index += 1) {
      const angle = (22.5 + index * 45) * DEG;
      points.push(
        `${(136 + radius * Math.cos(angle)).toFixed(1)},${(26 + radius * Math.sin(angle)).toFixed(1)}`,
      );
    }
    return el('polygon', { points: points.join(' ') });
  };
  const sign = el(
    'g',
    {},
    styled(octagon(11), { fill: 'var(--error-text)' }),
    styled(octagon(8.6), { fill: 'none', stroke: 'var(--bg)', 'stroke-width': '1.2' }),
  );
  svg.append(sign);
  appear(sign, 0.44, total);
}

function speed(svg: SVGSVGElement, percent: number): void {
  const shown = clamp(percent, 5, 100);
  const y = 38;
  const from = 26;
  const to = 124;
  const drive = clamp((800 * 100) / shown, 450, 5200);
  const total = 500 + drive + 900;
  const go = 500 / total;
  const stopped = (500 + drive) / total;
  svg.append(
    el('line', { x1: 10, y1: y + 22, x2: WIDTH - 10, y2: y + 22, class: 'bh-floor' }),
    ghost(from, y, 90),
  );
  const body = robot();
  svg.append(body);
  play(
    body,
    [
      { transform: pose(from, y, 90), offset: 0 },
      { transform: pose(from, y, 90), offset: go },
      { transform: pose(to, y, 90), offset: stopped },
      { transform: pose(to, y, 90), offset: 1 },
    ],
    total,
  );
  // The speed, as a share of the top speed.
  const gaugeX = 12;
  const gaugeWidth = 96;
  svg.append(
    styled(el('rect', { x: gaugeX, y: 78, width: gaugeWidth, height: 8, rx: 3 }), {
      fill: 'var(--border)',
    }),
    el('rect', {
      x: gaugeX,
      y: 78,
      width: Math.max(2, (gaugeWidth * shown) / 100),
      height: 8,
      rx: 3,
      class: 'bh-block',
    }),
    label(`${round(percent)} %`),
  );
}

// ---------------------------------------------------------------------------------------------
// The robot's motors and wheels
// ---------------------------------------------------------------------------------------------

function motors(svg: SVGSVGElement, left: string, right: string): void {
  const total = 3200;
  const body = robot();
  svg.append(el('g', { transform: 'translate(80 46) scale(1.5)' }, body));
  // Each wheel's port, the left one first.
  const side = (letter: string, x: number, toward: number, at: number) => {
    const sign = el(
      'g',
      {},
      small(letter, x, 52, 17),
      el('line', { x1: x + toward * 9, y1: 46, x2: x + toward * 19, y2: 46, class: 'bh-arrow' }),
      head(x + toward * 19, 46, toward > 0 ? 0 : 180),
    );
    styled(sign.firstElementChild as SVGElement, { fill: 'var(--text)' });
    svg.append(sign);
    appear(sign, at, total);
  };
  side(left, 22, 1, 0.15);
  side(right, 138, -1, 0.5);
}

function wheels(svg: SVGSVGElement, wheel: number, track: number): void {
  const total = 3200;
  const cx = 90;
  const cy = 40;
  // Drawn to the block's numbers: the wheels this far apart, this big.
  const apart = 74;
  const size = clamp((apart * wheel) / Math.max(1, track), 12, 64);
  const leftX = cx - apart / 2;
  const rightX = cx + apart / 2;
  svg.append(
    el('rect', {
      x: leftX + 5,
      y: cy - 16,
      width: apart - 10,
      height: 32,
      rx: 5,
      class: 'bh-body',
    }),
    el('path', { d: `M${cx} ${cy - 11} l-5 7 h10 Z`, class: 'bh-nose' }),
  );
  for (const x of [leftX, rightX]) {
    svg.append(
      el('rect', { x: x - 4, y: cy - size / 2, width: 8, height: size, rx: 2, class: 'bh-wheel' }),
    );
    for (let tread = cy - size / 2 + 5; tread < cy + size / 2 - 3; tread += 7) {
      svg.append(
        styled(el('line', { x1: x - 4, y1: tread, x2: x + 4, y2: tread }), {
          stroke: 'var(--bg)',
          'stroke-width': '1',
        }),
      );
    }
  }
  // The wheel's size, along it.
  const arrowX = leftX - 11;
  const size1 = el(
    'g',
    {},
    el('line', { x1: arrowX, y1: cy - size / 2, x2: arrowX, y2: cy + size / 2, class: 'bh-arrow' }),
    head(arrowX, cy - size / 2, -90),
    head(arrowX, cy + size / 2, 90),
    small(`${round(wheel)}`, arrowX - 4, cy + 4, 11, 'end'),
  );
  // How far apart the wheels are, middle to middle.
  const below = cy + Math.max(size / 2, 16) + 9;
  const apart1 = el(
    'g',
    {},
    el('line', { x1: leftX, y1: below, x2: rightX, y2: below, class: 'bh-arrow' }),
    head(leftX, below, 180),
    head(rightX, below, 0),
    el('line', { x1: leftX, y1: below - 4, x2: leftX, y2: below + 4, class: 'bh-arrow' }),
    el('line', { x1: rightX, y1: below - 4, x2: rightX, y2: below + 4, class: 'bh-arrow' }),
    small(`${round(track)}`, cx, Math.min(below + 13, HEIGHT - 4)),
  );
  svg.append(size1, apart1);
  appear(size1, 0.12, total);
  appear(apart1, 0.5, total);
  svg.append(small('mm', WIDTH - 6, HEIGHT - 6, 10, 'end'));
}

// ---------------------------------------------------------------------------------------------
// Where am I
// ---------------------------------------------------------------------------------------------

/** The mat as a grid: 2400 × 1200 mm in 144 × 72 px, its corner at the bottom left. */
const GRID = { x: 8, y: 6, width: 144, height: 72, mm: 2400 / 144 } as const;
const MAT_MM = { width: 2400, height: 1200 } as const;

const gridX = (mm: number) => GRID.x + clamp(mm, 0, MAT_MM.width) / GRID.mm;
const gridY = (mm: number) => GRID.y + GRID.height - clamp(mm, 0, MAT_MM.height) / GRID.mm;
/** The mat's facing (0° right, 90° up, anticlockwise) as the picture's heading. */
const headingOf = (facing: number) => 90 - facing;

function grid(svg: SVGSVGElement): void {
  svg.append(
    styled(el('rect', { x: GRID.x, y: GRID.y, width: GRID.width, height: GRID.height, rx: 3 }), {
      fill: 'var(--surface)',
      stroke: 'var(--border)',
    }),
  );
  const lines: string[] = [];
  for (let x = GRID.x + 18; x < GRID.x + GRID.width; x += 18) {
    lines.push(`M${x} ${GRID.y} V${GRID.y + GRID.height}`);
  }
  for (let y = GRID.y + 18; y < GRID.y + GRID.height; y += 18) {
    lines.push(`M${GRID.x} ${y} H${GRID.x + GRID.width}`);
  }
  svg.append(
    styled(el('path', { d: lines.join(' '), fill: 'none' }), {
      stroke: 'var(--muted)',
      'stroke-width': '0.6',
      opacity: '0.45',
    }),
  );
  // The corner the numbers count from: x to the right, y up.
  const corner = { x: GRID.x, y: GRID.y + GRID.height };
  svg.append(styled(el('circle', { cx: corner.x, cy: corner.y, r: 2.4 }), { fill: 'var(--text)' }));
}

/** The robot, small for the grid. */
function gridRobot(withSensor: 'front' | null = null): SVGGElement {
  return el('g', {}, el('g', { transform: 'scale(0.55)' }, robot(withSensor)));
}

function gridGhost(p: Pose): SVGGElement {
  const shape = gridRobot();
  shape.setAttribute('class', 'bh-ghost');
  shape.style.transform = transformOf(p);
  return shape;
}

/** Where the robot thinks it is: a dot, in the theme's warning colour so it shows on the robot. */
const positionDot = (r = 2.6) =>
  styled(el('circle', { cx: 0, cy: 0, r }), {
    fill: 'var(--warn-text)',
    stroke: 'var(--bg)',
    'stroke-width': '1',
  });

const MARGIN_MM = 150;

/** How far the robot can drive from (x, y) at `facing` and stay on the mat, up to `most` mm. */
function room(x: number, y: number, facing: number, most: number): number {
  const dx = Math.cos(facing * DEG);
  const dy = Math.sin(facing * DEG);
  let distance = most;
  if (dx > 1e-6) distance = Math.min(distance, (MAT_MM.width - MARGIN_MM - x) / dx);
  if (dx < -1e-6) distance = Math.min(distance, (MARGIN_MM - x) / dx);
  if (dy > 1e-6) distance = Math.min(distance, (MAT_MM.height - MARGIN_MM - y) / dy);
  if (dy < -1e-6) distance = Math.min(distance, (MARGIN_MM - y) / dy);
  return Math.max(0, distance);
}

const matPose = (x: number, y: number, facing: number): Pose => ({
  x: gridX(x),
  y: gridY(y),
  h: headingOf(facing),
});

function navStart(svg: SVGSVGElement, x: number, y: number, facing: number): void {
  grid(svg);
  const total = 4200;
  const sx = clamp(x, MARGIN_MM, MAT_MM.width - MARGIN_MM);
  const sy = clamp(y, MARGIN_MM, MAT_MM.height - MARGIN_MM);
  // A short drive from where the block says: ahead, then a quarter turn towards the middle.
  let first = room(sx, sy, facing, 700);
  if (first < 150) first = 0;
  const ax = sx + first * Math.cos(facing * DEG);
  const ay = sy + first * Math.sin(facing * DEG);
  const leftRoom = room(ax, ay, facing + 90, 500);
  const rightRoom = room(ax, ay, facing - 90, 500);
  const turn = leftRoom >= rightRoom ? 90 : -90;
  const second = Math.max(leftRoom, rightRoom);
  const bx = ax + second * Math.cos((facing + turn) * DEG);
  const by = ay + second * Math.sin((facing + turn) * DEG);
  const start = matPose(sx, sy, facing);
  const poses: Pose[] = [start];
  const steps = 8;
  for (let index = 1; index <= steps; index += 1) {
    poses.push(matPose(sx + ((ax - sx) * index) / steps, sy + ((ay - sy) * index) / steps, facing));
  }
  const corner = matPose(ax, ay, facing + turn);
  poses.push(corner);
  for (let index = 1; index <= steps; index += 1) {
    poses.push(
      matPose(ax + ((bx - ax) * index) / steps, ay + ((by - ay) * index) / steps, facing + turn),
    );
  }
  svg.append(
    styled(el('circle', { cx: start.x, cy: start.y, r: 6, fill: 'none' }), {
      stroke: 'var(--warn-text)',
      'stroke-width': '1.4',
    }),
  );
  const keyframes = journey(poses, 0.18, 0.84);
  // The dotted trail of where it has been, each dot as the robot passes it.
  for (const frame of keyframes.slice(2, -1)) {
    const at = Number(frame.offset);
    const match = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(String(frame.transform));
    if (!match) continue;
    const dot = styled(el('circle', { cx: Number(match[1]), cy: Number(match[2]), r: 1.2 }), {
      fill: 'var(--warn-text)',
    });
    svg.append(dot);
    appear(dot, at, total);
  }
  const body = gridRobot();
  const dot = positionDot();
  body.append(dot);
  svg.append(body);
  play(body, keyframes, total);
  appear(dot, 0.1, total);
  svg.append(label(`${round(x)}, ${round(y)}, ${round(facing)}°`));
}

function navLine(svg: SVGSVGElement, axis: 'X' | 'Y', at: number): void {
  grid(svg);
  const total = 3800;
  const across = axis === 'X';
  // The line, 20 mm wide on the mat: drawn a little wider to be seen.
  const lineAt = across ? gridX(at) : gridY(at);
  putLines(
    svg,
    across
      ? straightLine(lineAt - 2, GRID.y, 4, GRID.height, 1.5)
      : straightLine(GRID.x, lineAt - 2, GRID.width, 4, 1.5),
  );
  // The robot drives across it, its sensor at the front. It thinks it has come further than it
  // has: where it thinks the sensor is runs ahead of the sensor, until the line puts it right.
  const ahead = 15 * 1.3 * 0.55;
  const lead = 14;
  const run = 34;
  const middle = across ? gridY(600) : gridX(1200);
  // The sensor's farthest back and ahead: the robot stays on the mat behind it.
  const behind = ahead + 10;
  const low = (way: number) => (across ? GRID.x : GRID.y) + (way > 0 ? behind : 3);
  const high = (way: number) =>
    (across ? GRID.x + GRID.width : GRID.y + GRID.height) - (way > 0 ? 3 : behind);
  // Across the line the way the numbers grow (right for x, up for y), unless the line is too
  // near that edge of the mat to come to it from there.
  const grows = across ? 1 : -1;
  const roomBefore = (way: number) => (way > 0 ? lineAt - low(way) : high(way) - lineAt);
  const way = roomBefore(grows) >= 14 || roomBefore(grows) >= roomBefore(-grows) ? grows : -grows;
  const startSensor = clamp(lineAt - way * run, low(way), high(way));
  // At least as far as the line, even one at the mat's edge.
  const past = clamp(lineAt + way * 0.7 * run, low(way), high(way));
  const endSensor = way > 0 ? Math.max(past, lineAt) : Math.min(past, lineAt);
  const sensorAt = (value: number) => (across ? { x: value, y: middle } : { x: middle, y: value });
  const h = across ? (way > 0 ? 90 : 270) : way > 0 ? 180 : 0;
  const robotAt = (value: number): Pose => {
    const sensor = sensorAt(value);
    return {
      x: sensor.x - (across ? way * ahead : 0),
      y: sensor.y - (across ? 0 : way * ahead),
      h,
    };
  };
  const span = Math.abs(endSensor - startSensor) || 1;
  const crossAt = Math.min(0.76, 0.12 + 0.68 * (Math.abs(lineAt - startSensor) / span));
  const body = gridRobot('front');
  svg.append(gridGhost(robotAt(startSensor)), body);
  play(
    body,
    [
      { transform: transformOf(robotAt(startSensor)), offset: 0 },
      { transform: transformOf(robotAt(startSensor)), offset: 0.12 },
      { transform: transformOf(robotAt(endSensor)), offset: 0.8 },
      { transform: transformOf(robotAt(endSensor)), offset: 1 },
    ],
    total,
  );
  // Its sensor lights as it crosses the line.
  const sensor = body.querySelector('.bh-sensor');
  if (sensor instanceof SVGElement) {
    const lit = COLOURS.YELLOW!;
    play(
      sensor,
      [
        { fill: 'var(--muted)', offset: 0 },
        { fill: 'var(--muted)', offset: crossAt - 0.03 },
        { fill: lit, offset: crossAt - 0.02 },
        { fill: lit, offset: crossAt + 0.08 },
        { fill: 'var(--muted)', offset: crossAt + 0.09 },
        { fill: 'var(--muted)', offset: 1 },
      ],
      total,
    );
  }
  // Where it thinks its sensor is: ahead, until the line puts it back onto the line.
  const thought = (value: number) => {
    const point = sensorAt(value);
    return `translate(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px)`;
  };
  // A faint ring while it is unsure; a dot once the line has put it right.
  const unsure = styled(el('circle', { cx: 0, cy: 0, r: 3.4, fill: 'none' }), {
    stroke: 'var(--warn-text)',
    'stroke-width': '1.4',
    'stroke-dasharray': '2 1.4',
  });
  const sure = positionDot(2.8);
  const belief = el('g', {}, unsure, sure);
  svg.append(belief);
  between(unsure, 0, crossAt + 0.02, total);
  appear(sure, crossAt + 0.02, total);
  play(
    belief,
    [
      { transform: thought(startSensor + way * lead), offset: 0 },
      { transform: thought(startSensor + way * lead), offset: 0.12 },
      { transform: thought(lineAt + way * lead), offset: crossAt },
      { transform: thought(lineAt), offset: crossAt + 0.02 },
      { transform: thought(endSensor), offset: 0.8 },
      { transform: thought(endSensor), offset: 1 },
    ],
    total,
  );
  svg.append(label(`${across ? 'x' : 'y'} = ${round(at)}`));
}

function navWhere(svg: SVGSVGElement, what: 'X' | 'Y' | 'FACING'): void {
  grid(svg);
  const total = 4000;
  const values: number[] = [];
  let poses: Pose[];
  if (what === 'FACING') {
    poses = [0, 30, 60, 90].map((facing) => matPose(1200, 600, facing));
    values.push(0, 30, 60, 90);
  } else if (what === 'X') {
    poses = [300, 600, 900, 1200, 1500].map((x) => matPose(x, 600, 0));
    values.push(300, 600, 900, 1200, 1500);
  } else {
    poses = [150, 400, 650, 900].map((y) => matPose(1200, y, 90));
    values.push(150, 400, 650, 900);
  }
  const keyframes = journey(poses, 0.12, 0.8);
  const body = gridRobot();
  body.append(positionDot());
  const first = poses[0]!;
  svg.append(gridGhost(first));
  // Where it is along the axis the block asks for, marked on that edge of the mat.
  if (what !== 'FACING') {
    const marker = el(
      'g',
      {},
      styled(
        el('line', {
          x1: 0,
          y1: 0,
          x2: what === 'X' ? 0 : -(first.x - GRID.x),
          y2: what === 'X' ? GRID.y + GRID.height - first.y : 0,
        }),
        { stroke: 'var(--warn-text)', 'stroke-width': '1.2', 'stroke-dasharray': '2 2' },
      ),
    );
    svg.append(marker);
    play(
      marker,
      keyframes.map((frame) => ({
        ...frame,
        transform: String(frame.transform).replace(/rotate\([^)]*\)/, ''),
      })),
      total,
    );
  }
  svg.append(body);
  play(body, keyframes, total);
  // The number it gives, changing as the robot moves.
  const name = what === 'X' ? 'x' : what === 'Y' ? 'y' : '';
  values.forEach((value, index) => {
    const text = label(what === 'FACING' ? `${value}°` : `${name} ${value}`);
    svg.append(text);
    const from = index === 0 ? 0 : Number(keyframes[index + 1]!.offset);
    const to = index === values.length - 1 ? 1 : Number(keyframes[index + 2]!.offset);
    if (index === values.length - 1) appear(text, from, total);
    else between(text, from, to, total);
  });
}

function navDriveTo(svg: SVGSVGElement, x: number, y: number): void {
  grid(svg);
  const total = 4000;
  const tx = clamp(x, 0, MAT_MM.width);
  const ty = clamp(y, 0, MAT_MM.height);
  const starts: readonly (readonly [number, number])[] = [
    [300, 900],
    [300, 300],
    [2100, 900],
    [2100, 300],
  ];
  const distanceTo = ([sx, sy]: readonly [number, number]) => Math.hypot(tx - sx, ty - sy);
  const [sx, sy] =
    starts.find((start) => distanceTo(start) >= 700) ??
    starts.reduce((best, next) => (distanceTo(next) > distanceTo(best) ? next : best));
  const bearing = Math.atan2(ty - sy, tx - sx) / DEG;
  // Facing along the mat, a good way from the place, so that it is seen to turn first.
  const facing = Math.round((bearing + 70) / 90) * 90;
  let turn = bearing - facing;
  while (turn > 180) turn -= 360;
  while (turn <= -180) turn += 360;
  const start = matPose(sx, sy, facing);
  const facingIt = matPose(sx, sy, facing + turn);
  const end = matPose(tx, ty, facing + turn);
  const target = { x: gridX(tx), y: gridY(ty) };
  svg.append(
    el('line', { x1: start.x, y1: start.y, x2: target.x, y2: target.y, class: 'bh-track' }),
    styled(el('circle', { cx: target.x, cy: target.y, r: 5.5, fill: 'none' }), {
      stroke: 'var(--error-text)',
      'stroke-width': '1.6',
    }),
    styled(
      el('path', {
        d: `M${target.x - 8} ${target.y} H${target.x + 8} M${target.x} ${target.y - 8} V${target.y + 8}`,
        fill: 'none',
      }),
      { stroke: 'var(--error-text)', 'stroke-width': '1.4' },
    ),
    gridGhost(start),
  );
  const body = gridRobot();
  svg.append(body);
  play(
    body,
    [
      { transform: transformOf(start), offset: 0 },
      { transform: transformOf(start), offset: 0.12 },
      { transform: transformOf(facingIt), offset: 0.34, easing: 'ease-in-out' },
      { transform: transformOf(facingIt), offset: 0.4 },
      { transform: transformOf(end), offset: 0.8, easing: 'ease-in-out' },
      { transform: transformOf(end), offset: 1 },
    ],
    total,
  );
  svg.append(label(`${round(x)}, ${round(y)}`));
}

function navFace(svg: SVGSVGElement, facing: number): void {
  grid(svg);
  const total = 3200;
  const centre = { x: gridX(1200), y: gridY(600) };
  // From facing right, or up when it is to face (nearly) right; the shorter way round.
  const near = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
  const from = near(facing, 0) >= 60 ? 0 : 90;
  let turn = facing - from;
  while (turn > 180) turn -= 360;
  while (turn <= -180) turn += 360;
  // The way to face: a dashed ray with an arrow.
  const reach = 34;
  const ex = centre.x + reach * Math.cos(facing * DEG);
  const ey = centre.y - reach * Math.sin(facing * DEG);
  svg.append(
    el('line', { x1: centre.x, y1: centre.y, x2: ex, y2: ey, class: 'bh-track' }),
    head(ex, ey, -facing),
    gridGhost({ ...centre, h: headingOf(from) }),
  );
  const body = gridRobot();
  svg.append(body);
  play(
    body,
    [
      { transform: pose(centre.x, centre.y, headingOf(from)), offset: 0 },
      { transform: pose(centre.x, centre.y, headingOf(from)), offset: 0.15, easing: 'ease-in-out' },
      { transform: pose(centre.x, centre.y, headingOf(from + turn)), offset: 0.65 },
      { transform: pose(centre.x, centre.y, headingOf(from + turn)), offset: 1 },
    ],
    total,
  );
  svg.append(label(`${round(facing)}°`));
}

function draw(svg: SVGSVGElement, scene: MovementScene): void {
  switch (scene.kind) {
    case 'lineSet':
      lineSet(svg, scene.onLine, scene.onMat);
      break;
    case 'followEdge':
      followEdge(svg, scene.edge, scene.mm);
      break;
    case 'followBetween':
      followBetween(svg, scene.mm);
      break;
    case 'lineUp':
      lineUp(svg, scene.backward);
      break;
    case 'squareWall':
      squareWall(svg, scene.backward, scene.seconds);
      break;
    case 'stalled':
      stalled(svg);
      break;
    case 'steer':
      steer(svg, scene.steering);
      break;
    case 'stop':
      stop(svg);
      break;
    case 'speed':
      speed(svg, scene.percent);
      break;
    case 'motors':
      motors(svg, scene.left, scene.right);
      break;
    case 'wheels':
      wheels(svg, scene.wheel, scene.track);
      break;
    case 'navStart':
      navStart(svg, scene.x, scene.y, scene.facing);
      break;
    case 'navLine':
      navLine(svg, scene.axis, scene.at);
      break;
    case 'navWhere':
      navWhere(svg, scene.what);
      break;
    case 'navDriveTo':
      navDriveTo(svg, scene.x, scene.y);
      break;
    case 'navFace':
      navFace(svg, scene.facing);
      break;
  }
}

export const MOVEMENT: SceneGroup<MovementScene> = {
  name: 'movement',
  types: TYPES,
  pick,
  draw,
};
