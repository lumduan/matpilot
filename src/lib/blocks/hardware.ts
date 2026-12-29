/**
 * What the program needs plugged in, against what the connected hub sees (asked for after the
 * maintainer's Xbox try on 2026-11-08: the ready-made controller group made a motor on port C,
 * port C was empty, so the program stopped on its first Setup line, before it even looked for
 * the controller, and the page said nothing).
 *
 * Making a device on a port with nothing in it raises OSError (ENODEV) at once, with Pybricks'
 * message "A sensor or motor is not connected to the specified port", at pybricks-micropython
 * v4.1.3 (FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/):
 * a motor, FW pybricks/common/pb_type_motor.c#L121-L126; a sensor, FW
 * pybricks/common/pb_type_device.c#L169-L195; the message, FW pybricks/util_pb/pb_error.c#L73-L79 #L115-L117.
 * The Setup section makes every device before anything else runs, so one missing device stops
 * the whole program.
 */
import type { PortHint, PortHints } from './fields/hints';
import type { PortDeviceKind } from './generator-context';
import { sentenceText } from './language';
import type { PortName } from './pybricks';

/** One device the program makes on a port. */
export interface HardwareUse {
  readonly port: PortName;
  readonly device: PortDeviceKind;
  /** The block to show; `null` when the robot chosen above the blocks sets it. */
  readonly blockId: string | null;
  readonly tabId: string;
  /** What needs it, for a message: a block's words, a set-up name, or a wheel. */
  readonly what: string;
  /** A drive base's wheel motor: which wheel. */
  readonly wheel?: 'left' | 'right';
}

/** A port whose device is not what the program needs. */
export interface HardwareWarning {
  readonly blockId: string | null;
  readonly tabId: string;
  readonly message: string;
}

const KIND: Readonly<Record<PortDeviceKind, PortHint['kind']>> = {
  Motor: 'motor',
  ColorSensor: 'color',
  UltrasonicSensor: 'distance',
  ForceSensor: 'force',
};

const LABEL: Readonly<Record<PortDeviceKind, string>> = {
  Motor: 'a motor',
  ColorSensor: 'a colour sensor',
  UltrasonicSensor: 'a distance sensor',
  ForceSensor: 'a touch sensor',
};

/**
 * The ports where the hub sees nothing, or another device, than the program needs. A port the
 * hub has not reported (no hub, or live values off) is not checked.
 */
export function hardwareWarnings(
  uses: readonly HardwareUse[],
  hints: PortHints,
): HardwareWarning[] {
  const warnings: HardwareWarning[] = [];
  const done = new Set<PortName>();
  for (const use of uses) {
    if (done.has(use.port)) continue;
    const hint = hints[use.port];
    if (hint === undefined) continue;
    const needed = LABEL[use.device];
    if (hint === null) {
      done.add(use.port);
      warnings.push({
        blockId: use.blockId,
        tabId: use.tabId,
        message: sentenceText(
          'Port {port} is empty, but {what} needs {needed} there. The program would stop as soon as it starts. Plug {needed} into {port}, or choose another port.',
          { port: use.port, what: use.what, needed: sentenceText(needed) },
        ),
      });
    } else if (hint.kind !== KIND[use.device]) {
      done.add(use.port);
      warnings.push({
        blockId: use.blockId,
        tabId: use.tabId,
        message: sentenceText(
          'Port {port} has a {device}, but {what} needs {needed} there. Plug {needed} into {port}, or choose another port.',
          { port: use.port, device: hint.name, what: use.what, needed: sentenceText(needed) },
        ),
      });
    }
  }
  return warnings;
}

/** A device by its port: what the program made there. */
export interface DeviceAt {
  readonly port: PortName;
  readonly device: PortDeviceKind;
}

type Files = readonly { readonly name: string; readonly code: string }[];

const DEVICE_LINE = /^\s*(\w+) = (Motor|ColorSensor|UltrasonicSensor|ForceSensor)\((\w+)\b/;
const DRIVE_LINE = /^\s*(\w+) = DriveBase\((\w+), (\w+)\b/;

/**
 * The device a line of the program's Setup makes, and the port Config gives it; `null` for any
 * other line. A run on the hub that stopped here with ENODEV found nothing, or something else, on
 * that port (FW above; ./why-stopped.ts says so).
 */
export function madeOn(line: string, files: Files): (DeviceAt & { readonly name: string }) | null {
  const made = DEVICE_LINE.exec(line);
  if (!made) return null;
  const [, name, device, constant] = made as unknown as [string, string, PortDeviceKind, string];
  const config = new RegExp(`^${constant} = Port\\.([A-F])$`, 'm');
  const port = files.map((each) => config.exec(each.code)?.[1]).find(Boolean) as
    PortName | undefined;
  return port ? { port, device, name } : null;
}

/**
 * The devices a line of the program uses, by the names Setup gave them, in port order: the drive
 * base (`robot`) is its two wheels' motors.
 */
export function devicesOf(line: string, files: Files): DeviceAt[] {
  const named = new Map<string, readonly DeviceAt[]>();
  const lines = files.flatMap((each) => each.code.split('\n'));
  for (const each of lines) {
    const made = madeOn(each, files);
    if (made) named.set(made.name, [{ port: made.port, device: made.device }]);
  }
  for (const each of lines) {
    const drive = DRIVE_LINE.exec(each);
    if (!drive) continue;
    named.set(
      drive[1]!,
      [drive[2]!, drive[3]!].flatMap((wheel) => named.get(wheel) ?? []),
    );
  }
  const code = line.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, "''");
  const found = new Map<PortName, DeviceAt>();
  for (const [name, devices] of named) {
    // Not by looking behind (`(?<!…)`): Safari before 16.4 cannot read a script that does.
    if (!new RegExp(`(?:^|[^\\w.])(?:setup\\.)?${name}\\b`).test(code)) continue;
    for (const device of devices) found.set(device.port, device);
  }
  return [...found.values()].sort((a, b) => a.port.localeCompare(b.port));
}
