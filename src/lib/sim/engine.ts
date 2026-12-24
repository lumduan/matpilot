/**
 * The robot on the mat, on a virtual clock (ADR 0016, step 7c): the motors and the drive base a
 * program commands, and the pose that follows from the wheels. Everything a program asks of the
 * simulated `pybricks` (./pybricks.ts) lands here; nothing is real time.
 *
 * Two sets of numbers meet here, as on a real robot: the PROGRAM's (its DriveBase wheel diameter
 * and axle track, from its Config) turn distances and angles into motor degrees; the ROBOT's on the
 * mat (its real wheels and axle track, from the Robots page) turn motor degrees into movement. When
 * they differ, the robot goes too far or not far enough, as it would on the mat.
 *
 * Pybricks behaviour this follows, at pybricks-micropython v4.1.3 (FW = https://github.com/pybricks/
 * pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a), cited in
 * ../blocks/pybricks.ts and ../robots/motion.ts unless given here:
 * - DriveBase.straight(distance) in mm and turn(angle) in degrees, waiting by default; a positive
 *   turn is clockwise seen from above: the heading is (left − right) / 2 of the wheel angles, scaled
 *   by wheel diameter / axle track: FW lib/pbio/src/drivebase.c#L146-L151 #L349-L355.
 * - Default speeds: 40 % of the top speed straight, a third turning; accelerations 3/4 of the
 *   motors' 2000 °/s²: FW lib/pbio/src/drivebase.c#L65-L108, FW lib/pbio/src/servo.c#L277-L278.
 * - A motor's top speed is its rated speed: FW lib/pbio/src/servo.c#L271.
 * - A motor command also stops the drive base that uses the motor: FW lib/pbio/src/servo.c#L548-L552.
 * - DriveBase.distance_control and heading_control are the drive base's own controls
 *   (FW pybricks/robotics/pb_type_drivebase.c#L84-L85): their top speed is the slower motor's and
 *   their acceleration 3/4 of the motors' (FW lib/pbio/src/drivebase.c#L67 #L76 #L84), scaled to
 *   millimetres and to degrees of turning (drivebase.c#L349-L355); Control.limits() gives them in
 *   those units (FW lib/pbio/src/control_settings.c#L46-L48 #L176-L180), so mm/s and °/s.
 * - Motor.run_angle with a negative speed turns the other way: FW lib/pbio/src/control.c#L622
 *   #L630; with speed 0 it ends at once: FW lib/pbio/src/servo.c#L769-L774.
 *
 * What it leaves out, and says so on the page: slipping, bumping into objects, the battery, and
 * the small overshoot of real motors. Stop, brake and hold all stop at once.
 *
 * With solid objects and stalls (ADR 0020, step 13a; `physics` in the constructor):
 * - the robot is stopped by the walls (the rule below), by fixed objects (the same rule, against
 *   each face: ../physics/footprint.ts) and by an object it cannot push; it pushes the others,
 *   which the physics engine moves (../physics/world.ts). It moves exactly as its wheels take it
 *   until something stops it (D7);
 * - a wheel that something stops does not turn (it does not slip), so its motor falls behind what
 *   it is told. A motor is stalled, as the firmware says, when "the controller cannot maintain the
 *   target speed or position while using maximum allowed torque" (FW lib/pbio/src/servo.c#L809-L812):
 *   slower than 20 °/s (FW lib/pbio/src/servo.c#L269-L270) while its reference is not, for 200 ms
 *   (FW lib/pbio/src/integrator.c#L110-L133 #L278-L309). Here a motor stopped by the mat is taken to
 *   be at its maximum torque, so the duty limit of run_until_stalled() is not modelled;
 * - while stalled, the trajectory waits ("This compensates for any time we may have spent pausing
 *   when the motor was stalled": FW lib/pbio/src/control.c#L248-L250), and a move that has not
 *   reached its target is not done (FW lib/pbio/src/control.c#L93-L145): straight() and turn()
 *   keep the program waiting until the robot is free. Nothing in the firmware sets "stop on
 *   stall" for them (PBIO_CONTROL_TYPE_FLAG_STOP_ON_STALL, FW lib/pbio/include/pbio/control.h#L110,
 *   is only tested, at control.c#L107);
 * - the drive base does not fight a turn the wall gives it while it is blocked (it takes the new
 *   heading as its own): a simplification, so the robot lies flat as the wall rule says.
 *
 * The mat's walls (ADR 0021, step 14a; a mat lies against a competition table's walls) stop the
 * robot when the run is given them and the robot's outline: a narrow 2D rule, not physics.
 * ADR 0020's step 13a kept it, and stops the robot at fixed objects by the same rule (ADR 0021,
 * section 5; ADR 0020, "Step 13a, built"). When the outline would cross a wall and the robot is
 * pushing into it with its back or front, it turns about the corner that touches until it lies
 * flat, the far corner closing in at the push speed; then it stays at the wall while its wheels
 * slip (they keep turning, so a motor never reports a stall here). A glancing touch slides along
 * the wall instead. That the real robot lies flat is mechanics, checked on the real mat
 * (docs/compatibility.md).
 *
 * Driving like a real robot (ADR 0027, step 17a; `drift` in the constructor, ./drift.ts): the
 * robot moves by what its wheels did as one slightly wrong robot would, forward × (1 + a) and
 * turn × (1 + b) + k × |forward|, so the motors' angles, and the drive base's distance and angle
 * without the gyro, keep reporting what the wheels turned and drift from where it really is.
 * Without it (`null`) a run is exact, as before.
 *
 * The gyro, in every run (Pybricks facts at v4.1.3, commit c860b6a):
 * - `hub.imu.heading()` is the heading the robot really turned since the start, or since it was
 *   set: the hub's 3D heading
 *   (https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/imu.c#L686-L688),
 *   clockwise positive ("Heading is defined as clockwise positive", #L671; the hub's x axis as
 *   atan2(−y, x), #L240-L262), so the MAT frame's counter-clockwise turn is negated; times (1 + g)
 *   when it drives like a real robot. A wall or an object that turns the robot turns the gyro too.
 * - It cannot be set while a drive base that uses it is driving or holding
 *   (https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_imu.c#L320-L335,
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L938-L958).
 *   A move's control stays on after it ends with Stop.HOLD or Stop.NONE ("CONTINUE")
 *   (https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/control.c#L28-L37,
 *   #L348-L367; https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/parameters/pb_type_stop.c#L38-L48),
 *   and stop() ends it.
 * - DriveBase.use_gyro(True) stops the drive base when it changes
 *   (https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L374-L399)
 *   and makes its heading the gyro's, both for its control and for angle() and state()
 *   ("Optionally use gyro to override the heading source":
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L180-L189,
 *   read by pbio_drivebase_get_state_user at #L855-L869); its distance stays the wheels'.
 * - DriveBase.reset(distance, angle) sets the gyro's heading to `angle` too, when the drive base
 *   uses it (https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L893-L936).
 * Here a drive base that uses the gyro steers its wheels so that each step the gyro changes by what
 * its reference does (`steerByGyro`): its turns end where the gyro says and its straight lines
 * hold the gyro's heading, so a drifting robot's turn error b and creep k are gone and only g and
 * a are left. Where the program's wheel numbers differ from the robot's, the gyro corrects its
 * turns, as it would on the mat. As without the gyro, it does not fight a turn that a wall or an
 * object gives the robot (it takes the new heading as its own).
 */
import type { PortName } from '../blocks/pybricks';
import { contactWith, type Footprint } from '../physics/footprint';
import { driftMove, wheelsMove, type DriftModel } from './drift';
import type { ObjectPose } from '../physics/world';
import type { MovingGeometry, RobotRect } from '../ldraw/moving';
import type { WheelAngles } from './wheels';

/** The robot as it is on the mat: what turns motor degrees into movement. */
export interface SimRobot {
  readonly wheelDiameterMm: number;
  readonly trackMm: number;
  readonly left: PortName;
  readonly right: PortName;
  /** The motor mounted turned round: its shaft turns the other way to drive forward. */
  readonly mirrored: 'left' | 'right';
  /** The drive motors' rated top speed, °/s. */
  readonly motorTopSpeedDegS: number;
  /** Its outline in the ROBOT frame, mm: for the walls (../robots/shape.ts, footprint). */
  readonly outline?: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
  };
  /** How tall it is, mm (for pushing objects: ../physics/world.ts). */
  readonly heightMm?: number;
}

/** The objects the robot can push and its moving parts, as ../physics/world.ts runs them. */
export interface PushableObjects {
  readonly solids: readonly { readonly name: string }[];
  /** The robot's pose, and its moving parts' angles (degrees, in the order of `moving`). */
  setRobot(pose: Pose, angles?: readonly number[]): void;
  step(ms: number): void;
  footprints(): Footprint[];
  poses(): ObjectPose[];
  moved(): number[];
  /** The objects a claw holds now (glued), by index. */
  gluedIndices(): number[];
  /** How deep moving part `i` is in something, mm. */
  depth(i: number): number;
  /** Glues what these moving parts hold; gives the objects' indices. */
  grip(parts: readonly number[]): number[];
  /** Lets go of what these moving parts hold; gives the objects' indices. */
  release(parts: readonly number[]): number[];
}

/** Solid objects and stalls (ADR 0020, step 13a), and moving parts (13c). */
export interface SimPhysics {
  /** What never gives way: the fixed objects, seen from above, MAT frame. */
  readonly fixed: readonly { readonly name: string; readonly footprint: Footprint }[];
  /** What the robot can push, and its moving parts; `null` when there is neither. */
  readonly pushable: PushableObjects | null;
  /** The moving parts: the motor that turns each, and how far for each of its degrees. */
  readonly moving?: readonly MovingGeometry[];
  /**
   * The robot's parts that do not move, seen from above with their heights (from its LEGO
   * model); absent: its outline. With moving parts, objects meet the parts themselves, so one can
   * stand inside an open claw.
   */
  readonly bodyRects?: readonly RobotRect[];
  /** Each object's height, mm, in the order of `pushable.solids`. */
  readonly heights?: readonly number[];
}

/** Something that happened to the robot and the objects, for the run's review. */
export interface SimContact {
  /** Virtual time, ms. */
  readonly t: number;
  /**
   * touch: it met an object; push: it moved one; stuck: it cannot push one; stall: a motor
   * stalled; grip and release: a claw took hold of an object and let it go (13d).
   */
  readonly kind: 'touch' | 'push' | 'stuck' | 'stall' | 'grip' | 'release';
  /** The object's name, or the motor's port. */
  readonly what: string;
}

/** A wall at one of the mat's edges, and its outward normal. */
export type WallName = 'bottom' | 'top' | 'left' | 'right';
const WALLS: readonly { readonly name: WallName; readonly nx: number; readonly ny: number }[] = [
  { name: 'bottom', nx: 0, ny: -1 },
  { name: 'top', nx: 0, ny: 1 },
  { name: 'left', nx: -1, ny: 0 },
  { name: 'right', nx: 1, ny: 0 },
];
/** Pushing at least this straight into a wall (cosine) turns the robot flat against it. */
const SQUARING_COS = 0.5;
/** How far inside the wall the robot is kept, mm, so its outline counts as on the mat. */
const WALL_GAP_MM = 0.01;
/** The firmware's stall speed and time (FW lib/pbio/src/servo.c#L269-L270): °/s and ms. */
const STALL_SPEED = 20;
const STALL_MS = 200;
/** An object the robot pushes may be this far into it, mm (the engine's contact tolerance); deeper, it cannot be pushed. */
const STUCK_MM = 1.5;
/** Deeper than this in something, mm, a moving part is held (the engine's contact tolerance). */
const HELD_MM = 1.5;
/** The robot comes out of an object it cannot push by at most this much in one step, mm. */
const STUCK_STEP_MM = 2;
/** An object counts as pushed once it has moved this far, mm. */
const PUSHED_MM = 2;
const RAD = Math.PI / 180;

export interface Pose {
  readonly xMm: number;
  readonly yMm: number;
  /** MAT frame: 0° = +x, counter-clockwise positive. */
  readonly headingDeg: number;
}

/** A motor's acceleration, °/s² (FW lib/pbio/src/servo.c#L277-L278). */
const MOTOR_ACCELERATION = 2000;
/** The drive base uses 3/4 of it (FW lib/pbio/src/drivebase.c#L83-L85). */
const DRIVE_SHARE = 3 / 4;

/** A move from standing to standing: up to `speed`, at `acceleration`, over `distance`. */
interface Ramp {
  readonly distance: number;
  readonly speed: number;
  readonly acceleration: number;
}

const rampSeconds = ({ distance, speed, acceleration }: Ramp): number => {
  const d = Math.abs(distance);
  if (d === 0 || speed <= 0 || acceleration <= 0) return 0;
  if (d <= (speed * speed) / acceleration) return 2 * Math.sqrt(d / acceleration);
  return (2 * speed) / acceleration + (d - (speed * speed) / acceleration) / speed;
};

/** How far along a ramp the move is after `t` seconds (signed like the distance). */
function rampAt(ramp: Ramp, t: number): number {
  const d = Math.abs(ramp.distance);
  const sign = Math.sign(ramp.distance);
  const total = rampSeconds(ramp);
  if (t >= total) return ramp.distance;
  if (t <= 0) return 0;
  const a = ramp.acceleration;
  const peak = Math.min(ramp.speed, Math.sqrt(d * a));
  const rise = peak / a;
  const cruise = total - 2 * rise;
  let s: number;
  if (t < rise) s = 0.5 * a * t * t;
  else if (t < rise + cruise) s = 0.5 * a * rise * rise + peak * (t - rise);
  else {
    const left = total - t;
    s = d - 0.5 * a * left * left;
  }
  return sign * s;
}

/** The speed along a ramp after `t` seconds (signed like the distance). */
function rampSpeedAt(ramp: Ramp, t: number): number {
  const d = Math.abs(ramp.distance);
  const total = rampSeconds(ramp);
  if (t <= 0 || t >= total || d === 0) return 0;
  const a = ramp.acceleration;
  const peak = Math.min(ramp.speed, Math.sqrt(d * a));
  const rise = peak / a;
  const v = t < rise ? a * t : t > total - rise ? a * (total - t) : peak;
  return Math.sign(ramp.distance) * v;
}

/** A motor in the program's units: degrees, positive the way the program's Motor counts. */
interface MotorState {
  /** The program made it with positive_direction=COUNTERCLOCKWISE. */
  readonly counterclockwise: boolean;
  /** Angle in the program's units, degrees. */
  angle: number;
  speed: number;
  /** What it is doing, when not driven by a drive base. */
  command:
    | { readonly kind: 'idle' }
    | { readonly kind: 'run'; readonly target: number }
    /** run_until_stalled(): runs at `target` until it stalls (FW lib/pbio/src/servo.c#L650-L684). */
    | { readonly kind: 'stall'; readonly target: number }
    | { readonly kind: 'move'; readonly start: number; t0: number; readonly ramp: Ramp }
    | { readonly kind: 'timed'; readonly target: number; readonly until: number };
  /** A drive base drives it. */
  driven: boolean;
  /** How long it has been stopped by the mat while told to turn, ms (solid objects only). */
  stallMs: number;
  /** Its speed as it really turned this step (solid objects only), °/s. */
  measured: number;
}

export interface DriveSettings {
  straightSpeed: number;
  straightAcceleration: number;
  turnRate: number;
  turnAcceleration: number;
}

interface DriveState {
  readonly left: PortName;
  readonly right: PortName;
  /** The program's numbers. */
  readonly wheelDiameterMm: number;
  readonly trackMm: number;
  readonly settings: DriveSettings;
  /** Distance (mm) and heading (° clockwise) the drive base counts, from its motors. */
  distanceZero: number;
  headingZero: number;
  /** DriveBase.use_gyro(True): its heading is the gyro's (see the file's header). */
  gyro: boolean;
  /** Its last move ended with its control on (Stop.HOLD or Stop.NONE): it holds. */
  holding: boolean;
  command:
    | { readonly kind: 'idle' }
    | {
        readonly kind: 'move';
        t0: number;
        startDistance: number;
        startHeading: number;
        readonly distance: Ramp | null;
        readonly heading: Ramp | null;
        /** It ends with its control on: Stop.HOLD (the default) or Stop.NONE. */
        readonly hold: boolean;
      }
    | {
        readonly kind: 'drive';
        /** mm/s and °/s, reached at the drive base's accelerations. */
        readonly speed: number;
        readonly turnRate: number;
      };
  /** For `drive`: the speeds reached so far. */
  speedNow: number;
  turnNow: number;
  /** How long its distance and heading controls have been held, ms (solid objects only). */
  stallDistanceMs: number;
  stallHeadingMs: number;
}

export interface Frame {
  readonly t: number;
  readonly pose: Pose;
  /** Where the objects the robot can push are (solid objects only). */
  readonly objects?: readonly ObjectPose[];
  /** The moving parts' angles, degrees, in the order of `SimPhysics.moving`. */
  readonly parts?: readonly number[];
  /** How far the drive wheels have turned since the start (./wheels.ts). */
  readonly wheels?: WheelAngles;
}

/** One step of the clock, ms: small enough for smooth turns. */
const STEP_MS = 5;
/** A frame for playback every this many ms. */
const FRAME_MS = 20;

export class Simulation {
  /** Virtual time, ms. */
  time = 0;
  private pose: { x: number; y: number; heading: number };
  private readonly motors = new Map<PortName, MotorState>();
  private drive: DriveState | null = null;
  readonly frames: Frame[] = [];
  /** When the robot first pressed against each wall, ms. */
  readonly wallContacts: { wall: WallName; at: number }[] = [];
  /** What happened to the robot and the objects (solid objects only). */
  readonly contacts: SimContact[] = [];
  private nextFrame = 0;
  /** The objects the robot is touching now, by name. */
  private readonly touching = new Set<string>();
  private readonly stuck = new Set<string>();
  private readonly pushed = new Set<number>();
  /**
   * A moving part's motor that something holds: it may not turn further this way (the sign)
   * beyond this angle, and a claw that gripped there lets go when it turns back.
   */
  private readonly holds = new Map<PortName, { angle: number; sign: number; gripped: boolean }>();
  /** How deep each moving part was in something after the last step, mm. */
  private partDepths: number[] = [];
  /** Motors whose claw let go this step: what it held counts again from the next step. */
  private readonly released = new Set<PortName>();
  /** The heading the robot started with, MAT frame: the gyro counts from it. */
  private readonly startHeading: number;
  /** What the gyro takes off its count, degrees clockwise: set by reset_heading(). */
  private gyroOffset = 0;
  /**
   * How far each drive wheel has turned, degrees, forward positive: added up step by step from what
   * its motor really turned, so a program that sets its motor's angle turns no wheel.
   */
  private readonly rolled = { left: 0, right: 0 };

  constructor(
    private readonly robot: SimRobot,
    start: Pose,
    private readonly timeLimitMs: number,
    /** The mat's size, when its walls stop the robot (with the robot's outline). */
    private readonly walls: { readonly widthMm: number; readonly heightMm: number } | null = null,
    /** Solid objects and stalls (ADR 0020, step 13a); `null`: as before, nothing stalls. */
    private readonly physics: SimPhysics | null = null,
    /** Driving like a real robot (ADR 0027, step 17a; ./drift.ts); `null`: exact, as before. */
    private readonly drift: DriftModel | null = null,
  ) {
    this.pose = { x: start.xMm, y: start.yMm, heading: start.headingDeg };
    this.startHeading = start.headingDeg;
    this.record();
  }

  get over(): boolean {
    return this.time >= this.timeLimitMs;
  }

  get currentPose(): Pose {
    return { xMm: this.pose.x, yMm: this.pose.y, headingDeg: this.pose.heading };
  }

  private record() {
    const pushable = this.physics?.pushable;
    const parts = this.physics?.moving?.length ? { parts: this.partAngles() } : {};
    const wheels: WheelAngles = [this.rolled.left, this.rolled.right];
    this.frames.push(
      pushable
        ? { t: this.time, pose: this.currentPose, objects: pushable.poses(), ...parts, wheels }
        : { t: this.time, pose: this.currentPose, ...parts, wheels },
    );
    this.nextFrame = this.time + FRAME_MS;
  }

  // --- Motors ---------------------------------------------------------------------------------

  /** The program made a Motor on this port. */
  addMotor(port: PortName, counterclockwise: boolean): void {
    this.motors.set(port, {
      counterclockwise,
      angle: 0,
      speed: 0,
      command: { kind: 'idle' },
      driven: false,
      stallMs: 0,
      measured: 0,
    });
  }

  private motor(port: PortName): MotorState {
    const motor = this.motors.get(port);
    if (!motor) throw new Error(`No motor on port ${port}.`);
    return motor;
  }

  private topSpeed(port: PortName): number {
    // The drive motors are the robot's; other motors are taken to be the same kind.
    void port;
    return this.robot.motorTopSpeedDegS;
  }

  /** A motor command: it takes the motor from its drive base, which stops (FW servo.c#L542-L546). */
  private claim(port: PortName): MotorState {
    const motor = this.motor(port);
    if (motor.driven && this.drive) {
      this.stopDrive();
      for (const each of [this.drive.left, this.drive.right]) this.motor(each).driven = false;
    }
    return motor;
  }

  /** A drive base command takes its motors back. */
  private takeMotors(drive: DriveState): void {
    for (const port of [drive.left, drive.right]) {
      const motor = this.motor(port);
      motor.driven = true;
      motor.command = { kind: 'idle' };
    }
  }

  run(port: PortName, speed: number): void {
    const motor = this.claim(port);
    motor.command = { kind: 'run', target: this.clampSpeed(port, speed) };
  }

  runTime(port: PortName, speed: number, ms: number, wait: boolean): void {
    const motor = this.claim(port);
    motor.command = {
      kind: 'timed',
      target: this.clampSpeed(port, speed),
      until: this.time + Math.max(0, ms),
    };
    if (wait) this.advanceUntil(() => motor.command.kind === 'idle');
  }

  /** Turns `angle` degrees at `speed` (a negative angle or speed turns the other way). */
  runAngle(port: PortName, speed: number, angle: number, wait: boolean): void {
    const motor = this.claim(port);
    const signed = Math.sign(speed || 1) * angle;
    motor.command = {
      kind: 'move',
      start: motor.angle,
      t0: this.time,
      ramp: {
        distance: signed,
        speed: Math.abs(this.clampSpeed(port, speed)),
        acceleration: MOTOR_ACCELERATION,
      },
    };
    if (speed === 0) motor.command = { kind: 'idle' };
    if (wait) this.advanceUntil(() => motor.command.kind === 'idle');
  }

  runTarget(port: PortName, speed: number, target: number, wait: boolean): void {
    const motor = this.motor(port);
    this.runAngle(port, Math.abs(speed), target - motor.angle, wait);
  }

  /** Power in % of full: taken as that share of the top speed. */
  dc(port: PortName, duty: number): void {
    this.run(port, (Math.max(-100, Math.min(100, duty)) / 100) * this.topSpeed(port));
  }

  stopMotor(port: PortName): void {
    const motor = this.claim(port);
    motor.command = { kind: 'idle' };
    motor.speed = 0;
  }

  motorAngle(port: PortName): number {
    return this.motor(port).angle;
  }

  motorSpeed(port: PortName): number {
    const motor = this.motor(port);
    return this.physics ? motor.measured : motor.speed;
  }

  /** Motor.stalled() (FW pybricks/common/pb_type_motor.c#L436-L444): only with solid objects. */
  motorStalled(port: PortName): boolean {
    return this.motor(port).stallMs >= STALL_MS;
  }

  /**
   * DriveBase.stalled(): when its distance or its heading control is (FW
   * lib/pbio/src/drivebase.c#L1049-L1072), each taking its motors' stall speed and time (FW
   * lib/pbio/src/drivebase.c#L57-L76), in degrees of the motors: the mean of the two wheels, and
   * half their difference.
   */
  driveStalled(): boolean {
    const drive = this.driveBase();
    return drive.stallDistanceMs >= STALL_MS || drive.stallHeadingMs >= STALL_MS;
  }

  /** Whether the mat can stop this motor: it turns a drive wheel, or a moving part (13c). */
  canStall(port: PortName): boolean {
    return (
      this.physics !== null &&
      (port === this.robot.left ||
        port === this.robot.right ||
        (this.physics.moving ?? []).some((part) => part.port === port))
    );
  }

  /** The degrees a motor's shaft has turned, whichever way the program counts it. */
  private shaft(port: PortName): number {
    const motor = this.motors.get(port);
    if (!motor) return 0;
    return motor.counterclockwise ? -motor.angle : motor.angle;
  }

  /** Each moving part's angle, from its motor and its gear ratio. */
  private partAngles(): number[] {
    return (this.physics?.moving ?? []).map((part) => this.shaft(part.port) * part.ratio);
  }

  /**
   * run_until_stalled(speed): runs the motor until it stalls, then stops it there, and gives the
   * angle it stopped at (FW pybricks/common/pb_type_motor.c#L345-L370 #L308-L316; stall is the
   * move's objective: FW lib/pbio/src/servo.c#L650-L684, FW lib/pbio/src/control.c#L101-L104).
   */
  runUntilStalled(port: PortName, speed: number): number {
    this.startUntilStalled(port, speed);
    this.advanceUntil(() => this.stallReached(port));
    return this.endStall(port);
  }

  /** The same, in parts, for a task that awaits it (ADR 0025): start it, ask, then stop there. */
  startUntilStalled(port: PortName, speed: number): void {
    const motor = this.claim(port);
    motor.stallMs = 0;
    motor.command = { kind: 'stall', target: this.clampSpeed(port, speed) };
  }

  /** Whether the motor started by startUntilStalled has stalled. */
  stallReached(port: PortName): boolean {
    const motor = this.motor(port);
    return motor.command.kind !== 'stall' || motor.stallMs >= STALL_MS;
  }

  /** Stops a motor that ran until it stalled, and gives the angle it stopped at. */
  endStall(port: PortName): number {
    const motor = this.motor(port);
    motor.command = { kind: 'idle' };
    motor.speed = 0;
    motor.measured = 0;
    return motor.angle;
  }

  resetAngle(port: PortName, angle: number): void {
    this.motor(port).angle = angle;
  }

  motorDone(port: PortName): boolean {
    const command = this.motor(port).command;
    return command.kind === 'idle' || command.kind === 'run';
  }

  /** Control.limits(): (speed, acceleration, torque); torque is not modelled. */
  limits(port: PortName): [number, number, number] {
    return [this.topSpeed(port), MOTOR_ACCELERATION, 0];
  }

  private clampSpeed(port: PortName, speed: number): number {
    const top = this.topSpeed(port);
    return Math.max(-top, Math.min(top, speed));
  }

  // --- Drive base ----------------------------------------------------------------------------

  /** The program made a DriveBase, with its own idea of the wheels. */
  addDrive(
    left: PortName,
    right: PortName,
    wheelDiameterMm: number,
    trackMm: number,
    speed: DriveSettings | null,
  ): void {
    const perMm = 360 / (Math.PI * wheelDiameterMm);
    const perTurn = trackMm / wheelDiameterMm;
    const top = this.robot.motorTopSpeedDegS;
    const acceleration = MOTOR_ACCELERATION * DRIVE_SHARE;
    const settings: DriveSettings = speed ?? {
      straightSpeed: (top / perMm) * 0.4,
      straightAcceleration: acceleration / perMm,
      turnRate: top / perTurn / 3,
      turnAcceleration: acceleration / perTurn,
    };
    this.drive = {
      left,
      right,
      wheelDiameterMm,
      trackMm,
      settings: { ...settings },
      distanceZero: 0,
      headingZero: 0,
      gyro: false,
      holding: false,
      command: { kind: 'idle' },
      speedNow: 0,
      turnNow: 0,
      stallDistanceMs: 0,
      stallHeadingMs: 0,
    };
    this.takeMotors(this.drive);
  }

  private driveBase(): DriveState {
    if (!this.drive) throw new Error('No drive base.');
    return this.drive;
  }

  /** The distance (mm) and heading (° clockwise) the drive base counts from its motors' angles. */
  private counted(drive: DriveState) {
    const left = this.motor(drive.left).angle;
    const right = this.motor(drive.right).angle;
    const perMm = 360 / (Math.PI * drive.wheelDiameterMm);
    const perTurn = drive.trackMm / drive.wheelDiameterMm;
    return { distance: (left + right) / 2 / perMm, heading: (left - right) / 2 / perTurn };
  }

  /** `hold`: it ends with its control on (Stop.HOLD, the default, or Stop.NONE). */
  straight(distance: number, wait: boolean, hold = true): void {
    const drive = this.driveBase();
    this.takeMotors(drive);
    const now = this.counted(drive);
    drive.command = {
      kind: 'move',
      t0: this.time,
      startDistance: now.distance,
      startHeading: now.heading,
      distance: {
        distance,
        speed: drive.settings.straightSpeed,
        acceleration: drive.settings.straightAcceleration,
      },
      heading: null,
      hold,
    };
    if (wait) this.advanceUntil(() => drive.command.kind !== 'move');
  }

  turn(angle: number, wait: boolean, hold = true): void {
    const drive = this.driveBase();
    this.takeMotors(drive);
    const now = this.counted(drive);
    drive.command = {
      kind: 'move',
      t0: this.time,
      startDistance: now.distance,
      startHeading: now.heading,
      distance: null,
      heading: {
        distance: angle,
        speed: drive.settings.turnRate,
        acceleration: drive.settings.turnAcceleration,
      },
      hold,
    };
    if (wait) this.advanceUntil(() => drive.command.kind !== 'move');
  }

  driveForever(speed: number, turnRate: number): void {
    const drive = this.driveBase();
    this.takeMotors(drive);
    if (drive.command.kind !== 'drive') {
      drive.speedNow = 0;
      drive.turnNow = 0;
    }
    drive.command = { kind: 'drive', speed, turnRate };
  }

  stopDrive(): void {
    const drive = this.driveBase();
    drive.command = { kind: 'idle' };
    drive.holding = false;
    drive.speedNow = 0;
    drive.turnNow = 0;
    for (const port of [drive.left, drive.right]) this.motor(port).speed = 0;
  }

  driveDone(): boolean {
    return this.driveBase().command.kind !== 'move';
  }

  settings(): DriveSettings {
    return { ...this.driveBase().settings };
  }

  /**
   * The drive base's distance_control or heading_control limits(): (speed, acceleration,
   * torque) in mm/s and mm/s², or °/s and °/s² of turning; torque is not modelled.
   */
  driveLimits(control: 'distance' | 'heading'): [number, number, number] {
    const drive = this.driveBase();
    const perMm = 360 / (Math.PI * drive.wheelDiameterMm);
    const perTurn = drive.trackMm / drive.wheelDiameterMm;
    const per = control === 'distance' ? perMm : perTurn;
    return [this.robot.motorTopSpeedDegS / per, (MOTOR_ACCELERATION * DRIVE_SHARE) / per, 0];
  }

  setSettings(next: Partial<DriveSettings>): void {
    Object.assign(this.driveBase().settings, next);
  }

  driveDistance(): number {
    const drive = this.driveBase();
    return this.counted(drive).distance - drive.distanceZero;
  }

  /** DriveBase.angle(): with the gyro, the gyro's heading (see the file's header). */
  driveAngle(): number {
    const drive = this.driveBase();
    if (drive.gyro) return this.gyroHeading();
    return this.counted(drive).heading - drive.headingZero;
  }

  /** DriveBase.reset(distance, angle): it then reports these; with the gyro, so does the gyro. */
  resetDrive(distance = 0, angle = 0): void {
    const drive = this.driveBase();
    const now = this.counted(drive);
    drive.distanceZero = now.distance - distance;
    drive.headingZero = now.heading - angle;
    if (drive.gyro) this.resetGyro(angle);
  }

  /** DriveBase.use_gyro(): changing it stops the drive base (see the file's header). */
  useGyro(on: boolean): void {
    const drive = this.driveBase();
    if (drive.gyro === on) return;
    this.stopDrive();
    drive.gyro = on;
  }

  // --- The gyro ------------------------------------------------------------------------------

  /** hub.imu.heading(): degrees clockwise since the start or the last reset (the file's header). */
  gyroHeading(): number {
    return (1 + (this.drift?.g ?? 0)) * (this.startHeading - this.pose.heading) - this.gyroOffset;
  }

  /** hub.imu.reset_heading(angle): the gyro reads `angle` now. */
  resetGyro(angle: number): void {
    this.gyroOffset += this.gyroHeading() - angle;
  }

  /** A drive base that uses the gyro is driving or holding: the gyro cannot be reset. */
  gyroInUse(): boolean {
    const drive = this.drive;
    return drive !== null && drive.gyro && (drive.command.kind !== 'idle' || drive.holding);
  }

  // --- The clock -----------------------------------------------------------------------------

  /** Moves time on by `ms`, stopping at the time limit (then `over` is true). */
  wait(ms: number): void {
    const until = this.time + Math.max(0, ms);
    this.advanceUntil(() => this.time >= until);
  }

  /** A little time for a call that only reads, so a loop that only reads still moves time on. */
  tick(ms = 1): void {
    this.wait(ms);
  }

  /**
   * Runs the clock until `done`, or to the time limit. It never throws: a program stopped by the
   * time limit is stopped by the simulated pybricks, which raises SystemExit as the hub's stop
   * button does, so the program's `finally` still stops its motors (./pybricks.ts).
   */
  private advanceUntil(done: () => boolean): void {
    while (!done() && !this.over) {
      this.step(Math.min(STEP_MS, this.timeLimitMs - this.time));
    }
  }

  /**
   * In a team whose robots share one physics world (ADR 0026, 16b): the first half of a step of
   * `ms` (or less, at the time limit), up to putting the robot in the world. The team's runner then
   * steps the world once for every robot, and runs the half this gives. `null` at the time limit.
   */
  beginStep(ms: number): (() => void) | null {
    if (this.over) return null;
    return this.stepBegin(Math.min(ms, this.timeLimitMs - this.time));
  }

  private step(ms: number): void {
    const second = this.stepBegin(ms);
    this.physics?.pushable?.step(ms);
    second();
  }

  /**
   * The first half of a step: the motors and the drive base move, the walls and fixed objects stop
   * the robot, and it is put in the physics world. Gives the second half, for once the world has
   * stepped: what the robot can push, its moving parts' grips, its wheels, and the time.
   */
  private stepBegin(ms: number): () => void {
    const dt = ms / 1000;
    const t1 = this.time + ms;
    const before = new Map([...this.motors].map(([port, motor]) => [port, motor.angle]));
    /** What each motor's reference asks this step, °/s: for telling a stall. */
    const reference = new Map<PortName, number>();

    for (const [port, motor] of this.motors) {
      if (motor.driven) continue;
      const command = motor.command;
      if (command.kind === 'run' || command.kind === 'timed' || command.kind === 'stall') {
        const target = command.kind === 'timed' && t1 >= command.until ? 0 : command.target;
        const change = MOTOR_ACCELERATION * dt;
        motor.speed += Math.max(-change, Math.min(change, target - motor.speed));
        motor.angle += motor.speed * dt;
        reference.set(port, motor.speed);
        if (command.kind === 'timed' && t1 >= command.until && motor.speed === 0)
          motor.command = { kind: 'idle' };
      } else if (command.kind === 'move') {
        const elapsed = (t1 - command.t0) / 1000;
        reference.set(port, rampSpeedAt(command.ramp, elapsed));
        const angle = command.start + rampAt(command.ramp, elapsed);
        motor.speed = (angle - motor.angle) / dt;
        motor.angle = angle;
        if (elapsed >= rampSeconds(command.ramp)) {
          motor.command = { kind: 'idle' };
          motor.speed = 0;
        }
      } else {
        motor.speed = 0;
      }
    }

    const drive = this.drive;
    if (drive && drive.command.kind !== 'idle') {
      const perMm = 360 / (Math.PI * drive.wheelDiameterMm);
      const perTurn = drive.trackMm / drive.wheelDiameterMm;
      const now = this.counted(drive);
      let distance = now.distance;
      let heading = now.heading;
      const command = drive.command;
      let speedRef = 0;
      let turnRef = 0;
      /** With the gyro: how far its heading should turn this step, degrees clockwise. */
      let gyroTurn = 0;
      if (command.kind === 'move') {
        const elapsed = (t1 - command.t0) / 1000;
        if (command.distance) distance = command.startDistance + rampAt(command.distance, elapsed);
        if (command.heading) heading = command.startHeading + rampAt(command.heading, elapsed);
        if (command.heading) {
          // What its reference does this step: a step the trajectory waited is not turned again.
          const was = (this.time - command.t0) / 1000;
          gyroTurn = rampAt(command.heading, elapsed) - rampAt(command.heading, was);
        }
        speedRef = command.distance ? rampSpeedAt(command.distance, elapsed) : 0;
        turnRef = command.heading ? rampSpeedAt(command.heading, elapsed) : 0;
        const total = Math.max(
          command.distance ? rampSeconds(command.distance) : 0,
          command.heading ? rampSeconds(command.heading) : 0,
        );
        if (elapsed >= total) {
          drive.command = { kind: 'idle' };
          drive.holding = command.hold;
        }
      } else {
        const s = drive.settings;
        const ds = s.straightAcceleration * dt;
        const dh = s.turnAcceleration * dt;
        drive.speedNow += Math.max(-ds, Math.min(ds, command.speed - drive.speedNow));
        drive.turnNow += Math.max(-dh, Math.min(dh, command.turnRate - drive.turnNow));
        distance += drive.speedNow * dt;
        heading += drive.turnNow * dt;
        gyroTurn = drive.turnNow * dt;
        speedRef = drive.speedNow;
        turnRef = drive.turnNow;
      }
      if (drive.gyro) heading = this.steerByGyro(drive, distance, gyroTurn, before);
      reference.set(drive.left, speedRef * perMm + turnRef * perTurn);
      reference.set(drive.right, speedRef * perMm - turnRef * perTurn);
      const left = this.motor(drive.left);
      const right = this.motor(drive.right);
      const newLeft = distance * perMm + heading * perTurn;
      const newRight = distance * perMm - heading * perTurn;
      left.speed = (newLeft - left.angle) / dt;
      right.speed = (newRight - right.angle) / dt;
      left.angle = newLeft;
      right.angle = newRight;
      if (drive.command.kind === 'idle') {
        left.speed = 0;
        right.speed = 0;
      }
    }

    // The robot moves by what its own wheels did (as a slightly wrong robot, when it drives like
    // a real one: ./drift.ts).
    const { forward, turn } = this.moved(before, (port) => this.motors.get(port)?.angle);
    const mid = (this.pose.heading * Math.PI) / 180 + turn / 2;
    const next = {
      x: this.pose.x + forward * Math.cos(mid),
      y: this.pose.y + forward * Math.sin(mid),
      heading: this.pose.heading + (turn * 180) / Math.PI,
    };
    let pose = this.againstWalls(next, forward, t1);
    const finish = () => {
      // By now a wheel that something held has only turned as far as it really did.
      for (const side of ['left', 'right'] as const) {
        const port = this.robot[side];
        this.rolled[side] += this.wheelTurn(port, before, this.motors.get(port)?.angle);
      }
      this.pose = pose;
      this.time = t1;
      if (this.time >= this.nextFrame) this.record();
    };
    if (!this.physics) return finish;
    const held = this.holdParts(before);
    pose = this.beforePush(pose, forward, t1);
    return () => {
      pose = this.afterPush(pose, forward, t1);
      for (const port of this.heldAfterStep()) held.add(port);
      this.blockWheels(before, reference, pose, ms, t1, held);
      finish();
    };
  }

  /**
   * How far the drive wheel on `port` turns, degrees, forward positive, when its motor goes from
   * its angle in `before` to `now`; 0 when the program made no motor there.
   */
  private wheelTurn(
    port: PortName,
    before: ReadonlyMap<PortName, number>,
    now: number | undefined,
  ): number {
    const motor = this.motors.get(port);
    if (!motor || now === undefined) return 0;
    const turned = now - (before.get(port) ?? now);
    // The program's degrees to the shaft's, then to the wheel's forward.
    const shaft = motor.counterclockwise ? -turned : turned;
    const mirrored = (port === this.robot.left ? 'left' : 'right') === this.robot.mirrored;
    return mirrored ? -shaft : shaft;
  }

  /**
   * How far the robot really moves, mm along its heading, and turns, radians counter-clockwise,
   * when its motors turn from `before` to `angle(port)`: what its wheels did, as a slightly wrong
   * robot when it drives like a real one (./drift.ts).
   */
  private moved(
    before: ReadonlyMap<PortName, number>,
    angle: (port: PortName) => number | undefined,
  ): { forward: number; turn: number } {
    const travel = (port: PortName) =>
      (this.wheelTurn(port, before, angle(port)) * Math.PI * this.robot.wheelDiameterMm) / 360;
    const sLeft = travel(this.robot.left);
    const sRight = travel(this.robot.right);
    // Radians, counter-clockwise.
    return driftMove(this.drift, (sLeft + sRight) / 2, (sRight - sLeft) / this.robot.trackMm);
  }

  /**
   * A drive base that uses the gyro (see the file's header): the heading, in the degrees it counts
   * from its motors, that turns the robot so that its gyro changes by `gyroTurn` this step, while
   * its distance goes to `distance`. Each step's turn is worked out from the wheels as they would
   * turn, so a drifting robot's turn error and creep are made good at once.
   */
  private steerByGyro(
    drive: DriveState,
    distance: number,
    gyroTurn: number,
    before: ReadonlyMap<PortName, number>,
  ): number {
    const perMm = 360 / (Math.PI * drive.wheelDiameterMm);
    const perTurn = drive.trackMm / drive.wheelDiameterMm;
    const counted = this.counted(drive).heading;
    // The robot's turn this step, radians counter-clockwise, for a heading the drive base counts.
    const turnFor = (heading: number) =>
      this.moved(before, (port) =>
        port === drive.left
          ? distance * perMm + heading * perTurn
          : port === drive.right
            ? distance * perMm - heading * perTurn
            : this.motors.get(port)?.angle,
      ).turn;
    // The gyro counts clockwise, (1 + g) times the real turn.
    const wanted = (-gyroTurn / (1 + (this.drift?.g ?? 0))) * RAD;
    const at = turnFor(counted);
    // The turn is linear in the heading: one more degree turns it by `slope`.
    const slope = turnFor(counted + 1) - at;
    // The drive base's motors are not the robot's wheels: they cannot turn it.
    if (Math.abs(slope) < 1e-12) return counted;
    return counted + (wanted - at) / slope;
  }

  /** The robot's outline's corners at `pose`, MAT frame. */
  private corners(pose: { x: number; y: number; heading: number }) {
    const o = this.robot.outline!;
    const a = (pose.heading * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    return [
      [o.minX, o.minY],
      [o.minX, o.maxY],
      [o.maxX, o.minY],
      [o.maxX, o.maxY],
    ].map(([x, y]) => ({ x: pose.x + x! * cos - y! * sin, y: pose.y + x! * sin + y! * cos }));
  }

  /** The wall rule (see the file's header): where the robot is once the walls have stopped it. */
  private againstWalls(
    next: { x: number; y: number; heading: number },
    forward: number,
    t: number,
  ): { x: number; y: number; heading: number } {
    const walls = this.walls;
    const outline = this.robot.outline;
    if (!walls || !outline) return next;
    const depthIn = (c: { x: number; y: number }, wall: WallName) =>
      wall === 'left'
        ? -c.x
        : wall === 'right'
          ? c.x - walls.widthMm
          : wall === 'bottom'
            ? -c.y
            : c.y - walls.heightMm;
    let pose = { ...next };
    for (const wall of WALLS) {
      const deepest = () =>
        this.corners(pose).reduce((best, c) =>
          depthIn(c, wall.name) > depthIn(best, wall.name) ? c : best,
        );
      const corner = deepest();
      if (depthIn(corner, wall.name) <= 0) continue;
      if (!this.wallContacts.some((each) => each.wall === wall.name)) {
        this.wallContacts.push({ wall: wall.name, at: t });
      }
      // Which way it pushes: its front when driving forward, its back when backing up.
      const a = (pose.heading * Math.PI) / 180;
      const sign = forward >= 0 ? 1 : -1;
      const dx = sign * Math.cos(a);
      const dy = sign * Math.sin(a);
      if (dx * wall.nx + dy * wall.ny > SQUARING_COS) {
        // Turn about the touching corner, towards pushing straight into the wall.
        const error = Math.atan2(dx * wall.ny - dy * wall.nx, dx * wall.nx + dy * wall.ny);
        const most = Math.abs(forward) / (outline.maxY - outline.minY);
        const delta = Math.max(-most, Math.min(most, error));
        const cos = Math.cos(delta);
        const sin = Math.sin(delta);
        const rx = pose.x - corner.x;
        const ry = pose.y - corner.y;
        pose = {
          x: corner.x + rx * cos - ry * sin,
          y: corner.y + rx * sin + ry * cos,
          heading: pose.heading + (delta * 180) / Math.PI,
        };
      }
      // Then out of the wall, so the touching corner is on it.
      const depth = depthIn(deepest(), wall.name);
      if (depth > 0) {
        pose = {
          ...pose,
          x: pose.x - wall.nx * (depth + WALL_GAP_MM),
          y: pose.y - wall.ny * (depth + WALL_GAP_MM),
        };
      }
    }
    return pose;
  }

  /**
   * The fixed objects and the objects it cannot push stop the robot, as the walls do: against a
   * flat face it turns about the corner that touches until it lies flat, then stays (see the
   * file's header). The objects it can push are moved by the physics engine, which steps between
   * this and `afterPush`.
   */
  private beforePush(
    next: { x: number; y: number; heading: number },
    forward: number,
    t: number,
  ): { x: number; y: number; heading: number } {
    const physics = this.physics!;
    const pose = this.resolve(next, forward, t, physics.fixed, 0, 'touch');
    physics.pushable?.setRobot(
      { xMm: pose.x, yMm: pose.y, headingDeg: pose.heading },
      this.partAngles(),
    );
    return pose;
  }

  /** After the physics engine's step: the objects the robot pushed, and those it is stuck in. */
  private afterPush(
    next: { x: number; y: number; heading: number },
    forward: number,
    t: number,
  ): { x: number; y: number; heading: number } {
    let pose = next;
    const pushable = this.physics!.pushable;
    if (pushable) {
      const footprints = pushable.footprints();
      const named = footprints.map((footprint, i) => ({
        name: pushable.solids[i]!.name,
        footprint,
      }));
      // Touching one it can push is only news; deeper than the tolerance, it is stuck. A glued
      // one moves with the claw.
      const glued = new Set(pushable.gluedIndices());
      const free = named.filter((_, i) => !glued.has(i));
      const rects = this.robotRects();
      if (rects) {
        pose = this.resolveRects(pose, t, free, rects, -1, 'touch');
        pose = this.resolveRects(pose, t, free, rects, STUCK_MM, 'stuck');
      } else {
        this.resolve(pose, forward, t, free, -1, 'touch');
        pose = this.resolve(pose, forward, t, free, STUCK_MM, 'stuck');
      }
      pushable.moved().forEach((mm, i) => {
        if (mm > PUSHED_MM && !this.pushed.has(i)) {
          this.pushed.add(i);
          this.contacts.push({ t, kind: 'push', what: pushable.solids[i]!.name });
        }
      });
    }
    return pose;
  }

  /**
   * The robot's body seen from above, without its moving parts; `null`: its outline. The moving
   * parts meet objects in the physics engine (held, and pushing), so a claw that squeezes an
   * object does not push the robot away from it.
   */
  private robotRects(): readonly RobotRect[] | null {
    const physics = this.physics;
    return physics?.bodyRects?.length ? physics.bodyRects : null;
  }

  /**
   * As `resolve`, for objects the robot can push, against each of the robot's part rectangles
   * that is as high as the object: an object only stands in the way of the parts it meets.
   */
  private resolveRects(
    next: { x: number; y: number; heading: number },
    t: number,
    obstacles: readonly { readonly name: string; readonly footprint: Footprint }[],
    rects: readonly RobotRect[],
    allowance: number,
    kind: 'touch' | 'stuck',
  ): { x: number; y: number; heading: number } {
    const seen = kind === 'touch' ? this.touching : this.stuck;
    let pose = { ...next };
    const heights = this.physics?.heights ?? [];
    const solids = this.physics?.pushable?.solids ?? [];
    for (const obstacle of obstacles) {
      const index = solids.findIndex((solid) => solid.name === obstacle.name);
      const height = heights[index] ?? Number.POSITIVE_INFINITY;
      let deepest: ReturnType<typeof contactWith> = null;
      for (const rect of rects) {
        if (rect.minZ >= height || rect.maxZ <= 0) continue;
        const contact = contactWith(
          { x: pose.x, y: pose.y, headingDeg: pose.heading, ...rect },
          obstacle.footprint,
        );
        if (contact && (!deepest || contact.depth > deepest.depth)) deepest = contact;
      }
      if (!deepest || deepest.depth <= Math.max(0, allowance)) {
        if (!deepest) seen.delete(obstacle.name);
        continue;
      }
      if (!seen.has(obstacle.name)) {
        seen.add(obstacle.name);
        this.contacts.push({ t, kind, what: obstacle.name });
      }
      if (allowance < 0) continue;
      // At most a little each step: an object put where it overlaps the robot does not throw it.
      const out = Math.min(STUCK_STEP_MM, deepest.depth - allowance + WALL_GAP_MM);
      pose = { ...pose, x: pose.x + deepest.normal.x * out, y: pose.y + deepest.normal.y * out };
    }
    return pose;
  }

  /**
   * Moves the robot out of each footprint it is more than `allowance` mm into (`allowance` < 0:
   * only notes the touch), turning it flat against a face it pushes into.
   */
  private resolve(
    next: { x: number; y: number; heading: number },
    forward: number,
    t: number,
    obstacles: readonly { readonly name: string; readonly footprint: Footprint }[],
    allowance: number,
    kind: 'touch' | 'stuck',
  ): { x: number; y: number; heading: number } {
    const outline = this.robot.outline;
    if (!outline) return next;
    const seen = kind === 'touch' ? this.touching : this.stuck;
    let pose = { ...next };
    const placed = () => ({ x: pose.x, y: pose.y, headingDeg: pose.heading, ...outline });
    for (const obstacle of obstacles) {
      let contact = contactWith(placed(), obstacle.footprint);
      if (!contact || contact.depth <= Math.max(0, allowance)) {
        if (!contact) seen.delete(obstacle.name);
        continue;
      }
      if (!seen.has(obstacle.name)) {
        seen.add(obstacle.name);
        this.contacts.push({ t, kind, what: obstacle.name });
      }
      if (allowance < 0) continue;
      const a = pose.heading * RAD;
      const sign = forward >= 0 ? 1 : -1;
      const dx = sign * Math.cos(a);
      const dy = sign * Math.sin(a);
      const nx = -contact.normal.x;
      const ny = -contact.normal.y;
      if (contact.face && dx * nx + dy * ny > SQUARING_COS) {
        const error = Math.atan2(dx * ny - dy * nx, dx * nx + dy * ny);
        const most = Math.abs(forward) / (outline.maxY - outline.minY);
        const delta = Math.max(-most, Math.min(most, error));
        const cos = Math.cos(delta);
        const sin = Math.sin(delta);
        const rx = pose.x - contact.point.x;
        const ry = pose.y - contact.point.y;
        pose = {
          x: contact.point.x + rx * cos - ry * sin,
          y: contact.point.y + rx * sin + ry * cos,
          heading: pose.heading + delta / RAD,
        };
        contact = contactWith(placed(), obstacle.footprint);
      }
      if (contact && contact.depth > allowance) {
        const out = contact.depth - allowance + WALL_GAP_MM;
        pose = { ...pose, x: pose.x + contact.normal.x * out, y: pose.y + contact.normal.y * out };
      }
    }
    return pose;
  }

  /**
   * A moving part's motor may not turn on into what holds its part (see `holds`): it is put back
   * to where it was held, and a hold ends when the motor turns the other way. Gives the motors
   * held this step.
   */
  private holdParts(before: ReadonlyMap<PortName, number>): Set<PortName> {
    const held = new Set<PortName>();
    const moving = this.physics?.moving ?? [];
    for (const [port, hold] of [...this.holds]) {
      const motor = this.motors.get(port);
      if (!motor) continue;
      const turned = motor.angle - (before.get(port) ?? motor.angle);
      const shaftTurned = motor.counterclockwise ? -turned : turned;
      if (Math.sign(shaftTurned) === -hold.sign && Math.abs(shaftTurned) > 1e-9) {
        // It turns back: free again, and a claw lets go.
        this.holds.delete(port);
        this.released.add(port);
        if (hold.gripped) {
          const parts = moving.flatMap((part, i) => (part.port === port ? [i] : []));
          for (const index of this.physics!.pushable?.release(parts) ?? []) {
            this.contacts.push({
              t: this.time,
              kind: 'release',
              what: this.physics!.pushable!.solids[index]!.name,
            });
          }
        }
        continue;
      }
      if (Math.sign(this.shaft(port) - hold.angle) === hold.sign) {
        // Back to where it was held.
        const back = hold.angle * (motor.counterclockwise ? -1 : 1);
        motor.angle = back;
        held.add(port);
      }
    }
    return held;
  }

  /** The moving parts' motors whose part presses into something after this step. */
  private heldAfterStep(): Set<PortName> {
    const held = new Set<PortName>();
    const world = this.physics?.pushable;
    const moving = this.physics?.moving ?? [];
    if (!world) return held;
    const released = new Set(this.released);
    this.released.clear();
    moving.forEach((part, i) => {
      // Held: deeper than the tolerance, and deeper than a step ago (a part that comes out of
      // what it squeezed is not held).
      const depth = world.depth(i);
      const before = released.has(part.port) ? depth : (this.partDepths[i] ?? 0);
      this.partDepths[i] = depth;
      if (held.has(part.port) || depth <= HELD_MM || depth <= before + 1e-3) return;
      const motor = this.motors.get(part.port);
      if (!motor) return;
      held.add(part.port);
      if (!this.holds.has(part.port)) {
        // Held: it may go back, not on. The sign is the way its shaft was turning.
        const speed = motor.counterclockwise ? -motor.speed : motor.speed;
        this.holds.set(part.port, {
          angle: this.shaft(part.port),
          sign: Math.sign(speed) || 1,
          gripped: false,
        });
      }
    });
    return held;
  }

  /**
   * A wheel that something stopped does not turn: its motor gets only what the wheel really did,
   * a motor slower than the stall speed while its reference is not is counting towards a stall,
   * and a drive base move waits while its wheels are held (see the file's header).
   */
  private blockWheels(
    before: ReadonlyMap<PortName, number>,
    reference: ReadonlyMap<PortName, number>,
    pose: { x: number; y: number; heading: number },
    ms: number,
    t: number,
    /** Moving parts' motors that something holds this step: they do not turn. */
    heldPorts: ReadonlySet<PortName> = new Set(),
  ): void {
    const dt = ms / 1000;
    const prev = this.pose;
    const really = (pose.heading - prev.heading) * RAD;
    const mid = prev.heading * RAD + really / 2;
    // What the wheels did for what the robot did (a drifting robot's wheels: ./drift.ts).
    const { forward, turn } = wheelsMove(
      this.drift,
      (pose.x - prev.x) * Math.cos(mid) + (pose.y - prev.y) * Math.sin(mid),
      really,
    );
    const half = this.robot.trackMm / 2;
    const achieved = new Map<PortName, number>([
      [this.robot.left, forward - turn * half],
      [this.robot.right, forward + turn * half],
    ]);
    const mmPerDegree = (Math.PI * this.robot.wheelDiameterMm) / 360;
    const ratios: number[] = [];
    for (const [port, motor] of this.motors) {
      const turned = motor.angle - (before.get(port) ?? motor.angle);
      const done = achieved.get(port);
      let ratio = 1;
      if (done !== undefined && Math.abs(turned) > 1e-9) {
        // The program's degrees to the wheel's forward travel, as in step().
        const shaft = motor.counterclockwise ? -turned : turned;
        const mirrored = (port === this.robot.left ? 'left' : 'right') === this.robot.mirrored;
        const told = (mirrored ? -shaft : shaft) * mmPerDegree;
        ratio = Math.max(0, Math.min(1, done / told));
        if (ratio > 1 - 1e-9) ratio = 1;
        if (ratio < 1) {
          motor.angle = (before.get(port) ?? motor.angle) + turned * ratio;
          // A motor's own move waits too, as the drive base's does below.
          if (!motor.driven && motor.command.kind === 'move') motor.command.t0 += (1 - ratio) * ms;
        }
        if (motor.driven) ratios.push(ratio);
      }
      if (heldPorts.has(port) && done === undefined) {
        // A moving part's motor that something holds: it stays where it was held.
        const hold = this.holds.get(port);
        if (hold) motor.angle = hold.angle * (motor.counterclockwise ? -1 : 1);
        ratio = 0;
        if (!motor.driven && motor.command.kind === 'move') motor.command.t0 += ms;
      }
      motor.measured = (turned * ratio) / dt;
      const wanted = Math.abs(reference.get(port) ?? 0);
      if (wanted >= STALL_SPEED && Math.abs(motor.measured) < STALL_SPEED) {
        const was = motor.stallMs;
        motor.stallMs += ms;
        if (was < STALL_MS && motor.stallMs >= STALL_MS) {
          this.contacts.push({ t, kind: 'stall', what: port });
          this.gripWith(port, t);
        }
      } else {
        motor.stallMs = 0;
      }
    }
    const drive = this.drive;
    if (!drive) return;
    if (drive.command.kind === 'idle') {
      drive.stallDistanceMs = 0;
      drive.stallHeadingMs = 0;
    } else {
      const l = this.motor(drive.left);
      const r = this.motor(drive.right);
      const refL = reference.get(drive.left) ?? 0;
      const refR = reference.get(drive.right) ?? 0;
      const held = (ref: number, got: number) =>
        Math.abs(ref) >= STALL_SPEED && Math.abs(got) < STALL_SPEED;
      const was = this.driveStalled();
      drive.stallDistanceMs = held((refL + refR) / 2, (l.measured + r.measured) / 2)
        ? drive.stallDistanceMs + ms
        : 0;
      drive.stallHeadingMs = held((refL - refR) / 2, (l.measured - r.measured) / 2)
        ? drive.stallHeadingMs + ms
        : 0;
      if (!was && this.driveStalled()) this.contacts.push({ t, kind: 'stall', what: 'drive base' });
    }
    if (drive.command.kind !== 'move' || ratios.length === 0) return;
    const held = ratios.reduce((sum, r) => sum + r, 0) / ratios.length;
    if (held >= 1 - 1e-9) return;
    // The trajectory waits while the wheels are held, and takes what the wall did to the other
    // control as its own (see the file's header).
    const command = drive.command;
    command.t0 += (1 - held) * ms;
    const now = this.counted(drive);
    if (!command.heading) command.startHeading = now.heading;
    if (!command.distance) command.startDistance = now.distance;
  }

  /** A moving part's motor stalled: what its parts hold between them is glued (13d, D3). */
  private gripWith(port: PortName, t: number): void {
    const world = this.physics?.pushable;
    const moving = this.physics?.moving ?? [];
    const parts = moving.flatMap((part, i) => (part.port === port ? [i] : []));
    if (!world || parts.length === 0) return;
    const gripped = world.grip(parts);
    if (gripped.length === 0) return;
    const hold = this.holds.get(port);
    if (hold) hold.gripped = true;
    else this.holds.set(port, { angle: this.shaft(port), sign: 1, gripped: true });
    for (const index of gripped) {
      this.contacts.push({ t, kind: 'grip', what: world.solids[index]!.name });
    }
  }

  /** The last frame, so playback ends where the robot did. */
  finish(): void {
    if (this.frames.at(-1)?.t !== this.time) this.record();
  }
}
