/**
 * The ports a block's fields name, and moving them (ADR 0016, amendment of 2026-12-19, "Move these
 * blocks"): a port picker (./fields/port.ts `FieldPort`, the ⊕ motors' too), the two wheels of
 * "set movement motors" (`FieldPortPair`), the Controller's motors (`FieldMotorSet`) and a detailed
 * "set up" block's port (a plain dropdown, ./definitions.ts).
 *
 * Only the Blocks page's "Move these blocks to …'s ports?" moves them, when the child presses it.
 */
import * as Blockly from 'blockly/core';
import {
  FieldMotorSet,
  FieldPort,
  FieldPortPair,
  formatMotorSet,
  parseMotorSet,
} from './fields/port';
import type { DeviceKind, PortUse } from './program-robot';
import { DEVICES, DEVICE_TYPES, PORTS, type DeviceType, type PortName } from './pybricks';

/** The kind of device a detailed "set up" block makes, by its type. */
const SETUP_KIND: ReadonlyMap<string, DeviceKind> = new Map(
  DEVICE_TYPES.map((type: DeviceType) => [
    DEVICES[type].setupBlock,
    (
      {
        Motor: 'motor',
        ColorSensor: 'color',
        UltrasonicSensor: 'distance',
        ForceSensor: 'force',
      } as const
    )[type],
  ]),
);

const isPort = (value: unknown): value is PortName =>
  typeof value === 'string' && (PORTS as readonly string[]).includes(value);

/** A field that names ports: how to read them, the device it wants, and its value moved. */
interface PortsField {
  readonly field: Blockly.Field;
  readonly ports: readonly PortName[];
  /** `null`: a port picker that does not say (none of MatPilot's blocks). */
  readonly kind: DeviceKind | null;
  readonly moved: (to: (port: PortName) => PortName) => string;
}

function portsFields(block: Blockly.Block): PortsField[] {
  const found: PortsField[] = [];
  for (const input of block.inputList) {
    for (const field of input.fieldRow) {
      const value = field.getValue() as unknown;
      if (typeof value !== 'string') continue;
      const setup = field.name === 'PORT' ? SETUP_KIND.get(block.type) : undefined;
      if (field instanceof FieldPort || setup) {
        const want = field instanceof FieldPort ? field.deviceKind() : setup;
        const kind = want === 'other' || want === undefined ? null : want;
        if (isPort(value)) found.push({ field, ports: [value], kind, moved: (to) => to(value) });
      } else if (field instanceof FieldPortPair) {
        const pair = [value[0], value[1]];
        if (pair.every(isPort)) {
          const [left, right] = pair as [PortName, PortName];
          found.push({
            field,
            ports: [left, right],
            kind: 'motor',
            moved: (to) => `${to(left)}${to(right)}`,
          });
        }
      } else if (field instanceof FieldMotorSet) {
        const motors = parseMotorSet(value);
        found.push({
          field,
          ports: motors.map((motor) => motor.port),
          kind: 'motor',
          moved: (to) =>
            formatMotorSet(motors.map((motor) => ({ ...motor, port: to(motor.port) }))),
        });
      }
    }
  }
  return found;
}

/** The ports a block's own fields name (not its inputs' blocks), in the order it shows them. */
export function blockPorts(block: Blockly.Block): PortName[] {
  return portsFields(block).flatMap((each) => each.ports);
}

/**
 * The ports a block's own fields name, each with the kind of device the block wants there (a
 * port picker that does not say is left out: its port is never moved, see `moveBlockPorts`).
 */
export function blockPortUses(block: Blockly.Block): PortUse[] {
  return portsFields(block).flatMap((each) =>
    each.kind ? each.ports.map((port) => ({ port, kind: each.kind! })) : [],
  );
}

/**
 * Moves the block's ports: each port `move` has goes to its new port, the others stay. Fires
 * Blockly's change events, so the caller groups them into one change for Undo. Returns whether
 * the block changed.
 */
export function moveBlockPorts(
  block: Blockly.Block,
  move: ReadonlyMap<PortName, PortName>,
): boolean {
  let changed = false;
  for (const each of portsFields(block)) {
    if (!each.ports.some((port) => move.has(port))) continue;
    const value = each.moved((port) => move.get(port) ?? port);
    if (value === each.field.getValue()) continue;
    each.field.setValue(value);
    changed = true;
  }
  return changed;
}

/**
 * Moves the ports of every block in these workspaces (a program's tabs) as one change: one group
 * of Blockly events, so one Undo in a tab puts all of that tab's ports back. Returns how many
 * blocks changed.
 */
export function moveProgramPorts(
  workspaces: readonly Blockly.Workspace[],
  move: ReadonlyMap<PortName, PortName>,
): number {
  if (move.size === 0) return 0;
  let blocks = 0;
  Blockly.Events.setGroup(true);
  try {
    for (const workspace of workspaces) {
      for (const block of workspace.getAllBlocks(false)) {
        if (moveBlockPorts(block, move)) blocks += 1;
      }
    }
  } finally {
    Blockly.Events.setGroup(false);
  }
  return blocks;
}
