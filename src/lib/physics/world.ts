/**
 * Objects on the mat that the robot can push (ADR 0020, step 13a), run by Rapier's deterministic
 * build (D2: @dimforge/rapier3d-deterministic-compat, Apache-2.0), so the same run ends the same
 * on every computer. The engine is handed in, not imported: the page serves it from
 * /vendor/rapier/ and the tests import the package (scripts/vendor-assets.mjs).
 *
 * What Rapier runs, and what it does not (D7: a kinematic robot):
 * - the robot is a kinematic body, its outline as one box (its parts' boxes come with moving parts,
 *   step 13c): it goes exactly where its wheels take it, and pushes what is in the way;
 * - each object that can be pushed is a dynamic body with its weight, standing on the floor, with
 *   the mat's walls and the fixed objects round it, so a box pushed into a wall stops there;
 * - the robot itself is stopped by the walls, the fixed objects and anything it cannot push, in
 *   two dimensions, by the simulation (../sim/engine.ts), which asks here where the objects are.
 *
 * Inside, Rapier works in metres and kilograms, the units its tolerances are made for.
 */
import type { Collider, RigidBody, World } from '@dimforge/rapier3d-deterministic-compat';
import type { MovingGeometry, RobotBox } from '../ldraw/moving';
import type { Vec3 } from '../ldraw/model';
import type { Footprint } from './footprint';

/** The engine's module, as `@dimforge/rapier3d-deterministic-compat` exports it, initialised. */
export type Rapier = typeof import('@dimforge/rapier3d-deterministic-compat');

export type SolidShape = 'box' | 'cylinder' | 'ball';

/** A solid object on the mat (from a mat's "Solid object" area: ../mats/mat.ts). */
export interface Solid {
  readonly id: string;
  readonly name: string;
  readonly shape: SolidShape;
  /** Its centre on the mat, MAT frame, mm, and how far it is turned, degrees. */
  readonly xMm: number;
  readonly yMm: number;
  readonly turnDeg: number;
  /** Along its own x and y, and its height, mm. A cylinder's or a ball's diameter is `lengthMm`. */
  readonly lengthMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  /** Its weight, from a kitchen scale (D6); `null` when not weighed. */
  readonly massG: number | null;
  /** The robot cannot move it (a wall piece, a model screwed down). */
  readonly fixed: boolean;
}

/** Whether the robot can push it: not fixed, and weighed. */
export const movable = (solid: Solid) => !solid.fixed && solid.massG !== null && solid.massG > 0;

/** What a solid covers, seen from above, standing as it does on the mat. */
export function solidFootprint(solid: Solid): Footprint {
  const round = solid.shape !== 'box';
  return {
    cx: solid.xMm,
    cy: solid.yMm,
    halfL: solid.lengthMm / 2,
    halfW: (round ? solid.lengthMm : solid.widthMm) / 2,
    turnDeg: solid.turnDeg,
    round,
  };
}

/** Where an object is: MAT frame, mm, its turn about the vertical, and its full rotation. */
export interface ObjectPose {
  readonly xMm: number;
  readonly yMm: number;
  readonly zMm: number;
  readonly turnDeg: number;
  /** Its rotation as a quaternion (x, y, z, w), z up. */
  readonly q: readonly [number, number, number, number];
}

/** The robot for the physics: its outline in the ROBOT frame and its height, mm. */
export interface PhysicsRobot {
  readonly outline: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
  };
  readonly heightMm: number;
  /**
   * The boxes of its parts that do not move, ROBOT frame (from its LEGO model, ../ldraw/moving.ts);
   * absent: its outline as one box. With moving parts the outline would fill a claw's opening.
   */
  readonly body?: readonly RobotBox[];
  /** Its moving parts (ADR 0020, step 13c). */
  readonly moving?: readonly MovingGeometry[];
}

const M = 0.001;
const GRAVITY = 9.81;
/** The robot's body starts this high above the floor, mm (under it, its wheels). */
const CLEARANCE_MM = 5;
/** WRO tables' walls stand at least this high, mm: high enough for the objects here. */
const WALL_HEIGHT_MM = 70;
const WALL_THICKNESS_MM = 20;
const FRICTION_FLOOR = 0.4;
const FRICTION_OBJECT = 0.5;
/** Nearer than this to an object, mm, the robot's moves are run by the engine; further, skipped. */
const NEAR_MM = 60;
/** Nearer than this, mm, an object touches the claw that grips it. */
const TOUCH_MM = 1;
/**
 * How far apart, m (the world is in metres), two bodies get contacts kept in advance. Rapier
 * 0.21's default is 0.02 m (`integrationParameters.normalizedPredictionDistance`, read from a
 * world: 0.019999999552965164, with `lengthUnit` 1). With 20 mm, most of a parcel, a parcel
 * between the open claw's fingers slid forward with the robot while no part of the robot touched
 * it, out of the claw's reach at some places on the table and not at others (2026-12-05, ADR 0022
 * unit 13). At 2 mm the claw gripped at every place tried; the robot moves at most about 5 mm in
 * a 5 ms step, less than any object is thick.
 */
const PREDICTION_M = 0.002;

type Quat = { x: number; y: number; z: number; w: number };
const yawOf = (q: Quat) =>
  (Math.atan2(2 * (q.w * q.z + q.x * q.y), 1 - 2 * (q.y * q.y + q.z * q.z)) * 180) / Math.PI;
const aboutZ = (deg: number): Quat => {
  const half = (deg * Math.PI) / 360;
  return { x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) };
};
const aboutAxis = (v: Vec3, deg: number): Quat => {
  const half = (deg * Math.PI) / 360;
  const s = Math.sin(half);
  return { x: v[0] * s, y: v[1] * s, z: v[2] * s, w: Math.cos(half) };
};
const times = (a: Quat, b: Quat): Quat => ({
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
});
const inverse = (q: Quat): Quat => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const rotate = (q: Quat, v: { x: number; y: number; z: number }) => {
  const p = times(times(q, { x: v.x, y: v.y, z: v.z, w: 0 }), inverse(q));
  return { x: p.x, y: p.y, z: p.z };
};
/** The rotation whose columns are a box's axes (a right-handed set of unit vectors). */
function fromAxes(axes: readonly [Vec3, Vec3, Vec3]): Quat {
  const [a, b, c] = axes;
  const m00 = a[0],
    m10 = a[1],
    m20 = a[2];
  const m01 = b[0],
    m11 = b[1],
    m21 = b[2];
  const m02 = c[0],
    m12 = c[1],
    m22 = c[2];
  const trace = m00 + m11 + m22;
  let q: Quat;
  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2;
    q = { w: s / 4, x: (m21 - m12) / s, y: (m02 - m20) / s, z: (m10 - m01) / s };
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    q = { w: (m21 - m12) / s, x: s / 4, y: (m01 + m10) / s, z: (m02 + m20) / s };
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    q = { w: (m02 - m20) / s, x: (m01 + m10) / s, y: s / 4, z: (m12 + m21) / s };
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    q = { w: (m10 - m01) / s, x: (m02 + m20) / s, y: (m12 + m21) / s, z: s / 4 };
  }
  const n = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n };
}

/**
 * The physics of a run (ADR 0020): the objects the robot can push, and the robot's moving parts
 * (13c), each a kinematic body turned about its axle by its motor. A moving part is held when it
 * is deeper than the tolerance in something (a wall, the floor, a fixed object, or an object it
 * squeezes), and its motor then stalls. When a claw's motor stalls with an object between its
 * parts, the object is glued to the claw and moves with it (13d, D3), until the claw opens.
 */
export class PhysicsWorld {
  private readonly world: World;
  private readonly bodies: readonly RigidBody[];
  private readonly colliders: readonly Collider[];
  private readonly robotBody: RigidBody;
  private readonly robotColliders: Collider[] = [];
  private readonly floor: Collider;
  private readonly partBodies: RigidBody[] = [];
  private readonly partColliders: Collider[][] = [];
  /** The robot was teleported while far from everything; it moves by the engine again when near. */
  private robotNear = false;
  /** Where each object stood at the start, for "how far it was pushed". */
  private readonly starts: readonly { x: number; y: number }[];
  /** The objects glued to a moving part: the part, and where the object is on it. */
  private readonly glued = new Map<
    number,
    { part: number; at: Quat & { tx: number; ty: number; tz: number } }
  >();
  private pose = { xMm: 0, yMm: 0, headingDeg: 0 };
  private angles: number[] = [];

  constructor(
    private readonly R: Rapier,
    /** Every solid on the mat: the fixed ones only stand in the way of the others. */
    solids: readonly Solid[],
    mat: { readonly widthMm: number; readonly heightMm: number; readonly walls: boolean },
    private readonly robot: PhysicsRobot,
    start: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number },
  ) {
    const world = new R.World({ x: 0, y: 0, z: -GRAVITY });
    world.integrationParameters.normalizedPredictionDistance = PREDICTION_M;
    this.world = world;
    const w = mat.widthMm * M;
    const h = mat.heightMm * M;
    // The floor, wider than the mat: an object pushed off a mat with no walls slides on.
    this.floor = world.createCollider(
      R.ColliderDesc.cuboid(w / 2 + 2, h / 2 + 2, 0.05)
        .setTranslation(w / 2, h / 2, -0.05)
        .setFriction(FRICTION_FLOOR),
    );
    if (mat.walls) {
      const t = WALL_THICKNESS_MM * M;
      const z = (WALL_HEIGHT_MM * M) / 2;
      const walls: [number, number, number, number][] = [
        [w / 2, -t / 2, w / 2 + t, t / 2],
        [w / 2, h + t / 2, w / 2 + t, t / 2],
        [-t / 2, h / 2, t / 2, h / 2],
        [w + t / 2, h / 2, t / 2, h / 2],
      ];
      for (const [x, y, hx, hy] of walls) {
        world.createCollider(R.ColliderDesc.cuboid(hx, hy, z).setTranslation(x, y, z));
      }
    }
    const shapeOf = (solid: Solid) => {
      const hz = (solid.heightMm * M) / 2;
      if (solid.shape === 'ball') return R.ColliderDesc.ball((solid.lengthMm * M) / 2);
      if (solid.shape === 'cylinder') {
        // Rapier's cylinders stand along their y: turned a quarter about x to stand up.
        const s = Math.SQRT1_2;
        return R.ColliderDesc.cylinder(hz, (solid.lengthMm * M) / 2).setRotation({
          x: s,
          y: 0,
          z: 0,
          w: s,
        });
      }
      return R.ColliderDesc.cuboid((solid.lengthMm * M) / 2, (solid.widthMm * M) / 2, hz);
    };
    const centreZ = (solid: Solid) =>
      (solid.shape === 'ball' ? solid.lengthMm / 2 : solid.heightMm / 2) * M;
    for (const solid of solids.filter((each) => !movable(each))) {
      const body = world.createRigidBody(
        R.RigidBodyDesc.fixed()
          .setTranslation(solid.xMm * M, solid.yMm * M, centreZ(solid))
          .setRotation(aboutZ(solid.turnDeg)),
      );
      world.createCollider(shapeOf(solid).setFriction(FRICTION_OBJECT), body);
    }
    this.solids = solids.filter(movable);
    const colliders: Collider[] = [];
    this.bodies = this.solids.map((solid) => {
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(solid.xMm * M, solid.yMm * M, centreZ(solid))
          .setRotation(aboutZ(solid.turnDeg)),
      );
      colliders.push(
        world.createCollider(
          shapeOf(solid)
            .setMass((solid.massG ?? 0) / 1000)
            .setFriction(FRICTION_OBJECT)
            .setRestitution(0),
          body,
        ),
      );
      return body;
    });
    this.colliders = colliders;
    this.starts = this.solids.map((solid) => ({ x: solid.xMm, y: solid.yMm }));

    // The robot: its parts' boxes when it has them, or its outline; at the floor, turned by its
    // heading.
    this.robotBody = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(start.xMm * M, start.yMm * M, 0)
        .setRotation(aboutZ(start.headingDeg)),
    );
    const boxDesc = (box: RobotBox, about: Vec3 = [0, 0, 0]) =>
      R.ColliderDesc.cuboid(box.half[0] * M, box.half[1] * M, box.half[2] * M)
        .setTranslation(
          (box.centre[0] - about[0]) * M,
          (box.centre[1] - about[1]) * M,
          (box.centre[2] - about[2]) * M,
        )
        .setRotation(fromAxes(box.axes))
        .setFriction(FRICTION_OBJECT);
    if (robot.body && robot.body.length > 0) {
      for (const box of robot.body) {
        this.robotColliders.push(world.createCollider(boxDesc(box), this.robotBody));
      }
    } else {
      const o = robot.outline;
      const hz = ((robot.heightMm - CLEARANCE_MM) * M) / 2;
      this.robotColliders.push(
        world.createCollider(
          R.ColliderDesc.cuboid(((o.maxX - o.minX) * M) / 2, ((o.maxY - o.minY) * M) / 2, hz)
            .setTranslation(
              ((o.maxX + o.minX) * M) / 2,
              ((o.maxY + o.minY) * M) / 2,
              CLEARANCE_MM * M + hz,
            )
            .setFriction(FRICTION_OBJECT),
          this.robotBody,
        ),
      );
    }
    // Moving parts: kinematic bodies on their axles, which also meet the walls, the floor and the
    // fixed objects, so a part that presses on them is held.
    const meetsFixed = R.ActiveCollisionTypes.DEFAULT | R.ActiveCollisionTypes.KINEMATIC_FIXED;
    for (const part of robot.moving ?? []) {
      const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
      this.partBodies.push(body);
      this.partColliders.push(
        part.boxes.map((box) =>
          world.createCollider(boxDesc(box, part.point).setActiveCollisionTypes(meetsFixed), body),
        ),
      );
    }
    this.angles = (robot.moving ?? []).map(() => 0);
    this.pose = { ...start };
    this.placeParts(start, this.angles, false);
  }

  /** The objects the robot can push, in the order their poses come. */
  readonly solids: readonly Solid[];

  private robotQuat(pose: { readonly headingDeg: number }) {
    return aboutZ(pose.headingDeg);
  }

  /** Where each moving part is, for `pose` and the parts' angles; `next`: by the engine. */
  private placeParts(
    pose: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number },
    angles: readonly number[],
    next: boolean,
  ) {
    const yaw = this.robotQuat(pose);
    (this.robot.moving ?? []).forEach((part, i) => {
      const body = this.partBodies[i]!;
      const p = rotate(yaw, { x: part.point[0] * M, y: part.point[1] * M, z: part.point[2] * M });
      const at = { x: pose.xMm * M + p.x, y: pose.yMm * M + p.y, z: p.z };
      const turn = times(yaw, aboutAxis(part.direction, angles[i] ?? 0));
      if (next) {
        body.setNextKinematicTranslation(at);
        body.setNextKinematicRotation(turn);
      } else {
        body.setTranslation(at, true);
        body.setRotation(turn, true);
      }
    });
  }

  /**
   * Where the robot is to be after the next step, and its moving parts' angles (degrees, one for
   * each of `robot.moving`).
   */
  setRobot(
    pose: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number },
    angles: readonly number[] = [],
  ) {
    const o = this.robot.outline;
    const reach = Math.max(Math.abs(o.minX), Math.abs(o.maxX), Math.abs(o.minY), Math.abs(o.maxY));
    let near = this.partBodies.length > 0;
    this.solids.forEach((solid, i) => {
      const body = this.bodies[i]!;
      const p = body.translation();
      const size = Math.max(solid.lengthMm, solid.widthMm) / 2;
      if (Math.hypot(p.x / M - pose.xMm, p.y / M - pose.yMm) < reach * 1.5 + size + NEAR_MM) {
        near = true;
        // A resting body sleeps, and a kinematic body coming at it does not wake it in time: it
        // sank up to 44 mm into a box before the box moved (0.1 mm awake), so wake it here.
        if (!this.glued.has(i)) body.wakeUp();
      }
    });
    const at = { x: pose.xMm * M, y: pose.yMm * M, z: 0 };
    const turn = this.robotQuat(pose);
    const moveNext = near && this.robotNear;
    if (moveNext) {
      this.robotBody.setNextKinematicTranslation(at);
      this.robotBody.setNextKinematicRotation(turn);
    } else {
      // Far from everything (or just come near): placed, so it does not sweep into an object.
      this.robotBody.setTranslation(at, true);
      this.robotBody.setRotation(turn, true);
    }
    this.placeParts(pose, angles, moveNext);
    this.robotNear = near;
    this.pose = { ...pose };
    this.angles = [...angles];
    // A glued object goes where its part goes.
    for (const [index, { part, at: rel }] of this.glued) {
      const partBody = this.partBodies[part]!;
      const yaw = this.robotQuat(pose);
      const point = (this.robot.moving ?? [])[part]!.point;
      const p = rotate(yaw, { x: point[0] * M, y: point[1] * M, z: point[2] * M });
      const partTurn = times(
        yaw,
        aboutAxis((this.robot.moving ?? [])[part]!.direction, angles[part] ?? 0),
      );
      const offset = rotate(partTurn, { x: rel.tx, y: rel.ty, z: rel.tz });
      const body = this.bodies[index]!;
      body.setNextKinematicTranslation({
        x: pose.xMm * M + p.x + offset.x,
        y: pose.yMm * M + p.y + offset.y,
        z: p.z + offset.z,
      });
      body.setNextKinematicRotation(times(partTurn, { x: rel.x, y: rel.y, z: rel.z, w: rel.w }));
      void partBody;
    }
  }

  /** Moves everything on by `ms`; skipped while the robot is far and every object is at rest. */
  step(ms: number) {
    if (ms <= 0) return;
    if (!this.robotNear && this.bodies.every((body) => body.isSleeping())) return;
    this.world.timestep = ms / 1000;
    this.world.step();
  }

  /** The deepest contact of `a` with `b`, mm (positive: in), and its normal from `a` to `b`. */
  private contact(a: Collider, b: Collider) {
    let depth = Number.NEGATIVE_INFINITY;
    let normal = { x: 0, y: 0, z: 0 };
    this.world.contactPair(a, b, (manifold, flipped) => {
      for (let i = 0; i < manifold.numContacts(); i += 1) {
        const d = -manifold.contactDist(i) / M;
        if (d > depth) {
          depth = d;
          const n = manifold.normal();
          normal = flipped ? { x: -n.x, y: -n.y, z: -n.z } : { x: n.x, y: n.y, z: n.z };
        }
      }
    });
    return { depth, normal };
  }

  /** The objects a claw holds now (glued), by index. */
  gluedIndices(): number[] {
    return [...this.glued.keys()];
  }

  /**
   * How deep moving part `i` is in anything but the robot and what it holds, mm. An object the
   * robot can push counts only when it cannot get out of the way: squeezed against another of the
   * robot's bodies (the claw's other finger), or pressed against something else (a wall, a fixed
   * object, another object). A free object a part sinks into is pushed, not holding it: an opening
   * finger moves a parcel just let go aside (2026-12-05).
   */
  depth(i: number): number {
    let deepest = 0;
    for (const own of this.partColliders[i] ?? []) {
      this.world.contactPairsWith(own, (other) => {
        if (this.robotColliders.includes(other)) return;
        if (this.partColliders.some((list) => list.includes(other))) return;
        const index = this.colliders.indexOf(other);
        if (index >= 0 && this.glued.has(index)) return;
        if (index >= 0 && !this.blocked(other, i)) return;
        deepest = Math.max(deepest, this.contact(own, other).depth);
      });
    }
    return deepest;
  }

  /** Whether `object` touches anything but the floor and moving part `part`. */
  private blocked(object: Collider, part: number): boolean {
    const own = this.partColliders[part] ?? [];
    let found = false;
    this.world.contactPairsWith(object, (other) => {
      if (found || other === this.floor || own.includes(other)) return;
      if (this.contact(object, other).depth > -TOUCH_MM) found = true;
    });
    return found;
  }

  /**
   * Glues to moving part `parts[0]` each object that touches two of the robot's bodies (two parts
   * of a claw, or a part and the robot itself) among `parts` (13d, D3); gives their indices.
   */
  grip(parts: readonly number[]): number[] {
    const gripped: number[] = [];
    this.colliders.forEach((object, index) => {
      if (this.glued.has(index) || parts.length === 0) return;
      const touching = (list: readonly Collider[]) =>
        list.some((own) => this.contact(own, object).depth > -TOUCH_MM);
      const sides =
        parts.filter((i) => touching(this.partColliders[i] ?? [])).length +
        (touching(this.robotColliders) ? 1 : 0);
      if (sides < 2) return;
      const part = parts[0]!;
      const partBody = this.partBodies[part]!;
      const pt = partBody.translation();
      const pq = partBody.rotation();
      const body = this.bodies[index]!;
      const ot = body.translation();
      const oq = body.rotation();
      const inv = inverse(pq);
      const offset = rotate(inv, { x: ot.x - pt.x, y: ot.y - pt.y, z: ot.z - pt.z });
      const rel = times(inv, oq);
      this.glued.set(index, { part, at: { ...rel, tx: offset.x, ty: offset.y, tz: offset.z } });
      body.setBodyType(this.R.RigidBodyType.KinematicPositionBased, true);
      gripped.push(index);
    });
    return gripped;
  }

  /** Lets go of what moving parts `parts` hold: it falls; gives their indices. */
  release(parts: readonly number[]): number[] {
    const let_go: number[] = [];
    for (const [index, { part }] of this.glued) {
      if (!parts.includes(part)) continue;
      this.glued.delete(index);
      const body = this.bodies[index]!;
      body.setBodyType(this.R.RigidBodyType.Dynamic, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      let_go.push(index);
    }
    return let_go;
  }

  poses(): ObjectPose[] {
    return this.bodies.map((body) => {
      const p = body.translation();
      const q = body.rotation();
      return {
        xMm: p.x / M,
        yMm: p.y / M,
        zMm: p.z / M,
        turnDeg: yawOf(q),
        q: [q.x, q.y, q.z, q.w] as const,
      };
    });
  }

  /** What each object covers now, seen from above (a tipped object is taken as standing). */
  footprints(): Footprint[] {
    return this.poses().map((pose, i) => {
      const solid = this.solids[i]!;
      return solidFootprint({ ...solid, xMm: pose.xMm, yMm: pose.yMm, turnDeg: pose.turnDeg });
    });
  }

  /** How far each object is from where it started, mm. */
  moved(): number[] {
    return this.poses().map((pose, i) =>
      Math.hypot(pose.xMm - this.starts[i]!.x, pose.yMm - this.starts[i]!.y),
    );
  }

  free() {
    this.world.free();
  }
}

/** The objects-only world of step 13a, by its first name. */
export { PhysicsWorld as MovableObjects };
