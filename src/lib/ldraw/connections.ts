/**
 * How the parts of a LEGO model hold together, read from the holes the LDraw library draws (ADR
 * 0020, the Robots page's axle check, 2026-12-01): which axles and pins pass through which parts'
 * holes, and whether each moving part (a submodel, D4) turns with its axle and is turned by a
 * motor.
 *
 * - A part's holes are the hole primitives its file uses, followed through its sub-parts: an axle
 *   hole (`axlehol*`, `axl?hol*`, `axl?hole`, `axleho1?`) holds an axle so it turns with the part;
 *   a round hole (`beamhole`, `beamhol2`, `connhole`, `connhol2`, `connhol3`, and the `peghole`
 *   faces at each end of one) lets it turn.
 * - A hole inside an angular motor's turning hub (`u9363…`, `u9534…`, ./parts.ts) turns with the
 *   motor.
 * - Axles and pins are known by their numbers; LDraw draws them along their own X axis, centred
 *   on their origin. The axle pin 43093 is its pin on −X and its axle on +X: its file places
 *   `confric4`, the round half, along −X and `axleend20`, the cross half, along +X
 *   (third_party/ldraw/library/parts/43093.dat; connections.test.ts reads it).
 * - Spur gears are known by their number of teeth, and mesh when their centres are 1.25 LDU apart
 *   for each tooth of the two (a 24-tooth gear's radius is 1.5 studs of 20 LDU).
 *
 * Only holes are read: studs, and whether two parts merely touch, are not. A part whose file is
 * not at hand (MatPilot serves the SPIKE Prime and Technic parts' files) is not checked.
 */
import { fileLineName, ldrawLines, type LdrawModel, type Mat3, type Vec3 } from './model';
import type { MovingPart } from './moving';
import { loaderName } from './pack';
import { knownPart, TURNING_HUB } from './parts';
import { STUDIO_NAMES } from './studio';

/** An LDraw file's lines, by the name a file places it with; null when it is not at hand. */
export type FileSource = (name: string) => readonly string[] | null;

/** The files of a model packed for the 3D view (./pack.ts): each one under its loader name. */
export function filesFromPacked(text: string): FileSource {
  const files = new Map<string, string[]>();
  let current: string[] | null = null;
  for (const raw of ldrawLines(text)) {
    const line = raw.trim();
    const fileName = fileLineName(line);
    if (fileName !== null) {
      current = [];
      files.set(fileName.toLowerCase(), current);
      continue;
    }
    current?.push(line);
  }
  return (name) => files.get(loaderName(name).toLowerCase()) ?? null;
}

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
  /** In a motor's turning hub: it turns with the motor. */
  readonly hub: boolean;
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
const SURFACE = /^(npeghol|peghole\d|[1-9]+-[0-9]+|rect|box|edge|ring|disc|ndis|cyl|con\d)/;
/** Axles by their half length (LDU); pins too. */
const AXLES: Readonly<Record<string, number>> = {
  '3704': 20,
  '32062': 20,
  '4519': 30,
  '3705': 40,
  '32073': 50,
  '3706': 60,
  '44294': 70,
  '3707': 80,
  '60485': 90,
  '3737': 100,
  '23948': 110,
  '3708': 120,
};
const PINS: Readonly<Record<string, number>> = { '3673': 20, '2780': 20, '6558': 30 };

/**
 * Gears by their number of teeth; their axle hole is along their Z. The double bevel gears can
 * also mesh at a right angle, which this does not look for.
 */
export const GEAR_TEETH: Readonly<Record<string, number>> = {
  '3647': 8,
  '32270': 12,
  '4019': 16,
  '94925': 16,
  '32269': 20,
  '3648': 24,
  '3648b': 24,
  '46372': 28,
  '32498': 36,
  '3649': 40,
};
const BEVEL = new Set(['32270', '32269', '46372', '32498']);
/** The gears whose axle hole their file draws without a hole primitive. */
const GEAR_AXLE_HOLE: Readonly<Record<string, number>> = { '3648': 5, '3648b': 5 };

export interface Shaft extends Segment {
  readonly kind: 'axle' | 'pin';
}

/** A part a shaft passes through, and how. */
export interface Through {
  /** The part's index in the model's parts. */
  readonly part: number;
  readonly name: string;
  /** `locked`: an axle in an axle hole; `turns`: an axle in a round hole; `pin`: a pin in one. */
  readonly how: 'locked' | 'turns' | 'pin' | 'pin in an axle hole';
  /** In a motor's turning hub. */
  readonly hub: boolean;
  /** How far along the shaft, LDU from its −X end. */
  readonly from: number;
  readonly to: number;
}
export interface ShaftConnections {
  readonly part: number;
  readonly name: string;
  readonly kind: 'axle' | 'pin';
  readonly a: Vec3;
  readonly b: Vec3;
  readonly through: readonly Through[];
}

function lineDistance(p: Vec3, s: Segment): number {
  const d = unit(sub(s.b, s.a));
  const v = sub(p, s.a);
  return length(sub(v, scale(d, dot(v, d))));
}
function along(p: Vec3, s: Segment): boolean {
  const d = sub(s.b, s.a);
  const t = dot(sub(p, s.a), d) / dot(d, d);
  return t >= -0.01 && t <= 1.01;
}
const world = (m: Mat3, t: Vec3, v: Vec3) => add(apply(m, v), t);

/**
 * The most lines read for one part's holes, its subfiles' included. A library part reads at most
 * a few thousand; a file whose subfiles place each other many times over would read without end
 * (a security review, 2026-12-04). Past this, the part's holes are unknown.
 */
export const MAX_HOLE_LINES = 200_000;

/** Reads parts' holes from `source`, each part once. */
export function connectionReader(source: FileSource) {
  const cache = new Map<string, readonly Hole[] | null>();

  /** A part's file by the library's name, or by Studio's name for it (./studio.ts). */
  const partFile = (part: string): readonly string[] | null => {
    const own = source(`${part}.dat`);
    if (own) return own;
    for (const [studio, name] of STUDIO_NAMES) {
      if (name.ldraw === part) {
        const file = source(`${studio}.dat`);
        if (file) return file;
      }
    }
    return null;
  };

  /** A part's holes in its own frame; null when its file is not at hand. */
  const holes = (part: string): readonly Hole[] | null => {
    if (cache.has(part)) return cache.get(part)!;
    const top = partFile(part);
    if (!top) {
      cache.set(part, null);
      return null;
    }
    const found: Hole[] = [];
    const faces: { at: Vec3; into: Vec3; hub: boolean }[] = [];
    let read = 0;
    const walk = (
      lines: readonly string[],
      m: Mat3,
      t: Vec3,
      hub: boolean,
      depth: number,
      path: ReadonlySet<readonly string[]>,
    ) => {
      if (depth > 10) return;
      for (const line of lines) {
        read += 1;
        if (read > MAX_HOLE_LINES) return;
        const k = line.trim().split(/\s+/);
        if (k[0] !== '1' || k.length < 15) continue;
        const placed = k.slice(14).join(' ');
        const base = placed.toLowerCase().replaceAll('\\', '/').split('/').pop()!;
        const n = k.slice(2, 14).map(Number);
        const at = add(apply(m, [n[0]!, n[1]!, n[2]!]), t);
        const turn = multiply(m, n.slice(3) as unknown as Mat3);
        const onAxis = (y: number) => add(at, apply(turn, [0, y, 0]));
        const round = ROUND_HOLE[base];
        if (AXLE_HOLE.test(base)) found.push({ kind: 'axle', a: onAxis(0), b: onAxis(1), hub });
        else if (round) found.push({ kind: 'round', a: onAxis(-round), b: onAxis(round), hub });
        else if (base === 'peghole.dat') faces.push({ at, into: unit(sub(onAxis(1), at)), hub });
        else if (!SURFACE.test(base) && !/^48[\\/]/.test(placed)) {
          const file = source(placed);
          // A file placed inside itself is left out.
          if (file && !path.has(file)) {
            walk(
              file,
              turn,
              at,
              hub || TURNING_HUB.test(base),
              depth + 1,
              new Set([...path, file]),
            );
          }
        }
      }
    };
    walk(top, IDENTITY, [0, 0, 0], false, 0, new Set([top]));
    if (read > MAX_HOLE_LINES) {
      cache.set(part, null);
      return null;
    }
    // A peg hole's two end faces make one round hole, at most a stud deep.
    const used = new Set<number>();
    faces.forEach((face, i) => {
      if (used.has(i) || found.some((h) => lineDistance(face.at, h) < 1 && along(face.at, h))) {
        return;
      }
      const j = faces.findIndex((other, jj) => {
        if (jj === i || used.has(jj) || dot(other.into, face.into) > -0.99) return false;
        const d = sub(other.at, face.at);
        const ahead = dot(d, face.into);
        return ahead > 0 && ahead <= 20.5 && length(sub(d, scale(face.into, ahead))) < 0.5;
      });
      used.add(i);
      if (j >= 0) used.add(j);
      const end = j >= 0 ? faces[j]!.at : add(face.at, scale(face.into, 10));
      found.push({ kind: 'round', a: face.at, b: end, hub: face.hub });
    });
    const gear = GEAR_AXLE_HOLE[part];
    if (gear && !found.some((h) => h.kind === 'axle')) {
      found.push({ kind: 'axle', a: [0, 0, -gear], b: [0, 0, gear], hub: false });
    }
    cache.set(part, found);
    return found;
  };

  /** The part's name as its file gives it, e.g. "Technic Beam 3". */
  const title = (part: string): string => {
    const first = partFile(part)?.find((line) => /^0\s+\S/.test(line.trim()));
    const text = first?.trim().replace(/^0\s+/, '').replace(/^~/, '').replace(/\s+/g, ' ');
    return text && !/^(FILE|Name:)/i.test(text) ? text : part;
  };

  /** Every axle and pin of the model, with the parts it passes through (3 LDU or more). */
  const shafts = (model: LdrawModel): ShaftConnections[] => {
    const all = model.parts.flatMap((part, index) =>
      (holes(part.name) ?? []).map((hole) => ({
        index,
        name: part.name,
        kind: hole.kind,
        hub: hole.hub,
        a: world(part.m, part.t, hole.a),
        b: world(part.m, part.t, hole.b),
      })),
    );
    return model.parts.flatMap((part, index) =>
      shaftsOf(part.name).map((shaft) => {
        const a = world(part.m, part.t, shaft.a);
        const b = world(part.m, part.t, shaft.b);
        const d = unit(sub(b, a));
        const long = length(sub(b, a));
        const found = new Map<number, Through>();
        for (const hole of all) {
          if (hole.index === index) continue;
          if (Math.abs(dot(d, unit(sub(hole.b, hole.a)))) < 0.999) continue;
          if (lineDistance(hole.a, { a, b }) > 1) continue;
          const ta = dot(sub(hole.a, a), d);
          const tb = dot(sub(hole.b, a), d);
          const from = Math.max(0, Math.min(ta, tb));
          const to = Math.min(long, Math.max(ta, tb));
          if (to - from < 3) continue;
          const how: Through['how'] =
            shaft.kind === 'axle'
              ? hole.kind === 'axle'
                ? 'locked'
                : 'turns'
              : hole.kind === 'axle'
                ? 'pin in an axle hole'
                : 'pin';
          const was = found.get(hole.index);
          found.set(hole.index, {
            part: hole.index,
            name: hole.name,
            how: was?.how === 'locked' ? 'locked' : how,
            hub: (was?.hub ?? false) || hole.hub,
            from: Math.min(was?.from ?? from, from),
            to: Math.max(was?.to ?? to, to),
          });
        }
        return {
          part: index,
          name: part.name,
          kind: shaft.kind,
          a,
          b,
          through: [...found.values()].sort((x, y) => x.from - y.from),
        };
      }),
    );
  };

  return { holes, title, shafts };
}

function shaftsOf(part: string): Shaft[] {
  const axle = AXLES[part];
  if (axle) return [{ kind: 'axle', a: [-axle, 0, 0], b: [axle, 0, 0] }];
  const pin = PINS[part];
  if (pin) return [{ kind: 'pin', a: [-pin, 0, 0], b: [pin, 0, 0] }];
  if (part === '43093') {
    return [
      { kind: 'pin', a: [-20, 0, 0], b: [0, 0, 0] },
      { kind: 'axle', a: [0, 0, 0], b: [20, 0, 0] },
    ];
  }
  return [];
}

/** Two gears' centres: how far apart across their axles, and along them; where they would mesh. */
export function gearSpacing(
  model: LdrawModel,
  i: number,
  j: number,
): { across: number; along: number; mesh: number } {
  const p = model.parts[i]!;
  const q = model.parts[j]!;
  const axis = unit(apply(p.m, [0, 0, 1]));
  const d = sub(q.t, p.t);
  const offset = dot(d, axis);
  return {
    across: length(sub(d, scale(axis, offset))),
    along: offset,
    mesh: 1.25 * (GEAR_TEETH[p.name]! + GEAR_TEETH[q.name]!),
  };
}

/** What the check found for one moving part. */
export interface MovingCheck {
  readonly submodel: string;
  /** What would stop it turning as built, in words a child can act on. */
  readonly problems: readonly string[];
  /** Its parts whose holes MatPilot does not have, so they were not checked. */
  readonly unchecked: number;
}

const AXES = { x: 0, y: 1, z: 2 } as const;
const LISTED = 4;
/** Parts that can turn an axle in ways the check does not follow: worms, racks, chains… */
const DRIVE_WORDS = /\b(gear|worm|rack|turntable|differential|chain|pulley|knob wheel)\b/i;
/** How near an axle a part with no holes at hand stops the check saying nothing turns it, LDU. */
const NEAR_LDU = 200;

/**
 * Whether each moving part would turn as built: its parts turn with its axle (or with a motor's
 * turning hub it is pinned to), its axle is not held still by a part that does not turn, and a
 * motor turns it, straight or through spur gears.
 */
export function checkMoving(
  model: LdrawModel,
  moving: readonly MovingPart[],
  source: FileSource,
): MovingCheck[] {
  const reader = connectionReader(source);
  const shafts = reader.shafts(model);
  const label = (index: number) => {
    const name = model.parts[index]!.name;
    return `${reader.title(name)} (${name})`;
  };
  const isMotor = (index: number) => knownPart(model.parts[index]!.name)?.part.kind === 'motor';
  // Each shaft (an axle pin's halves together) and what it passes through.
  const through = new Map<number, Through[]>();
  for (const s of shafts) through.set(s.part, [...(through.get(s.part) ?? []), ...s.through]);
  const axleShafts = shafts.filter((s) => s.kind === 'axle');

  // The axles a motor turns: locked in a turning hub, or by meshing spur gears from one.
  const gearsOn = (axle: ShaftConnections) =>
    axle.through.filter((t) => t.how === 'locked' && GEAR_TEETH[t.name] !== undefined);
  const driven = new Set<number>(
    axleShafts
      .filter((s) => s.through.some((t) => t.how === 'locked' && (t.hub || isMotor(t.part))))
      .map((s) => s.part),
  );
  const gears = model.parts.flatMap((part, i) => (GEAR_TEETH[part.name] ? [i] : []));
  const meshes = (i: number, j: number) => {
    const spacing = gearSpacing(model, i, j);
    const parallel =
      Math.abs(
        dot(unit(apply(model.parts[i]!.m, [0, 0, 1])), unit(apply(model.parts[j]!.m, [0, 0, 1]))),
      ) > 0.999;
    return parallel && Math.abs(spacing.along) < 5 && Math.abs(spacing.across - spacing.mesh) < 1;
  };
  for (let grew = true; grew;) {
    grew = false;
    for (const axle of axleShafts) {
      if (driven.has(axle.part)) continue;
      const turnsIt = gearsOn(axle).some((g) =>
        gears.some(
          (other) =>
            other !== g.part &&
            meshes(g.part, other) &&
            axleShafts.some(
              (o) =>
                driven.has(o.part) && o.through.some((t) => t.part === other && t.how === 'locked'),
            ),
        ),
      );
      if (turnsIt) {
        driven.add(axle.part);
        grew = true;
      }
    }
  }

  return moving.flatMap((setting) => {
    const placed = (model.placed ?? []).find(
      (each) =>
        each.depth === 1 &&
        each.name.trim().toLowerCase() === setting.submodel.trim().toLowerCase(),
    );
    if (!placed) return [];
    const inside = (index: number) => index >= placed.first && index < placed.end;
    const own = Array.from({ length: placed.end - placed.first }, (_, k) => placed.first + k);
    // Axles and pins are known by their numbers; the other parts need their file.
    const unchecked = own.filter(
      (i) =>
        shaftsOf(model.parts[i]!.name).length === 0 && reader.holes(model.parts[i]!.name) === null,
    );
    const problems: string[] = [];
    const origin = placed.t;
    const column = AXES[setting.axis];
    const axis = unit([placed.m[column]!, placed.m[3 + column]!, placed.m[6 + column]!]);
    // Its axle: one through its origin along the axis it turns about, its own first.
    const onLine = axleShafts.filter(
      (s) => Math.abs(dot(unit(sub(s.b, s.a)), axis)) > 0.999 && lineDistance(origin, s) < 1,
    );
    const main = onLine.find((s) => inside(s.part)) ?? onLine[0];

    // What turns: its axle, and parts pinned twice or locked to a motor's turning hub.
    const turning = new Set<number>();
    if (main) turning.add(main.part);
    for (const i of own) {
      const toHub = [...through].filter(
        ([, list]) => list.some((t) => t.part === i) && list.some((t) => t.hub && isMotor(t.part)),
      );
      const lockedToHub = toHub.some(
        ([, list]) =>
          list.some((t) => t.part === i && t.how === 'locked') &&
          list.some((t) => t.hub && t.how === 'locked'),
      );
      if (toHub.length >= 2 || lockedToHub) turning.add(i);
    }
    for (let grew = true; grew;) {
      grew = false;
      for (const i of own) {
        if (turning.has(i)) continue;
        const holding = [...through].filter(
          ([shaft, list]) =>
            list.some((t) => t.part === i) &&
            (turning.has(shaft) || list.some((t) => t.part !== i && turning.has(t.part))),
        );
        const lockedOn = holding.some(
          ([shaft, list]) =>
            turning.has(shaft) && list.some((t) => t.part === i && t.how === 'locked'),
        );
        // A shaft goes where the turning parts it passes through go.
        const carried = through.get(i)?.some((t) => turning.has(t.part)) ?? false;
        if (lockedOn || carried || holding.length >= 2) {
          turning.add(i);
          grew = true;
        }
      }
    }

    if (!main && !own.some((i) => turning.has(i))) {
      // Pinned to a motor whose turning hub MatPilot does not know: it cannot tell.
      const onMotor = own.some((i) =>
        [...through].some(
          ([, list]) => list.some((t) => t.part === i) && list.some((t) => isMotor(t.part)),
        ),
      );
      if (unchecked.length === 0 && !onMotor) {
        problems.push(
          'It is not on an axle along the line it turns about, and it is not pinned to a motor’s turning hub, so nothing turns it.',
        );
      }
      return [{ submodel: placed.name, problems, unchecked: unchecked.length }];
    }

    // Its parts that would not turn (its axles and pins only join them).
    const still = own.filter(
      (i) => !turning.has(i) && !through.has(i) && reader.holes(model.parts[i]!.name) !== null,
    );
    for (const i of still.slice(0, LISTED)) {
      const onAxle = main?.through.find((t) => t.part === i);
      problems.push(
        onAxle && onAxle.how === 'turns'
          ? `${label(i)} sits on its axle by a round hole, so the axle turns inside it. Use an axle hole (+).`
          : `${label(i)} is not held to the parts that turn. Join it with two pins, or with an axle through axle holes.`,
      );
    }
    if (still.length > LISTED) {
      problems.push(`And ${still.length - LISTED} more of its parts would not turn either.`);
    }

    if (main) {
      // Its axle held still by a part that does not turn.
      for (const t of main.through) {
        if (t.how !== 'locked' || inside(t.part) || t.hub) continue;
        const heldElsewhere = [...through].some(
          ([shaft, list]) =>
            shaft !== main.part &&
            list.some((u) => u.part === t.part) &&
            list.some((u) => u.part !== t.part),
        );
        problems.push(
          heldElsewhere
            ? `Its axle is locked in ${label(t.part)}, which is held still, so the axle cannot turn.`
            : `${label(t.part)} is locked on its axle but is not in ${placed.name}: put it in the submodel, so it turns too.`,
        );
      }
      // Nothing turning its axle.
      // A part whose holes are not at hand, near the axle, could be what turns it.
      const segment = { a: main.a, b: main.b };
      const near = (i: number) => {
        const p = model.parts[i]!.t;
        const d = sub(segment.b, segment.a);
        const t = Math.max(0, Math.min(1, dot(sub(p, segment.a), d) / dot(d, d)));
        return length(sub(p, add(segment.a, scale(d, t)))) < NEAR_LDU;
      };
      const unknownNear = model.parts.some(
        (part, i) =>
          near(i) &&
          (reader.holes(part.name) === null ||
            (GEAR_TEETH[part.name] === undefined && DRIVE_WORDS.test(reader.title(part.name)))),
      );
      const onIt = gearsOn(main);
      const canTell = !unknownNear && onIt.every((g) => !BEVEL.has(g.name));
      if (!driven.has(main.part) && canTell) {
        problems.push(
          onIt.length === 0
            ? 'Nothing turns its axle: it is not in a motor’s turning hub, and it has no gear on it.'
            : 'Nothing turns its axle: it is not in a motor’s turning hub, and its gears do not reach one that is.',
        );
      }
    }
    return [{ submodel: placed.name, problems, unchecked: unchecked.length }];
  });
}
