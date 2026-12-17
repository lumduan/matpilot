/**
 * The moving parts of a robot made from a LEGO model (ADR 0020, step 13c): a submodel, with its
 * origin on the axle it turns about (D4), turned by a motor through a gear ratio. Here: which
 * submodels a model has, and each moving part's boxes and axle in the ROBOT frame (x forward,
 * y left, z up from the floor, mm), for the physics (../physics/world.ts); and the boxes of
 * everything else, the robot's body.
 *
 * A part's box is its size from the size table (./parts.ts) placed as the model places it (D5:
 * a box for each part); a bent beam in `BEAM_ARMS` is a box along each arm. The axle is the
 * submodel's origin, and its direction one of the submodel's own axes: a right-handed turn about
 * it is a positive angle.
 */
import type { PortName } from '../blocks/pybricks';
import type { LdrawModel, Mat3, Vec3 } from './model';
import { partBox, type BoxTable } from './parts';
import type { ModelRobot } from './robot-from-model';

export type PartAxis = 'x' | 'y' | 'z';

/** A moving part, as the robot keeps it (its profile, ../robots/profile.ts). */
export interface MovingPart {
  /** The submodel's file name, as the model writes it. */
  readonly submodel: string;
  /** The motor that turns it. */
  readonly port: PortName;
  /** The submodel's own axis it turns about. */
  readonly axis: PartAxis;
  /** How far it turns for each degree of the motor (−1: a meshed gear the same size). */
  readonly ratio: number;
}

/** A box in the ROBOT frame: its centre, half its size along its own axes, and those axes. */
export interface RobotBox {
  readonly centre: Vec3;
  readonly half: Vec3;
  /** Its own x, y and z axes in the ROBOT frame, unit vectors. */
  readonly axes: readonly [Vec3, Vec3, Vec3];
}

/** A moving part for the physics: what turns, about what, by which motor. */
export interface MovingGeometry {
  readonly name: string;
  readonly port: PortName;
  readonly ratio: number;
  /** A point on its axle, and the axle's direction (a unit vector), ROBOT frame. */
  readonly point: Vec3;
  readonly direction: Vec3;
  /** Its parts' boxes as the model stands (the motor at 0). */
  readonly boxes: readonly RobotBox[];
}

const LDU_MM = 0.4;
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const apply = (m: Mat3, v: Vec3): Vec3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];
const length = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);

/** The submodels a model places, each name once, in the order they are met. */
export function submodelNames(model: LdrawModel): string[] {
  return [...new Set((model.placed ?? []).map((each) => each.name))];
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** LDraw (the model's frame, LDU) to the ROBOT frame (mm), and the same for directions. */
function toRobot(frame: ModelRobot['frame']) {
  const { origin, forward, left, up, floor } = frame;
  const point = (p: Vec3): Vec3 => {
    const d = sub(p, origin);
    return [dot(d, forward) * LDU_MM, dot(d, left) * LDU_MM, (dot(d, up) + floor) * LDU_MM];
  };
  const direction = (v: Vec3): Vec3 => [dot(v, forward), dot(v, left), dot(v, up)];
  return { point, direction };
}

/**
 * Bent beams as a box along each arm, in the part's frame (LDU), not one box round the bend: an
 * L-shaped beam's one box fills the corner between its arms, which is where a claw's finger holds
 * what it grips. D5 leaves "convex pieces for L-shaped parts" for later; the example claw's
 * fingers are L-shaped beams from the SPIKE Prime set since 2026-12-17, so the one it uses is
 * here. claw-build.test.ts checks each arm against the part's holes in the LDraw library and its
 * box in the size table.
 */
export const BEAM_ARMS: Readonly<Record<string, readonly { min: Vec3; max: Vec3 }[]>> = {
  // Technic Beam 3 x 5 Bent 90: its long arm along Z through the holes at z = 0 to 80, its short
  // arm along X through the holes at x = 0 to 40, z = 80.
  '32526': [
    { min: [-9, -10, -9], max: [9, 10, 89] },
    { min: [-9, -10, 71], max: [49, 10, 89] },
  ],
};

function boxesOf(
  part: LdrawModel['parts'][number],
  table: BoxTable,
  robot: ReturnType<typeof toRobot>,
): RobotBox[] {
  const whole = partBox(part.name, table);
  if (!whole) return [];
  return (BEAM_ARMS[part.name] ?? [whole]).map((box) => boxOf(box, part, robot));
}

function boxOf(
  box: { readonly min: Vec3; readonly max: Vec3 },
  part: LdrawModel['parts'][number],
  robot: ReturnType<typeof toRobot>,
): RobotBox {
  const centre: Vec3 = [
    (box.min[0] + box.max[0]) / 2,
    (box.min[1] + box.max[1]) / 2,
    (box.min[2] + box.max[2]) / 2,
  ];
  const at = robot.point([
    apply(part.m, centre)[0] + part.t[0],
    apply(part.m, centre)[1] + part.t[1],
    apply(part.m, centre)[2] + part.t[2],
  ]);
  // The part's own axes in the ROBOT frame; a scaled part (LDraw allows it) scales its box.
  const axes = ([0, 1, 2] as const).map((i) => {
    const e: Vec3 = [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0];
    return robot.direction(apply(part.m, e));
  }) as [Vec3, Vec3, Vec3];
  const scale = axes.map(length);
  const unit = axes.map((v, i) => [
    v[0] / (scale[i] || 1),
    v[1] / (scale[i] || 1),
    v[2] / (scale[i] || 1),
  ]) as unknown as [Vec3, Vec3, Vec3];
  const half: Vec3 = [
    ((box.max[0] - box.min[0]) / 2) * scale[0]! * LDU_MM,
    ((box.max[1] - box.min[1]) / 2) * scale[1]! * LDU_MM,
    ((box.max[2] - box.min[2]) / 2) * scale[2]! * LDU_MM,
  ];
  return { centre: at, half, axes: unit };
}

/**
 * Each moving part's geometry, one for each place its submodel is placed; and the boxes of the
 * parts that do not move. A submodel inside a moving one moves with the outer one (one level:
 * moving parts on moving parts come later).
 */
export function movingGeometry(
  model: LdrawModel,
  frame: ModelRobot['frame'],
  table: BoxTable,
  moving: readonly MovingPart[],
): { readonly parts: MovingGeometry[]; readonly body: RobotBox[] } {
  const robot = toRobot(frame);
  const taken = new Set<number>();
  const parts: MovingGeometry[] = [];
  for (const placed of model.placed ?? []) {
    const setting = moving.find((each) => sameName(each.submodel, placed.name));
    if (!setting) continue;
    // Not inside another moving part already taken.
    if (taken.has(placed.first) && placed.end > placed.first) continue;
    const boxes: RobotBox[] = [];
    for (let i = placed.first; i < placed.end; i += 1) {
      taken.add(i);
      boxes.push(...boxesOf(model.parts[i]!, table, robot));
    }
    const e: Vec3 = [
      setting.axis === 'x' ? 1 : 0,
      setting.axis === 'y' ? 1 : 0,
      setting.axis === 'z' ? 1 : 0,
    ];
    const direction = robot.direction(apply(placed.m, e));
    const norm = length(direction) || 1;
    parts.push({
      name: placed.name,
      port: setting.port,
      ratio: setting.ratio,
      point: robot.point(placed.t),
      direction: [direction[0] / norm, direction[1] / norm, direction[2] / norm],
      boxes,
    });
  }
  const body = model.parts.flatMap((part, i) => (taken.has(i) ? [] : boxesOf(part, table, robot)));
  return { parts, body };
}

/** A box seen from above and its height: the smallest rectangle round it, ROBOT frame, mm. */
export interface RobotRect {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function cornersOf(box: RobotBox): Vec3[] {
  const out: Vec3[] = [];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        const [a, b, c] = box.axes;
        out.push([
          box.centre[0] +
            sx * box.half[0] * a[0] +
            sy * box.half[1] * b[0] +
            sz * box.half[2] * c[0],
          box.centre[1] +
            sx * box.half[0] * a[1] +
            sy * box.half[1] * b[1] +
            sz * box.half[2] * c[1],
          box.centre[2] +
            sx * box.half[0] * a[2] +
            sy * box.half[1] * b[2] +
            sz * box.half[2] * c[2],
        ]);
      }
  return out;
}

function rectOf(points: readonly Vec3[]): RobotRect {
  return {
    minX: Math.min(...points.map((p) => p[0])),
    maxX: Math.max(...points.map((p) => p[0])),
    minY: Math.min(...points.map((p) => p[1])),
    maxY: Math.max(...points.map((p) => p[1])),
    minZ: Math.min(...points.map((p) => p[2])),
    maxZ: Math.max(...points.map((p) => p[2])),
  };
}

export const boxRect = (box: RobotBox): RobotRect => rectOf(cornersOf(box));

/** A moving part's boxes as rectangles, turned `angleDeg` about its axle (right-handed). */
export function turnedRects(part: MovingGeometry, angleDeg: number): RobotRect[] {
  const a = (angleDeg * Math.PI) / 180;
  const k = part.direction;
  const c = Math.cos(a);
  const s = Math.sin(a);
  // Rodrigues: v' = v cos a + (k × v) sin a + k (k · v)(1 − cos a), about the axle's point.
  const turn = (p: Vec3): Vec3 => {
    const v: Vec3 = [p[0] - part.point[0], p[1] - part.point[1], p[2] - part.point[2]];
    const kv = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
    const cross: Vec3 = [
      k[1] * v[2] - k[2] * v[1],
      k[2] * v[0] - k[0] * v[2],
      k[0] * v[1] - k[1] * v[0],
    ];
    return [
      part.point[0] + v[0] * c + cross[0] * s + k[0] * kv * (1 - c),
      part.point[1] + v[1] * c + cross[1] * s + k[1] * kv * (1 - c),
      part.point[2] + v[2] * c + cross[2] * s + k[2] * kv * (1 - c),
    ];
  };
  return part.boxes.map((box) => rectOf(cornersOf(box).map(turn)));
}
