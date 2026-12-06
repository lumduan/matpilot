/**
 * RESEARCH, not part of the product (ADR 0020, 13e; the maintainer's choice for the night of
 * 2026-12-06): can Rapier hold a parcel between a claw's fingers by friction alone, as a real claw
 * does, instead of the "glue" the simulation uses (D3)? Rapier on its own, no MatPilot code: a
 * 40 mm parcel on the floor, a claw 100 mm in front of a kinematic robot, closing, then a drive of
 * 300 mm, a hard stop and a quarter turn. It prints what it finds; the findings are in ADR 0020.
 *
 * E1: the fingers kinematic, closing 1 mm into each side (how the simulation's claw closes).
 * E2: each finger a light body on a prismatic joint to the robot, pushed closed by a force-based
 *     position motor: a spring, so the squeeze is bounded (force = stiffness × how far past the
 *     parcel's side its target is).
 */
import { describe, expect, it } from 'vitest';

type R = typeof import('@dimforge/rapier3d-deterministic-compat');
const load = async (): Promise<R> => {
  const rapier = await import('@dimforge/rapier3d-deterministic-compat');
  await rapier.init();
  return rapier;
};

const STEP = 0.005;
const HALF = 0.02; // the parcel: a 40 mm cube
const THICK = 0.003; // half a finger's thickness
const REACH = 0.1; // the claw's middle, in front of the robot's origin
const FLOOR_MU = 0.4;

interface Setup {
  readonly fingers: 'kinematic' | 'motor';
  readonly parcelG: number;
  readonly mu: number;
  /** E2: the squeeze, N, each finger. */
  readonly squeezeN?: number;
}

interface Outcome {
  /** Where the parcel ended from the claw's middle, mm. */
  readonly slipMm: number;
  /** The highest the parcel's middle rose above where it stood, mm. */
  readonly bounceMm: number;
  /** The fastest the parcel moved up or down while held, mm/s. */
  readonly jitterMmS: number;
  readonly lost: boolean;
}

/** The robot's path: still while the claw closes, then 300 mm forward, a hard stop, a quarter turn. */
function robotAt(t: number): { x: number; turn: number } {
  const close = 0.5;
  if (t < close) return { x: 0, turn: 0 };
  let s = t - close;
  const a = 1,
    v = 0.2,
    stop = 2;
  const tA = v / a; // 0.2 s to 200 mm/s
  const dA = 0.5 * a * tA * tA;
  const dStop = (v * v) / (2 * stop);
  const tCruise = (0.3 - dA - dStop) / v;
  if (s < tA) return { x: 0.5 * a * s * s, turn: 0 };
  s -= tA;
  if (s < tCruise) return { x: dA + v * s, turn: 0 };
  s -= tCruise;
  if (s < v / stop) return { x: dA + v * tCruise + v * s - 0.5 * stop * s * s, turn: 0 };
  s -= v / stop;
  const pause = 0.3;
  if (s < pause) return { x: 0.3, turn: 0 };
  s -= pause;
  const tTurn = 0.6;
  return { x: 0.3, turn: (Math.PI / 2) * Math.min(1, s / tTurn) };
}
const END = 0.5 + 0.2 + 1.5 + 0.1 + 0.3 + 0.6 + 0.5;

const quat = (turn: number) => ({ x: 0, y: 0, z: Math.sin(turn / 2), w: Math.cos(turn / 2) });

function simulate(rapier: R, setup: Setup): Outcome {
  const world = new rapier.World({ x: 0, y: 0, z: -9.81 });
  world.timestep = STEP;
  world.createCollider(
    rapier.ColliderDesc.cuboid(5, 5, 0.05).setTranslation(0, 0, -0.05).setFriction(FLOOR_MU),
  );
  const parcel = world.createRigidBody(
    rapier.RigidBodyDesc.dynamic().setTranslation(REACH, 0, HALF).setCanSleep(false),
  );
  world.createCollider(
    rapier.ColliderDesc.cuboid(HALF, HALF, HALF)
      .setFriction(setup.mu)
      .setMass(setup.parcelG / 1000),
    parcel,
  );
  const robot = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased());
  // A finger: a plate 30 mm long, 6 mm thick, 30 mm tall, 3 mm above the floor.
  const plate = () =>
    rapier.ColliderDesc.cuboid(0.015, THICK, 0.015).setFriction(setup.mu).setMass(0.01);
  const open = HALF + 0.012 + THICK;
  const fingers = [1, -1].map((side) => {
    if (setup.fingers === 'kinematic') {
      const body = world.createRigidBody(
        rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(REACH, side * open, 0.018),
      );
      world.createCollider(plate(), body);
      return { side, body, joint: null };
    }
    const body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic()
        .setTranslation(REACH, side * open, 0.018)
        .setCanSleep(false),
    );
    world.createCollider(plate(), body);
    const joint = world.createImpulseJoint(
      rapier.JointData.prismatic(
        { x: REACH, y: 0, z: 0.018 },
        { x: 0, y: 0, z: 0 },
        { x: 0, y: side, z: 0 },
      ),
      robot,
      body,
      true,
    ) as InstanceType<R['PrismaticImpulseJoint']>;
    joint.configureMotorModel(rapier.MotorModel.ForceBased);
    joint.configureMotorPosition(open, 2000, 20);
    return { side, body, joint };
  });

  const stand = HALF;
  let bounce = 0;
  let jitter = 0;
  const steps = Math.round(END / STEP);
  for (let i = 0; i < steps; i += 1) {
    const t = i * STEP;
    const at = robotAt(t + STEP);
    robot.setNextKinematicTranslation({ x: at.x, y: 0, z: 0 });
    robot.setNextKinematicRotation(quat(at.turn));
    const c = Math.cos(at.turn);
    const s = Math.sin(at.turn);
    const closing = Math.min(1, t / 0.4);
    for (const finger of fingers) {
      if (finger.joint) {
        // The target 5 mm past the parcel's side: the squeeze is the spring's pull there.
        const past = 0.005;
        const stiffness = (setup.squeezeN ?? 1) / past;
        const target = HALF + THICK - past;
        finger.joint.configureMotorPosition(
          closing < 1 ? open + (target - open) * closing : target,
          stiffness,
          2 * Math.sqrt(stiffness * 0.01),
        );
      } else {
        // 1 mm into each side, as the simulation's claw closes until it is that deep.
        const y = open + (HALF + THICK - 0.001 - open) * closing;
        const local = { x: REACH, y: finger.side * y };
        finger.body.setNextKinematicTranslation({
          x: at.x + local.x * c - local.y * s,
          y: local.x * s + local.y * c,
          z: 0.018,
        });
        finger.body.setNextKinematicRotation(quat(at.turn));
      }
    }
    world.step();
    const p = parcel.translation();
    bounce = Math.max(bounce, p.z - stand);
    // Up and down: the parcel shaking in the claw (it should stay on the floor).
    if (t > 0.5) jitter = Math.max(jitter, Math.abs(parcel.linvel().z));
  }
  const at = robotAt(END);
  const c = Math.cos(at.turn),
    s = Math.sin(at.turn);
  const p = parcel.translation();
  const slip = Math.hypot(p.x - (at.x + REACH * c), p.y - REACH * s) * 1000;
  world.free();
  return { slipMm: slip, bounceMm: bounce * 1000, jitterMmS: jitter * 1000, lost: slip > 15 };
}

describe.skipIf(!process.env.FRICTION_EXPERIMENT)('friction grip, research (ADR 0020, 13e)', () => {
  it('runs the experiments', async () => {
    const rapier = await load();
    const rows: string[] = [];
    const show = (name: string, o: Outcome) =>
      rows.push(
        `${name.padEnd(44)} slip ${o.slipMm.toFixed(1).padStart(6)} mm  bounce ${o.bounceMm.toFixed(1).padStart(6)} mm  vz ${o.jitterMmS.toFixed(0).padStart(5)} mm/s  ${o.lost ? 'LOST' : 'held'}`,
      );
    for (const mu of [0.3, 0.5, 0.8]) {
      for (const g of [40, 60])
        show(
          `E1 kinematic, mu ${mu}, ${g} g`,
          simulate(rapier, { fingers: 'kinematic', parcelG: g, mu }),
        );
    }
    for (const squeezeN of [0.1, 0.3, 1, 3]) {
      for (const mu of [0.3, 0.5]) {
        for (const g of [40, 60])
          show(
            `E2 motor ${squeezeN} N, mu ${mu}, ${g} g`,
            simulate(rapier, { fingers: 'motor', parcelG: g, mu, squeezeN }),
          );
      }
    }
    const a = simulate(rapier, { fingers: 'motor', parcelG: 60, mu: 0.5, squeezeN: 1 });
    const b = simulate(rapier, { fingers: 'motor', parcelG: 60, mu: 0.5, squeezeN: 1 });
    rows.push(
      `E2 run twice: ${a.slipMm === b.slipMm && a.bounceMm === b.bounceMm ? 'identical' : 'DIFFERENT'}`,
    );
    console.log(rows.join('\n'));
    expect(rows.length).toBeGreaterThan(0);
  }, 120_000);
});
