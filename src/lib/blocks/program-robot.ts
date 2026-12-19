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
 *   program that is opened, pasted, undone, read back from Python or handed over keeps its ports).
 *
 * Pure: the page passes the Robots page's robots in (src/hooks/useRobots.ts).
 */
import type { HardwareUse } from './hardware';
import type { DriveSource, ProgramDrive } from './generator';
import { PORTS, type PortName } from './pybricks';
import { robotProblems, type RobotProfile, type SensorType } from '../robots/profile';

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
