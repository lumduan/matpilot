/**
 * ⊕ on "motor … run for", "motor … start" and "motor … stop" adds a motor and ⊖ removes the last
 * one, so one block turns several motors at the same time (ADR 0010, amendment of 2026-11-29).
 * A block starts with one motor.
 *
 * The first motor keeps the fields PORT and DIRECTION, so programs saved before open unchanged
 * and a block with one motor saves exactly as before. Each added motor has its own port and, on
 * "run for" and "start", its own direction: PORT1 and DIRECTION1, PORT2 and DIRECTION2, and so
 * on. They also go into the block's extra state, so Undo after ⊖ brings back the same motor.
 *
 * The Python is in ./simple-generator.ts; ./from-python/reader.ts reads it back.
 */
import * as Blockly from 'blockly/core';
import { getPortHints } from './fields/hints';
import { FieldPort } from './fields/port';
import { ADD_PICTURE, REMOVE_PICTURE } from './functions';
import { blockText } from './language';
import { PORTS, type PortName } from './pybricks';
import { MORE_MOTORS_MUTATOR, ROTATION_OPTIONS } from './simple-definitions';
import { robotPorts } from './program-robot';
import { newMotorPorts, wheelPortsOf } from './simple-toolbox';
import { programTabsOf, tabActionsOf } from './tabs';

/** A hub has six ports. */
export const MAX_MOTORS = PORTS.length;

/** The blocks that take more motors, and the field each added motor goes after. */
const LAYOUT: Readonly<Record<string, { readonly after: string; readonly turns: boolean }>> = {
  mp_motor_run_for: { after: 'DIRECTION', turns: true },
  mp_motor_start: { after: 'DIRECTION', turns: true },
  mp_motor_stop_simple: { after: 'PORT', turns: false },
};

export const MORE_MOTOR_BLOCKS: readonly string[] = Object.keys(LAYOUT);

/** One motor of a block: its port, and whether it turns anticlockwise (↺). */
export interface BlockMotor {
  readonly port: PortName;
  readonly reverse: boolean;
}

/** An added motor in the block's extra state; `direction` only where the block has one. */
interface MoreMotor {
  readonly port: string;
  readonly direction?: string;
}

type MotorsBlock = Blockly.Block & {
  motors_: number;
  updateShape_(): void;
  setMore_(more: readonly MoreMotor[]): void;
};

const suffix = (index: number) => (index === 0 ? '' : String(index));

/**
 * What a tab's list of its blocks (./from-python/tab.ts) holds when the tab has a block of this
 * type with ⊕ motors, so the Python editor reads such lines back into one block.
 */
export const moreMotorsMark = (type: string) => `${type}#more`;

/**
 * The saved state of a motor block with these motors, in order: PORT and DIRECTION, then PORT1 and
 * DIRECTION1 and so on, with the added ones in its extra state as the block saves them.
 */
export function motorsState(
  type: string,
  motors: readonly BlockMotor[],
  turns: boolean,
): Blockly.serialization.blocks.State {
  const fields: Record<string, string> = {};
  for (const [index, motor] of motors.entries()) {
    fields[`PORT${suffix(index)}`] = motor.port;
    if (turns) {
      fields[`DIRECTION${suffix(index)}`] = motor.reverse ? 'COUNTERCLOCKWISE' : 'CLOCKWISE';
    }
  }
  const more = motors
    .slice(1)
    .map((motor) =>
      turns
        ? { port: motor.port, direction: motor.reverse ? 'COUNTERCLOCKWISE' : 'CLOCKWISE' }
        : { port: motor.port },
    );
  return { type, fields, ...(more.length > 0 ? { extraState: { more } } : {}) };
}

/** How many motors a block turns: 1 for every other block. */
export function motorCount(block: Blockly.Block): number {
  return (block as unknown as Partial<MotorsBlock>).motors_ ?? 1;
}

/** The block's motors, in the order it shows them. */
export function motorsOf(block: Blockly.Block): BlockMotor[] {
  return Array.from({ length: motorCount(block) }, (_, index) => ({
    port: block.getFieldValue(`PORT${suffix(index)}`) as PortName,
    reverse: block.getFieldValue(`DIRECTION${suffix(index)}`) === 'COUNTERCLOCKWISE',
  }));
}

/** The added motors as the extra state saves them. */
function moreOf(block: MotorsBlock): MoreMotor[] {
  const turns = LAYOUT[block.type]?.turns ?? false;
  return Array.from({ length: block.motors_ - 1 }, (_, index) => {
    const port = block.getFieldValue(`PORT${index + 1}`) as string;
    return turns
      ? { port, direction: block.getFieldValue(`DIRECTION${index + 1}`) as string }
      : { port };
  });
}

/**
 * The port for a motor ⊕ adds: with a robot, its motor that is not a wheel (its claw) when the
 * block does not have it yet (ADR 0016, amendment "new motor blocks take the robot's ports"); then
 * a motor the hub sees, then a free port, the ones after the block's last motor first (C, then D),
 * the robot's other devices last; never a wheel of the program or a port the block already has,
 * if another port is left.
 */
export function nextMotorPort(block: Blockly.Block): PortName {
  const motors = motorsOf(block).filter((motor) => PORTS.includes(motor.port));
  const used = new Set(motors.map((motor) => motor.port));
  const blocks = programTabsOf(block.workspace).flatMap((tab) =>
    tab.workspace.getAllBlocks(false).filter((each) => each.isEnabled()),
  );
  const hints = getPortHints();
  const last = PORTS.indexOf(motors.at(-1)?.port ?? PORTS[0]!);
  const after = (port: PortName) => (PORTS.indexOf(port) - last + PORTS.length) % PORTS.length;
  // The program's robot; none in a Learn level (./tabs.ts, `programRobot`).
  const robot = tabActionsOf(block.workspace)?.programRobot?.() ?? null;
  const own = new Set<PortName>(robot?.motors.map((motor) => motor.port) ?? []);
  const devices = new Set<PortName>(robot ? robotPorts(robot) : []);
  // Its claw first, its other devices last; without a robot every port ranks the same.
  const rank = (port: PortName) => (own.has(port) ? 0 : devices.has(port) ? 2 : 1);
  const state = { hints, movement: wheelPortsOf(blocks, robot), robot };
  const best = newMotorPorts(state, PORTS.length)
    .filter((port) => !used.has(port))
    .sort((a, b) => {
      const mine = rank(a) - rank(b);
      if (mine !== 0) return mine;
      const seen = Number(hints[b]?.kind === 'motor') - Number(hints[a]?.kind === 'motor');
      return seen !== 0 ? seen : after(a) - after(b);
    });
  return best[0] ?? PORTS.find((port) => !used.has(port)) ?? PORTS[0]!;
}

/** Records a change of the motors, so Undo and Redo can replay it (as "switch on" does). */
function changeMotors(block: MotorsBlock, more: readonly MoreMotor[]): void {
  const svg = block as unknown as Blockly.BlockSvg;
  const before = Blockly.Events.BlockChange.getExtraBlockState_(svg);
  block.setMore_(more);
  const after = Blockly.Events.BlockChange.getExtraBlockState_(svg);
  if (before !== after) {
    Blockly.Events.fire(new Blockly.Events.BlockChange(block, 'mutation', null, before, after));
  }
}

export function addMotor(target: Blockly.Block): void {
  const block = target as MotorsBlock;
  if (block.motors_ >= MAX_MOTORS) return;
  const turns = LAYOUT[block.type]?.turns ?? false;
  const port = nextMotorPort(block);
  Blockly.Events.setGroup(true);
  try {
    changeMotors(block, [...moreOf(block), turns ? { port, direction: 'CLOCKWISE' } : { port }]);
  } finally {
    Blockly.Events.setGroup(false);
  }
}

export function removeMotor(target: Blockly.Block): void {
  const block = target as MotorsBlock;
  if (block.motors_ <= 1) return;
  Blockly.Events.setGroup(true);
  try {
    changeMotors(block, moreOf(block).slice(0, -1));
  } finally {
    Blockly.Events.setGroup(false);
  }
}

const MIXIN = {
  saveExtraState(this: MotorsBlock) {
    // One motor saves nothing extra: the block is exactly what it was before ⊕ existed.
    return this.motors_ > 1 ? { more: moreOf(this) } : null;
  },
  loadExtraState(this: MotorsBlock, state: unknown) {
    const more = (state as { more?: unknown } | null)?.more;
    this.setMore_(
      Array.isArray(more)
        ? more
            .filter((each): each is MoreMotor => typeof each?.port === 'string')
            .slice(0, MAX_MOTORS - 1)
        : [],
    );
  },
  setMore_(this: MotorsBlock, more: readonly MoreMotor[]) {
    this.motors_ = 1 + more.length;
    this.updateShape_();
    for (const [index, motor] of more.entries()) {
      this.getField(`PORT${index + 1}`)?.setValue(motor.port);
      if (motor.direction) this.getField(`DIRECTION${index + 1}`)?.setValue(motor.direction);
    }
  },
  updateShape_(this: MotorsBlock) {
    const layout = LAYOUT[this.type]!;
    for (const name of ['ADD', 'REMOVE']) {
      if (this.getField(name)) this.getField(name)!.getParentInput().removeField(name);
    }
    for (let index = this.motors_; this.getField(`PORT${index}`); index += 1) {
      const input = this.getField(`PORT${index}`)!.getParentInput();
      for (const name of [`AND${index}`, `PORT${index}`, `DIRECTION${index}`]) {
        input.removeField(name, true);
      }
    }
    const input = this.getField(layout.after)!.getParentInput();
    let at = input.fieldRow.findIndex((field) => field.name === layout.after) + 1;
    for (let index = 1; index < this.motors_; index += 1) {
      if (!this.getField(`PORT${index}`)) {
        input.insertFieldAt(at, new Blockly.FieldLabel(blockText('and')), `AND${index}`);
        input.insertFieldAt(at + 1, new FieldPort(nextMotorPort(this), 'motor'), `PORT${index}`);
        if (layout.turns) {
          input.insertFieldAt(
            at + 2,
            new Blockly.FieldDropdown(
              ROTATION_OPTIONS.map(([picture, value]) => [
                { ...picture, alt: blockText(picture.alt) },
                value,
              ]),
            ),
            `DIRECTION${index}`,
          );
        }
      }
      at = input.fieldRow.findIndex((field) => field.name === `PORT${index}`) + 1;
      if (layout.turns) at += 1;
    }
    if (this.motors_ > 1) {
      input.insertFieldAt(
        at,
        new Blockly.FieldImage(REMOVE_PICTURE, 20, 20, blockText('Remove the last motor'), () =>
          removeMotor(this),
        ),
        'REMOVE',
      );
      at += 1;
    }
    if (this.motors_ < MAX_MOTORS) {
      input.insertFieldAt(
        at,
        new Blockly.FieldImage(
          ADD_PICTURE,
          20,
          20,
          blockText('Add a motor: they turn at the same time'),
          () => addMotor(this),
        ),
        'ADD',
      );
    }
  },
};

export function registerMoreMotors(): void {
  if (Blockly.Extensions.isRegistered(MORE_MOTORS_MUTATOR)) return;
  Blockly.Extensions.registerMutator(MORE_MOTORS_MUTATOR, MIXIN, function (this: MotorsBlock) {
    this.motors_ = 1;
    this.updateShape_();
  });
}
