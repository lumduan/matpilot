/**
 * Putting what a LEGO model says into a robot profile (ADR 0017). A model has no ports: the child
 * picks one for each motor and sensor, starting from the robot's own ports where they match.
 */
import { PORTS, type PortName } from '../blocks/pybricks';
import { newRobot, type RobotModel, type RobotProfile } from '../robots/profile';
import type { MovingPart } from './moving';
import type { ModelRobot } from './robot-from-model';

export interface ModelChoices {
  readonly left: PortName;
  readonly right: PortName;
  /** The motors that do not drive a wheel, in the order of `ModelRobot.motors`. */
  readonly motors: readonly { readonly port: PortName; readonly name: string }[];
  /** One port for each sensor, in the order of `ModelRobot.sensors`. */
  readonly sensors: readonly PortName[];
}

/** Which of `defaultChoices`' ports nobody chose: a model does not say where a cable goes. */
export interface GuessedPorts {
  /** Both wheels' ports: a robot nobody has given a port yet still has a new robot's. */
  readonly wheels: boolean;
  readonly motors: readonly boolean[];
  readonly sensors: readonly boolean[];
}

/** A robot nobody has given a port, a motor, a sensor or a model yet. */
export function noPortsYet(robot: RobotProfile): boolean {
  const { drive } = newRobot();
  return (
    robot.motors.length === 0 &&
    robot.sensors.length === 0 &&
    !robot.model &&
    robot.drive.left === drive.left &&
    robot.drive.right === drive.right
  );
}

/** Ports to start from: the robot's own where a motor or sensor matches, then free ones. */
export function defaultChoices(found: ModelRobot, robot: RobotProfile): ModelChoices {
  return portsToStart(found, robot).choices;
}

/** `defaultChoices`, and which of its ports are only guesses. */
export function portsToStart(
  found: ModelRobot,
  robot: RobotProfile,
): { readonly choices: ModelChoices; readonly guessed: GuessedPorts } {
  const used = new Set<PortName>([robot.drive.left, robot.drive.right]);
  const free = () => {
    const port = PORTS.find((each) => !used.has(each)) ?? 'F';
    used.add(port);
    return port;
  };
  const sensorsLeft = robot.sensors.map((sensor, index) => ({ sensor, index }));
  const sensors = found.sensors.map((sensor) => {
    const match = sensorsLeft
      .filter((each) => each.sensor.type === sensor.sensor && !used.has(each.sensor.port))
      .sort(
        (p, q) =>
          Math.hypot(p.sensor.xMm - sensor.xMm, p.sensor.yMm - sensor.yMm) -
          Math.hypot(q.sensor.xMm - sensor.xMm, q.sensor.yMm - sensor.yMm),
      )[0];
    if (match) {
      used.add(match.sensor.port);
      sensorsLeft.splice(sensorsLeft.indexOf(match), 1);
      return match.sensor.port;
    }
    return null;
  });
  const others = found.motors.filter((motor) => motor.drives === null);
  const motors = others.map((_, index) => {
    const mine = robot.motors[index];
    if (mine && !used.has(mine.port)) {
      used.add(mine.port);
      return { port: mine.port, name: mine.name };
    }
    return null;
  });
  return {
    choices: {
      left: robot.drive.left,
      right: robot.drive.right,
      sensors: sensors.map((port) => port ?? free()),
      motors: motors.map((motor, index) => motor ?? { port: free(), name: `Motor ${index + 1}` }),
    },
    guessed: {
      wheels: noPortsYet(robot),
      sensors: sensors.map((port) => port === null),
      motors: motors.map((motor) => motor === null),
    },
  };
}

/**
 * The moving parts after the motors' ports change (ADR 0037 D7): a part turned by a motor whose
 * port changed moves with it, so a claw stays on its motor when the hub fills the ports in or the
 * child picks another. A port two motors shared before is left as it is: which one turned the part
 * cannot be told.
 */
export function movingFollowsPorts(
  moving: readonly MovingPart[],
  before: ModelChoices,
  after: ModelChoices,
): readonly MovingPart[] {
  const pairs: [PortName, PortName][] = [
    [before.left, after.left],
    [before.right, after.right],
    ...before.motors.map((motor, index): [PortName, PortName] => [
      motor.port,
      after.motors[index]?.port ?? motor.port,
    ]),
  ];
  const moves = new Map<PortName, PortName | null>();
  for (const [from, to] of pairs) {
    moves.set(from, moves.has(from) && moves.get(from) !== to ? null : to);
  }
  let changed = false;
  const next = moving.map((part) => {
    const to = moves.get(part.port);
    if (!to || to === part.port) return part;
    changed = true;
    return { ...part, port: to };
  });
  return changed ? next : moving;
}

/**
 * The robot with the model's numbers and the chosen ports. Its name, notes, speeds, mass and
 * measured drift stay: they belong to the real robot.
 */
export function applyModel(
  robot: RobotProfile,
  found: ModelRobot,
  choices: ModelChoices,
  model: RobotModel,
): RobotProfile {
  return {
    ...robot,
    body: {
      widthMm: found.body.widthMm,
      lengthMm: found.body.lengthMm,
      heightMm: found.body.heightMm,
      axleFromBackMm: found.body.axleFromBackMm,
    },
    wheels: {
      diameterMm: found.wheels.diameterMm,
      widthMm: found.wheels.widthMm,
      trackMm: found.wheels.trackMm,
    },
    drive: {
      left: choices.left,
      right: choices.right,
      mirrored: found.drive.mirrored,
      motor: found.drive.motor ?? robot.drive.motor,
    },
    motors: choices.motors.map((motor) => ({ port: motor.port, name: motor.name })),
    sensors: found.sensors.map((sensor, index) => ({
      type: sensor.sensor,
      port: choices.sensors[index] ?? 'F',
      xMm: sensor.xMm,
      yMm: sensor.yMm,
      facing: sensor.facing,
    })),
    // ADR 0020, D6 as amended on 2026-12-01: a robot not yet weighed takes its parts' published
    // weights added up; a weight typed on the Robots page (a kitchen scale's) stays.
    massG:
      robot.massG === null && found.weight.grams > 0 ? Math.round(found.weight.grams) : robot.massG,
    model,
  };
}

/** What changes, for the child to see before using the numbers. */
export function modelChanges(
  robot: RobotProfile,
  next: RobotProfile,
): { readonly label: string; readonly now: string; readonly next: string }[] {
  const mm = (value: number) => `${value} mm`;
  const rows: { label: string; now: string; next: string }[] = [
    { label: 'Width', now: mm(robot.body.widthMm), next: mm(next.body.widthMm) },
    { label: 'Length', now: mm(robot.body.lengthMm), next: mm(next.body.lengthMm) },
    { label: 'Height', now: mm(robot.body.heightMm), next: mm(next.body.heightMm) },
    {
      label: 'Axle from the back',
      now: mm(robot.body.axleFromBackMm),
      next: mm(next.body.axleFromBackMm),
    },
    { label: 'Wheel diameter', now: mm(robot.wheels.diameterMm), next: mm(next.wheels.diameterMm) },
    { label: 'Wheel width', now: mm(robot.wheels.widthMm), next: mm(next.wheels.widthMm) },
    { label: 'Axle track', now: mm(robot.wheels.trackMm), next: mm(next.wheels.trackMm) },
    {
      label: 'Turned-round drive motor',
      now: robot.drive.mirrored,
      next: next.drive.mirrored,
    },
    { label: 'Drive motors', now: robot.drive.motor, next: next.drive.motor },
    { label: 'Other motors', now: String(robot.motors.length), next: String(next.motors.length) },
    { label: 'Sensors', now: String(robot.sensors.length), next: String(next.sensors.length) },
    {
      label: 'Weight',
      now: robot.massG === null ? 'not set' : `${robot.massG} g`,
      next: next.massG === null ? 'not set' : `about ${next.massG} g`,
    },
  ];
  return rows.filter((row) => row.now !== row.next);
}
