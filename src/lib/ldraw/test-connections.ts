/**
 * A Technic connection check for the tests (ADR 0020, the example claw robot): which axles and
 * pins of a model pass through which parts' holes, read from the LDraw library's own files.
 *
 * - A part's holes are the hole primitives its file uses (LDraw's `p/` folder, followed through
 *   its sub-parts): an axle hole (`axlehol*`, `axl?hol*`, `axl?hole`, `axleho1?`) holds an axle so
 *   it turns with the part; a round hole (`beamhole`, `beamhol2`, `connhole`, `connhol2`,
 *   `connhol3`, and the `peghole` faces at each end of one) lets it turn.
 * - The axles and pins are known by name. LDraw draws them along their own X axis, centred on
 *   their origin; the axle pin 43093 is its axle on −X and its pin on +X (its file).
 * - Gears are known by their number of teeth, and mesh when their centres are 1.25 LDU apart for
 *   each tooth of the two (LEGO's gears: a 24-tooth gear's radius is 1.5 studs of 20 LDU).
 *
 * It reads holes only. Studs, and whether two parts merely touch, are not looked at.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LdrawModel, Mat3, Vec3 } from './model';

const LIBRARY = join(process.cwd(), 'third_party', 'ldraw', 'library');

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec3) => scale(a, 1 / length(a));
const apply = (m: Mat3, v: Vec3): Vec3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];
const multiply = (a: Mat3, b: Mat3): Mat3 => {
  const out: number[] = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      out.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!);
    }
  }
  return out as unknown as Mat3;
};
const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** A hole or a shaft: the segment of its axis from `a` to `b`. */
interface Segment {
  readonly a: Vec3;
  readonly b: Vec3;
}
export interface Hole extends Segment {
  readonly kind: 'axle' | 'round';
}

const AXLE_HOLE =
  /^(axlehol[2-79]|axleho1[02]|axlehole|axl[2-5]hol[2-9]|axl[2-5]ho10|axl[2-5]hole)\.dat$/;
/** Round holes drawn whole: their axis from −10 to 10 LDU of the primitive's Y, or −5 to 5. */
const ROUND_HOLE: Readonly<Record<string, number>> = {
  'beamhole.dat': 10,
  'connhole.dat': 10,
  'connhol2.dat': 10,
  'connhol3.dat': 10,
  'beamhol2.dat': 5,
};
/** Primitives that are surfaces, not holes: not followed. */
const SURFACE =
  /^(npeghol|peghole\d|[1-9]+-[0-9]+|48\/|8\/|rect|box|edge|ring|disc|ndis|cyl|con\d)/;

function libraryFile(name: string): string | null {
  const path = name.toLowerCase().replaceAll('\\', '/');
  for (const folder of ['parts', 'p']) {
    const file = join(LIBRARY, folder, path);
    if (existsSync(file)) return file;
  }
  return null;
}

const holeCache = new Map<string, readonly Hole[]>();

/** A part's holes in its own frame, from the library's files. */
export function partHoles(part: string): readonly Hole[] {
  const cached = holeCache.get(part);
  if (cached) return cached;
  const holes: Hole[] = [];
  const faces: { at: Vec3; into: Vec3 }[] = [];
  const walk = (name: string, m: Mat3, t: Vec3, depth: number) => {
    const file = libraryFile(name);
    if (!file || depth > 10) return;
    for (const line of readFileSync(file, 'latin1').split(/\r?\n/)) {
      const k = line.trim().split(/\s+/);
      if (k[0] !== '1' || k.length < 15) continue;
      const placed = k.slice(14).join(' ');
      const base = placed.toLowerCase().replaceAll('\\', '/').split('/').pop()!;
      const n = k.slice(2, 14).map(Number);
      const at = add(apply(m, [n[0]!, n[1]!, n[2]!]), t);
      const turn = multiply(m, n.slice(3) as unknown as Mat3);
      const onAxis = (y: number) => add(at, apply(turn, [0, y, 0]));
      const round = ROUND_HOLE[base];
      if (AXLE_HOLE.test(base)) holes.push({ kind: 'axle', a: onAxis(0), b: onAxis(1) });
      else if (round) holes.push({ kind: 'round', a: onAxis(-round), b: onAxis(round) });
      else if (base === 'peghole.dat') faces.push({ at, into: unit(sub(onAxis(1), at)) });
      else if (!SURFACE.test(base) && !placed.startsWith('48')) walk(placed, turn, at, depth + 1);
    }
  };
  walk(`${part}.dat`, IDENTITY, [0, 0, 0], 0);
  // A peg hole's two end faces make one round hole, at most a stud deep.
  const used = new Set<number>();
  faces.forEach((face, i) => {
    if (used.has(i) || holes.some((h) => lineDistance(face.at, h) < 1 && alongness(face.at, h))) {
      return;
    }
    const j = faces.findIndex((other, jj) => {
      if (jj === i || used.has(jj) || dot(other.into, face.into) > -0.99) return false;
      const d = sub(other.at, face.at);
      const along = dot(d, face.into);
      return along > 0 && along <= 20.5 && length(sub(d, scale(face.into, along))) < 0.5;
    });
    used.add(i);
    if (j >= 0) used.add(j);
    const end = j >= 0 ? faces[j]!.at : add(face.at, scale(face.into, 10));
    holes.push({ kind: 'round', a: face.at, b: end });
  });
  holeCache.set(part, holes);
  return holes;
}

function lineDistance(p: Vec3, s: Segment): number {
  const d = unit(sub(s.b, s.a));
  const v = sub(p, s.a);
  return length(sub(v, scale(d, dot(v, d))));
}
function alongness(p: Vec3, s: Segment): boolean {
  const d = sub(s.b, s.a);
  const t = dot(sub(p, s.a), d) / dot(d, d);
  return t >= -0.01 && t <= 1.01;
}

/** Axles by their half length (LDU), pins too. */
const AXLES: Readonly<Record<string, number>> = {
  '3704': 20,
  '32062': 20,
  '4519': 30,
  '3705': 40,
  '32073': 50,
  '3706': 60,
  '44294': 70,
  '3707': 80,
  '3737': 100,
  '3708': 120,
};
const PINS: Readonly<Record<string, number>> = { '3673': 20, '2780': 20, '6558': 30 };
/** Gears by their number of teeth; their axle hole is along their Z. */
export const GEAR_TEETH: Readonly<Record<string, number>> = {
  '3648': 24,
  '3648b': 24,
  '4019': 16,
  '94925': 16,
};

export interface Shaft extends Segment {
  readonly kind: 'axle' | 'pin';
}
function shafts(part: string): Shaft[] {
  const axle = AXLES[part];
  if (axle) return [{ kind: 'axle', a: [-axle, 0, 0], b: [axle, 0, 0] }];
  const pin = PINS[part];
  if (pin) return [{ kind: 'pin', a: [-pin, 0, 0], b: [pin, 0, 0] }];
  if (part === '43093') {
    return [
      { kind: 'axle', a: [-20, 0, 0], b: [0, 0, 0] },
      { kind: 'pin', a: [0, 0, 0], b: [20, 0, 0] },
    ];
  }
  return [];
}

/** A part a shaft passes through, and how. */
export interface Through {
  /** The part's index in the model's parts. */
  readonly part: number;
  readonly name: string;
  /** `locked`: an axle in an axle hole; `turns`: an axle in a round hole; `pin`: a pin in one. */
  readonly how: 'locked' | 'turns' | 'pin' | 'pin in an axle hole';
  /** How far along the shaft, LDU from its −X end. */
  readonly from: number;
  readonly to: number;
}
export interface ShaftConnections {
  readonly part: number;
  readonly name: string;
  readonly kind: 'axle' | 'pin';
  readonly through: readonly Through[];
}

const world = (m: Mat3, t: Vec3, v: Vec3) => add(apply(m, v), t);

/** Every axle and pin of the model, with the parts it passes through (3 LDU or more). */
export function shaftConnections(model: LdrawModel): ShaftConnections[] {
  const holes = model.parts.flatMap((part, index) =>
    partHoles(part.name).map((hole) => ({
      index,
      name: part.name,
      kind: hole.kind,
      a: world(part.m, part.t, hole.a),
      b: world(part.m, part.t, hole.b),
    })),
  );
  return model.parts.flatMap((part, index) =>
    shafts(part.name).map((shaft) => {
      const a = world(part.m, part.t, shaft.a);
      const b = world(part.m, part.t, shaft.b);
      const d = unit(sub(b, a));
      const long = length(sub(b, a));
      const found = new Map<number, Through>();
      for (const hole of holes) {
        if (hole.index === index) continue;
        if (Math.abs(dot(d, unit(sub(hole.b, hole.a)))) < 0.999) continue;
        if (lineDistance(hole.a, { a, b }) > 1) continue;
        const ta = dot(sub(hole.a, a), d);
        const tb = dot(sub(hole.b, a), d);
        const from = Math.max(0, Math.min(ta, tb));
        const to = Math.min(long, Math.max(ta, tb));
        if (to - from < 3) continue;
        const how =
          shaft.kind === 'axle'
            ? hole.kind === 'axle'
              ? 'locked'
              : 'turns'
            : hole.kind === 'axle'
              ? 'pin in an axle hole'
              : 'pin';
        const was = found.get(hole.index);
        const locked = was?.how === 'locked' || how === 'locked';
        found.set(hole.index, {
          part: hole.index,
          name: hole.name,
          how: locked && shaft.kind === 'axle' ? 'locked' : how,
          from: Math.min(was?.from ?? from, from),
          to: Math.max(was?.to ?? to, to),
        });
      }
      return {
        part: index,
        name: part.name,
        kind: shaft.kind,
        through: [...found.values()].sort((x, y) => x.from - y.from),
      };
    }),
  );
}

/** Two gears' centres: how far apart across their axles, and how far along them. */
export function gearSpacing(
  model: LdrawModel,
  i: number,
  j: number,
): { across: number; along: number; mesh: number } {
  const p = model.parts[i]!;
  const q = model.parts[j]!;
  const axis = unit(apply(p.m, [0, 0, 1]));
  const d = sub(q.t, p.t);
  const along = dot(d, axis);
  return {
    across: length(sub(d, scale(axis, along))),
    along,
    mesh: 1.25 * (GEAR_TEETH[p.name]! + GEAR_TEETH[q.name]!),
  };
}
