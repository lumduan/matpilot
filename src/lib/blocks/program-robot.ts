/**
 * The robot a block program is for, and the ports it will use (ADR 0016, D4, as amended on
 * 2026-12-18 after a real robot drove backward: its program had no robot, so it drove on
 * MatPilot's default ports, left A and right B, on a robot wired left B and right A, and nothing
 * on the page said so).
 *
 * - `portsSummary`: the ports the program will use, and where each comes from, shown beside the
 *   Blocks page's Robot choice at all times (decision 1);
 * - `robotChoices`: the robots a program without one is offered, the one last opened on the Robots
 *   page first (decision 2), and asked about before Run sends it to the hub (`asksBeforeRun`,
 *   decision 3);
 * - `newProgramRobot`: the robot a new program starts with (decision 4);
 * - `robotSensorPorts` and `robotPorts`: the robot's sensors of a kind, left to right, and every
 *   port it uses, from which a sensor block the child adds takes its port (the amendment of
 *   2026-12-19, ./simple-toolbox.ts and ./toolbox.ts; only the toolbox's flyouts use them, so a
 *   program that is opened, pasted, undone, read back from Python or handed over keeps its ports);
 * - `robotRoles`, `robotPortMoves` and `blockPortMoves`: what each of a robot's ports is for, and,
 *   when the child chooses another robot, the blocks' ports that can move to the new robot's port
 *   for the same thing (the left wheel's to the left wheel's, the left colour sensor's to the left
 *   one's), which the page offers to do, never by itself (the amendment of 2026-12-19, "Move these
 *   blocks"; ./editor.ts `moveBlockPorts`).
 *
 * Pure: the page passes the Robots page's robots in (src/hooks/useRobots.ts).
 */
import type { HardwareUse } from './hardware';
import type { DriveSource, ProgramDrive } from './generator';
import { PORTS, type PortName } from './pybricks';
import { robotProblems, SENSOR_TYPES, type RobotProfile, type SensorType } from '../robots/profile';

/** A kind of device the program makes on a port, besides the wheels. */
export type DeviceKind = 'color' | 'distance' | 'force' | 'motor';

/** The order the summary lists them in: the sensors, then the other motors. */
export const DEVICE_KINDS: readonly DeviceKind[] = ['color', 'distance', 'force', 'motor'];

const KIND: Readonly<Record<HardwareUse['device'], DeviceKind>> = {
  ColorSensor: 'color',
  UltrasonicSensor: 'distance',
  ForceSensor: 'force',
  Motor: 'motor',
};

/**
 * Where a device's port comes from: the program's robot has that device there (`robot`); there is
 * no robot, so it is the block's own port (`blocks`, which starts at MatPilot's bench layout); or
 * the robot has no such device on that port (`not-on-robot`, which the page marks).
 */
export type PortOrigin = 'robot' | 'blocks' | 'not-on-robot';

export interface DevicePorts {
  readonly kind: DeviceKind;
  /** In port order, each once. */
  readonly ports: readonly { readonly port: PortName; readonly origin: PortOrigin }[];
}

export interface PortsSummary {
  readonly drive: {
    readonly left: PortName;
    readonly right: PortName;
    readonly from: DriveSource;
  };
  /** The robot's name, when the program has one. */
  readonly robotName: string | null;
  /** The devices the program's blocks make on ports, by kind, in `DEVICE_KINDS` order. */
  readonly devices: readonly DevicePorts[];
  /**
   * The page shows the summary as a warning: the wheels are on MatPilot's default ports (no
   * robot and no "set movement motors"), or a block uses a port where the robot has no such
   * device.
   */
  readonly warn: boolean;
}

/** MatPilot's default wheel ports (../blocks/generator.ts, DEFAULT_MOVEMENT). */
const DEFAULT_DRIVE = { left: 'A', right: 'B', from: 'default' } as const;

/** Whether the robot has this kind of device on this port (a wheel's motor is a motor). */
function robotHas(robot: RobotProfile, kind: DeviceKind, port: PortName): boolean {
  if (kind === 'motor') {
    return (
      robot.motors.some((motor) => motor.port === port) ||
      port === robot.drive.left ||
      port === robot.drive.right
    );
  }
  return robot.sensors.some((sensor) => sensor.type === kind && sensor.port === port);
}

/**
 * The ports the program will use: its wheels (from `drive`, the generator's), and the sensors and
 * motors its blocks make (`hardware`, the generator's list, less the drive base's wheels). `drive`
 * is `null` while the blocks are still loading: the wheels are then the robot's, or the default.
 */
export function portsSummary(
  robot: RobotProfile | null,
  drive: ProgramDrive | null,
  hardware: readonly HardwareUse[],
): PortsSummary {
  const wheels = drive
    ? { left: drive.left, right: drive.right, from: drive.portsFrom }
    : robot
      ? { left: robot.drive.left, right: robot.drive.right, from: 'robot' as const }
      : DEFAULT_DRIVE;
  const byKind = new Map<DeviceKind, Map<PortName, PortOrigin>>();
  for (const use of hardware) {
    if (use.wheel) continue;
    const kind = KIND[use.device];
    const ports = byKind.get(kind) ?? new Map<PortName, PortOrigin>();
    if (!ports.has(use.port)) {
      ports.set(
        use.port,
        robot ? (robotHas(robot, kind, use.port) ? 'robot' : 'not-on-robot') : 'blocks',
      );
    }
    byKind.set(kind, ports);
  }
  const devices = DEVICE_KINDS.flatMap((kind) => {
    const ports = byKind.get(kind);
    if (!ports) return [];
    return [
      {
        kind,
        ports: [...ports]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([port, origin]) => ({ port, origin })),
      },
    ];
  });
  return {
    drive: wheels,
    robotName: robot?.name ?? null,
    devices,
    warn:
      wheels.from === 'default' ||
      devices.some((each) => each.ports.some((port) => port.origin === 'not-on-robot')),
  };
}

/** A robot that can be chosen for a program: one with nothing to fix on the Robots page. */
export const usableRobot = (robot: RobotProfile) => robotProblems(robot).length === 0;

/**
 * The robots to offer a program that has none (the notice, and the question before Run): every
 * robot that can be chosen, the one last opened on the Robots page first.
 */
export function robotChoices(
  robots: readonly RobotProfile[],
  openId: string | null,
): RobotProfile[] {
  const usable = robots.filter(usableRobot);
  const open = usable.find((robot) => robot.id === openId);
  return open ? [open, ...usable.filter((robot) => robot !== open)] : usable;
}

/**
 * The robot a new program starts with (the first visit with nothing kept, or Start over): the one
 * last opened on the Robots page, else the first robot there, else none. A program that is opened
 * (a file, GitHub, the copy kept in this browser) keeps its own robot instead, none included.
 */
export function newProgramRobot(
  robots: readonly RobotProfile[],
  openId: string | null,
): RobotProfile | null {
  return robotChoices(robots, openId)[0] ?? null;
}

/**
 * Whether Run on the hub asks first which robot the program is for: it has none, and the Robots
 * page has one it could be for. Nothing goes to the hub until the question is answered.
 */
export function asksBeforeRun(
  programRobot: RobotProfile | null,
  robots: readonly RobotProfile[],
): boolean {
  return programRobot === null && robots.some(usableRobot);
}

/**
 * The robot's sensors of this kind, in the order a new block takes them (the amendment of
 * 2026-12-19): from the robot's left to its right (the larger `yMm` first, the ROBOT frame's +y
 * being its left), sensors level with each other in port order. A block for one sensor takes the
 * first, the one on the robot's left; a block for a left and a right sensor takes the first and
 * the last. Each port once.
 */
export function robotSensorPorts(robot: RobotProfile, kind: SensorType): PortName[] {
  const ports: PortName[] = [];
  for (const sensor of robot.sensors
    .filter((each) => each.type === kind)
    .sort((a, b) => b.yMm - a.yMm || a.port.localeCompare(b.port))) {
    if (!ports.includes(sensor.port)) ports.push(sensor.port);
  }
  return ports;
}

/** Every port the robot uses: its wheels, its other motors and its sensors, in port order. */
export function robotPorts(robot: RobotProfile): PortName[] {
  const used = new Set<PortName>([
    robot.drive.left,
    robot.drive.right,
    ...robot.motors.map((motor) => motor.port),
    ...robot.sensors.map((sensor) => sensor.port),
  ]);
  return PORTS.filter((port) => used.has(port));
}

/**
 * Where a sensor is among the robot's sensors of its kind: the one on its left and the one on its
 * right of two or more (from `robotSensorPorts`), those between them in the middle; `null` when it
 * is the only one, or when they are level with each other, so neither is the left one.
 */
export type SensorSide = 'left' | 'right' | 'middle' | null;

/** What one of a robot's ports is for. */
export type PortRole =
  | { readonly kind: 'wheel'; readonly side: 'left' | 'right' }
  /** A motor that is not a drive wheel, by the name the Robots page gives it ("claw"). */
  | { readonly kind: 'motor'; readonly name: string }
  | { readonly kind: SensorType; readonly side: SensorSide };

/** Whether the robot's sensors of this kind each sit at another place from left to right. */
function sidesKnown(robot: RobotProfile, kind: SensorType): boolean {
  const sides = robot.sensors.filter((sensor) => sensor.type === kind).map((sensor) => sensor.yMm);
  return new Set(sides).size === sides.length;
}

/**
 * What each port of the robot is for: its wheels, its other motors and its sensors (a sensor's
 * side among those of its kind, left to right as `robotSensorPorts` takes them). A port the robot
 * does not use is not in the map.
 */
export function robotRoles(robot: RobotProfile): Map<PortName, PortRole> {
  const roles = new Map<PortName, PortRole>([
    [robot.drive.left, { kind: 'wheel', side: 'left' }],
    [robot.drive.right, { kind: 'wheel', side: 'right' }],
  ]);
  for (const motor of robot.motors) {
    if (!roles.has(motor.port)) roles.set(motor.port, { kind: 'motor', name: motor.name });
  }
  for (const { value: kind } of SENSOR_TYPES) {
    const ports = robotSensorPorts(robot, kind);
    const sided = ports.length >= 2 && sidesKnown(robot, kind);
    ports.forEach((port, index) => {
      if (roles.has(port)) return;
      const side: SensorSide = !sided
        ? null
        : index === 0
          ? 'left'
          : index === ports.length - 1
            ? 'right'
            : 'middle';
      roles.set(port, { kind, side });
    });
  }
  return roles;
}

/** One port's blocks moved to another robot's port for the same thing. */
export interface PortMove {
  readonly from: PortName;
  readonly to: PortName;
  /** What it is for, on the robot the blocks were for. */
  readonly role: PortRole;
}

/** A motor's name as two robots are compared by it: "Claw " and "claw" are the same. */
const motorKey = (name: string) => name.trim().toLowerCase();

/**
 * The other motors of two robots that are the same motor: those with the same name, each name
 * once on each robot; then, when each robot has exactly one motor left, those two.
 */
function sameMotors(from: RobotProfile, to: RobotProfile): [PortName, PortName][] {
  const once = (robot: RobotProfile) => {
    const counts = new Map<string, number>();
    for (const motor of robot.motors) {
      counts.set(motorKey(motor.name), (counts.get(motorKey(motor.name)) ?? 0) + 1);
    }
    return (motor: RobotProfile['motors'][number]) => counts.get(motorKey(motor.name)) === 1;
  };
  const [fromOnce, toOnce] = [once(from), once(to)];
  const pairs: [PortName, PortName][] = [];
  const done = new Set<RobotProfile['motors'][number]>();
  for (const motor of from.motors.filter(fromOnce)) {
    const same = to.motors.find(
      (each) => toOnce(each) && motorKey(each.name) === motorKey(motor.name),
    );
    if (same) {
      pairs.push([motor.port, same.port]);
      done.add(motor).add(same);
    }
  }
  const [leftFrom, leftTo] = [
    from.motors.filter((motor) => !done.has(motor)),
    to.motors.filter((motor) => !done.has(motor)),
  ];
  if (leftFrom.length === 1 && leftTo.length === 1)
    pairs.push([leftFrom[0]!.port, leftTo[0]!.port]);
  return pairs;
}

/**
 * Where each of `from`'s ports goes on `to`, by what it is for, only where that is certain (the
 * amendment of 2026-12-19, "Move these blocks"): the left wheel to the left wheel and the right to
 * the right; a sensor kind of which both robots have as many, one to one from left to right (two
 * or more only when each robot's sit at other places from left to right, so the left one is
 * known); the other motors by their names, or the one to the one. A port whose device has no such
 * counterpart on `to` is left out, as is a port that stays the same.
 */
export function robotPortMoves(from: RobotProfile, to: RobotProfile): PortMove[] {
  const roles = robotRoles(from);
  const pairs: [PortName, PortName][] = [
    [from.drive.left, to.drive.left],
    [from.drive.right, to.drive.right],
  ];
  for (const { value: kind } of SENSOR_TYPES) {
    const [old, next] = [robotSensorPorts(from, kind), robotSensorPorts(to, kind)];
    if (old.length === 0 || old.length !== next.length) continue;
    if (old.length > 1 && !(sidesKnown(from, kind) && sidesKnown(to, kind))) continue;
    old.forEach((port, index) => pairs.push([port, next[index]!]));
  }
  pairs.push(...sameMotors(from, to));
  const moves: PortMove[] = [];
  for (const [port, target] of pairs) {
    const role = roles.get(port);
    if (port === target || !role || moves.some((move) => move.from === port)) continue;
    moves.push({ from: port, to: target, role });
  }
  return moves.sort((a, b) => a.from.localeCompare(b.from));
}

/** A port a block names, and the kind of device the block wants there (./port-fields.ts). */
export interface PortUse {
  readonly port: PortName;
  readonly kind: DeviceKind;
}

/** Whether a block that wants this kind of device uses the device the robot has for `role`. */
const usesRole = (role: PortRole, kind: DeviceKind) =>
  role.kind === 'wheel' || role.kind === 'motor' ? kind === 'motor' : role.kind === kind;

/**
 * The moves that change the program's blocks (`uses`: every port its blocks name, with the kind of
 * device each block wants there): those of a port whose blocks all use the old robot's device on
 * it (a motor block on its claw's port, a colour block on its colour sensor's; a colour block on
 * the claw's port is not on the robot's device, so its port stays), less any that would put a
 * block on a port another block keeps (a port with no counterpart stays as it is, and two devices
 * never end up on one port).
 */
export function blockPortMoves(moves: readonly PortMove[], uses: readonly PortUse[]): PortMove[] {
  const used = [...new Set(uses.map((use) => use.port))];
  let kept = moves.filter(
    (move) =>
      used.includes(move.from) &&
      uses.every((use) => use.port !== move.from || usesRole(move.role, use.kind)),
  );
  for (;;) {
    const moving = new Set(kept.map((move) => move.from));
    const staying = used.filter((port) => !moving.has(port));
    const next = kept.filter((move) => !staying.includes(move.to));
    if (next.length === kept.length) return kept;
    kept = next;
  }
}
