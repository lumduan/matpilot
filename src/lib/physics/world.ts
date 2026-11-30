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
import type { RigidBody, World } from '@dimforge/rapier3d-deterministic-compat';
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

const yawOf = (q: { x: number; y: number; z: number; w: number }) =>
  (Math.atan2(2 * (q.w * q.z + q.x * q.y), 1 - 2 * (q.y * q.y + q.z * q.z)) * 180) / Math.PI;
const aboutZ = (deg: number) => {
  const half = (deg * Math.PI) / 360;
  return { x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) };
};

export class MovableObjects {
  private readonly world: World;
  private readonly bodies: readonly RigidBody[];
  private readonly robotBody: RigidBody;
  /** The robot was teleported while far from everything; it moves by the engine again when near. */
  private robotNear = false;
  /** Where each object stood at the start, for "how far it was pushed". */
  private readonly starts: readonly { x: number; y: number }[];

  constructor(
    private readonly R: Rapier,
    /** Every solid on the mat: the fixed ones only stand in the way of the others. */
    solids: readonly Solid[],
    mat: { readonly widthMm: number; readonly heightMm: number; readonly walls: boolean },
    private readonly robot: PhysicsRobot,
    start: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number },
  ) {
    const world = new R.World({ x: 0, y: 0, z: -GRAVITY });
    this.world = world;
    const w = mat.widthMm * M;
    const h = mat.heightMm * M;
    // The floor, wider than the mat: an object pushed off a mat with no walls slides on.
    world.createCollider(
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
    this.bodies = this.solids.map((solid) => {
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(solid.xMm * M, solid.yMm * M, centreZ(solid))
          .setRotation(aboutZ(solid.turnDeg)),
      );
      world.createCollider(
        shapeOf(solid)
          .setMass((solid.massG ?? 0) / 1000)
          .setFriction(FRICTION_OBJECT)
          .setRestitution(0),
        body,
      );
      return body;
    });
    this.starts = this.solids.map((solid) => ({ x: solid.xMm, y: solid.yMm }));
    const o = robot.outline;
    const hz = ((robot.heightMm - CLEARANCE_MM) * M) / 2;
    this.robotBody = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(start.xMm * M, start.yMm * M, CLEARANCE_MM * M + hz)
        .setRotation(aboutZ(start.headingDeg)),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(((o.maxX - o.minX) * M) / 2, ((o.maxY - o.minY) * M) / 2, hz)
        .setTranslation(((o.maxX + o.minX) * M) / 2, ((o.maxY + o.minY) * M) / 2, 0)
        .setFriction(FRICTION_OBJECT),
      this.robotBody,
    );
  }

  /** The objects the robot can push, in the order their poses come. */
  readonly solids: readonly Solid[];

  /** Where the robot is to be after the next step. */
  setRobot(pose: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number }) {
    const o = this.robot.outline;
    const reach = Math.max(Math.abs(o.minX), Math.abs(o.maxX), Math.abs(o.minY), Math.abs(o.maxY));
    let near = false;
    this.solids.forEach((solid, i) => {
      const body = this.bodies[i]!;
      const p = body.translation();
      const size = Math.max(solid.lengthMm, solid.widthMm) / 2;
      if (Math.hypot(p.x / M - pose.xMm, p.y / M - pose.yMm) < reach * 1.5 + size + NEAR_MM) {
        near = true;
        // A resting body sleeps, and a kinematic body coming at it does not wake it in time: it
        // sank up to 44 mm into a box before the box moved (0.1 mm awake), so wake it here.
        body.wakeUp();
      }
    });
    const z = this.robotBody.translation().z;
    const at = { x: pose.xMm * M, y: pose.yMm * M, z };
    const turn = aboutZ(pose.headingDeg);
    if (near && this.robotNear) {
      this.robotBody.setNextKinematicTranslation(at);
      this.robotBody.setNextKinematicRotation(turn);
    } else {
      // Far from everything (or just come near): placed, so it does not sweep into an object.
      this.robotBody.setTranslation(at, true);
      this.robotBody.setRotation(turn, true);
    }
    this.robotNear = near;
  }

  /** Moves everything on by `ms`; skipped while the robot is far and every object is at rest. */
  step(ms: number) {
    if (ms <= 0) return;
    if (!this.robotNear && this.bodies.every((body) => body.isSleeping())) return;
    this.world.timestep = ms / 1000;
    this.world.step();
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
