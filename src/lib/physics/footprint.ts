/**
 * What a solid thing on the mat covers, seen from above (ADR 0020, step 13a): a box turned by
 * some angle, or a disc (a cylinder or a ball standing on the mat). MAT frame, millimetres:
 * origin at the mat's bottom-left corner, +x right, +y up, angles counter-clockwise.
 *
 * The robot meets these in two dimensions, like the mat's walls (../sim/engine.ts): a contact
 * says how deep the robot's outline is in a footprint, which way it must move to come out, and
 * whether it touches a flat face it can square up against.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Footprint {
  /** Its centre. */
  readonly cx: number;
  readonly cy: number;
  /** Half its size along its own x (its length) and y (its width), mm. */
  readonly halfL: number;
  readonly halfW: number;
  /** How far it is turned from the mat's +x, degrees, counter-clockwise. */
  readonly turnDeg: number;
  /** A disc of radius `halfL` (a cylinder or a ball) instead of a box. */
  readonly round: boolean;
}

/** An axis-aligned rectangle with (x, y) its bottom-left corner, as a mat's areas are. */
export interface RectLike {
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
}

export const footprintOfRect = (rect: RectLike): Footprint => ({
  cx: rect.xMm + rect.widthMm / 2,
  cy: rect.yMm + rect.heightMm / 2,
  halfL: rect.widthMm / 2,
  halfW: rect.heightMm / 2,
  turnDeg: 0,
  round: false,
});

const RAD = Math.PI / 180;

/** A point in the footprint's own frame (its centre, its turn). */
function local(f: Footprint, p: Point): Point {
  const a = -f.turnDeg * RAD;
  const dx = p.x - f.cx;
  const dy = p.y - f.cy;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
}

export function insideFootprint(f: Footprint, p: Point): boolean {
  const q = local(f, p);
  if (f.round) return q.x * q.x + q.y * q.y <= f.halfL * f.halfL;
  return Math.abs(q.x) <= f.halfL && Math.abs(q.y) <= f.halfW;
}

/**
 * How far along a ray from `from` (direction `dx`, `dy`, a unit vector) it enters the footprint,
 * mm; `null` when it misses. 0 when `from` is inside.
 */
export function rayEntry(f: Footprint, from: Point, dx: number, dy: number): number | null {
  const o = local(f, from);
  const a = -f.turnDeg * RAD;
  const d = { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
  if (f.round) {
    const r = f.halfL;
    const b = o.x * d.x + o.y * d.y;
    const c = o.x * o.x + o.y * o.y - r * r;
    if (c <= 0) return 0;
    const disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    return t >= 0 ? t : null;
  }
  let t0 = 0;
  let t1 = Number.POSITIVE_INFINITY;
  for (const [p, v, h] of [
    [o.x, d.x, f.halfL],
    [o.y, d.y, f.halfW],
  ] as const) {
    if (Math.abs(v) < 1e-12) {
      if (p < -h || p > h) return null;
    } else {
      const ta = (-h - p) / v;
      const tb = (h - p) / v;
      t0 = Math.max(t0, Math.min(ta, tb));
      t1 = Math.min(t1, Math.max(ta, tb));
    }
  }
  return t0 <= t1 ? t0 : null;
}

/** The robot's outline on the mat: its rectangle in the ROBOT frame, placed at a pose. */
export interface PlacedBox {
  readonly x: number;
  readonly y: number;
  /** MAT frame, degrees. */
  readonly headingDeg: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface Contact {
  /** Where they touch. */
  readonly point: Point;
  /** The way the robot must move to come out (a unit vector, away from the footprint). */
  readonly normal: Point;
  /** How far it is in, mm. */
  readonly depth: number;
  /** The robot touches a flat face of a box, so it can square up against it. */
  readonly face: boolean;
}

function boxCorners(b: PlacedBox): Point[] {
  const a = b.headingDeg * RAD;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    [b.minX, b.minY],
    [b.maxX, b.minY],
    [b.maxX, b.maxY],
    [b.minX, b.maxY],
  ].map(([x, y]) => ({ x: b.x + x! * c - y! * s, y: b.y + x! * s + y! * c }));
}

function footprintCorners(f: Footprint): Point[] {
  const a = f.turnDeg * RAD;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    [-f.halfL, -f.halfW],
    [f.halfL, -f.halfW],
    [f.halfL, f.halfW],
    [-f.halfL, f.halfW],
  ].map(([x, y]) => ({ x: f.cx + x! * c - y! * s, y: f.cy + x! * s + y! * c }));
}

const dot = (p: Point, n: Point) => p.x * n.x + p.y * n.y;

/**
 * Where the robot's outline overlaps a footprint, by the separating axis test (for a disc, its
 * nearest point on the outline); `null` when they do not overlap.
 */
export function contactWith(robot: PlacedBox, f: Footprint): Contact | null {
  const ra = robot.headingDeg * RAD;
  // Far apart: the circles round the two cannot meet, so neither can they. The full test runs
  // every step against every object (and, with two robots, the other robot), so this saves most of
  // it; the answer is the same.
  {
    const hx = (robot.maxX - robot.minX) / 2;
    const hy = (robot.maxY - robot.minY) / 2;
    const mx = (robot.minX + robot.maxX) / 2;
    const my = (robot.minY + robot.maxY) / 2;
    const bx = robot.x + mx * Math.cos(ra) - my * Math.sin(ra);
    const by = robot.y + mx * Math.sin(ra) + my * Math.cos(ra);
    const reach = Math.hypot(hx, hy) + (f.round ? f.halfL : Math.hypot(f.halfL, f.halfW));
    if (Math.hypot(bx - f.cx, by - f.cy) > reach + 1e-9) return null;
  }
  const corners = boxCorners(robot);
  const robotAxes = [
    { x: Math.cos(ra), y: Math.sin(ra) },
    { x: -Math.sin(ra), y: Math.cos(ra) },
  ];
  const centre = {
    x: corners.reduce((sum, p) => sum + p.x, 0) / 4,
    y: corners.reduce((sum, p) => sum + p.y, 0) / 4,
  };
  if (f.round) {
    // The disc's centre in the robot's frame, the nearest point of the outline to it.
    const q = {
      x: dot({ x: f.cx - robot.x, y: f.cy - robot.y }, robotAxes[0]!),
      y: dot({ x: f.cx - robot.x, y: f.cy - robot.y }, robotAxes[1]!),
    };
    const inside = q.x > robot.minX && q.x < robot.maxX && q.y > robot.minY && q.y < robot.maxY;
    let near: Point;
    if (inside) {
      // The disc's centre is inside the outline: out through the nearest side.
      const sides = [
        { d: q.x - robot.minX, p: { x: robot.minX, y: q.y } },
        { d: robot.maxX - q.x, p: { x: robot.maxX, y: q.y } },
        { d: q.y - robot.minY, p: { x: q.x, y: robot.minY } },
        { d: robot.maxY - q.y, p: { x: q.x, y: robot.maxY } },
      ].sort((m, n) => m.d - n.d);
      near = sides[0]!.p;
    } else {
      near = {
        x: Math.max(robot.minX, Math.min(robot.maxX, q.x)),
        y: Math.max(robot.minY, Math.min(robot.maxY, q.y)),
      };
    }
    const toMat = (p: Point) => ({
      x: robot.x + p.x * robotAxes[0]!.x + p.y * robotAxes[1]!.x,
      y: robot.y + p.x * robotAxes[0]!.y + p.y * robotAxes[1]!.y,
    });
    const point = toMat(near);
    const vx = point.x - f.cx;
    const vy = point.y - f.cy;
    const distance = Math.hypot(vx, vy);
    if (!inside && distance >= f.halfL) return null;
    // Out of the disc: away from its centre, or (centre inside) the way the robot's side faces.
    const away = inside
      ? { x: centre.x - f.cx, y: centre.y - f.cy }
      : { x: vx / (distance || 1), y: vy / (distance || 1) };
    const length = Math.hypot(away.x, away.y) || 1;
    return {
      point,
      normal: { x: away.x / length, y: away.y / length },
      depth: inside ? f.halfL + distance : f.halfL - distance,
      face: false,
    };
  }
  const fa = f.turnDeg * RAD;
  const footAxes = [
    { x: Math.cos(fa), y: Math.sin(fa) },
    { x: -Math.sin(fa), y: Math.cos(fa) },
  ];
  const fc = footprintCorners(f);
  let best: { depth: number; axis: Point; footprintFace: boolean } | null = null;
  // The footprint's axes first: when the robot lies square to a face, the two tie, and the face
  // is the one to square up on.
  for (const [axis, footprintFace] of [
    ...footAxes.map((axis) => [axis, true] as const),
    ...robotAxes.map((axis) => [axis, false] as const),
  ]) {
    const pr = corners.map((p) => dot(p, axis));
    const pf = fc.map((p) => dot(p, axis));
    const overlap = Math.min(Math.max(...pr) - Math.min(...pf), Math.max(...pf) - Math.min(...pr));
    if (overlap <= 0) return null;
    if (!best || overlap < best.depth - 1e-9) best = { depth: overlap, axis, footprintFace };
  }
  if (!best) return null;
  // Point the normal from the footprint to the robot.
  const towards = dot({ x: centre.x - f.cx, y: centre.y - f.cy }, best.axis) >= 0 ? 1 : -1;
  const normal = { x: best.axis.x * towards, y: best.axis.y * towards };
  // The contact point: the robot's corner deepest in the footprint's face, or the footprint's
  // corner deepest in the robot's side.
  const point = best.footprintFace
    ? corners.reduce((m, p) => (dot(p, normal) < dot(m, normal) ? p : m))
    : fc.reduce((m, p) => (dot(p, normal) > dot(m, normal) ? p : m));
  return { point, normal, depth: best.depth, face: best.footprintFace };
}
