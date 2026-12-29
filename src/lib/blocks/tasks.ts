/**
 * "at the same time" (ADR 0025, D1 A): two places for blocks, ⊕ for more, and a choice at its
 * top: wait for all, or until the first one finishes. The program goes on below it when they are
 * done. ⊕ adds a place and ⊖ removes the last one; Undo takes either back.
 *
 * The Python, in a program that runs with `run_task` (./async-python.ts, ADR 0025 D2):
 *
 *     async def part_1():
 *         await robot.straight(300)
 *
 *     async def part_2():
 *         await motor_c.run_angle(motor_c_speed, 90)
 *
 *     await multitask(part_1(), part_2())
 *
 * "until the first one finishes" adds `race=True`. A place cut short stops the motors its blocks
 * used (D4): the firmware coasts a motor whose awaited move was cancelled but leaves running one
 * that was only started, so each such place catches GeneratorExit, stops its motors, and goes on
 * ending. Its motors are those its own blocks use, and those that the blocks of your own it calls
 * command, however deep and in any tab (D4's note of 2026-12-23). It stops no other motor: another
 * place, a "when" block or the program may be using it, so a called block that only reads a motor
 * or only sets a speed stops nothing.
 *
 * The same motor in two places is allowed (D3): the block says so, and if two places command it at
 * once the later command takes over, as on the hub. A place that only sets the movement speed does
 * not count as moving the robot (ADR 0025, D3 as amended 2026-12-21): it gives the drive base no
 * command, so nothing takes over, and the other place's next "start moving" drives at the new
 * speed. Its place still stops the robot when cut short, as before. Nor does a place that only
 * reads a motor (its position) or only sets its speed count as moving that motor (D3's note of
 * 2026-12-26): one place runs the leg until it stalls, the other watches how far it has gone.
 *
 * Pybricks facts, cited at v4.1.3 (FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/):
 * - `multitask(*coroutines, race=False)` waits for all; with race=True for the first, and the
 *   others are cancelled: FW pybricks/tools/pb_type_task.c#L68-L130, exported as
 *   pybricks.tools.multitask at FW pybricks/tools/pb_module_tools.c#L433, with run_task at #L431;
 * - a cancelled task's awaited move coasts its motor; a motor only started keeps going:
 *   FW pybricks/common/pb_type_motor.c#L307-L317;
 * - a newer command on a motor takes over, and the older await ends without stopping it:
 *   FW pybricks/common/pb_type_motor.c#L315-L316;
 * - DriveBase.settings() with keywords ("set movement speed", ./simple-generator.ts) only stores
 *   the default speeds and accelerations: FW pybricks/robotics/pb_type_drivebase.c#L403-L447,
 *   FW lib/pbio/src/drivebase.c#L997-L1035. Unlike drive(), which cancels the drive base's
 *   awaitable (FW pybricks/robotics/pb_type_drivebase.c#L306-L307), it cancels nothing and
 *   starts no move. A move reads those values only as it starts: drive(speed, turn_rate) runs at
 *   the speed it is given (FW lib/pbio/src/drivebase.c#L841-L843, FW lib/pbio/src/control.c
 *   #L716-L724), and straight() and turn() take the default speed when they start
 *   (FW lib/pbio/src/drivebase.c#L622-L624, FW lib/pbio/src/control.c#L503-L508).
 * ./from-python/reader.ts reads this shape back into the block.
 */
import * as Blockly from 'blockly/core';
import { pythonGenerator } from 'blockly/python';
import { ADD_PICTURE, REMOVE_PICTURE, enclosingInputs, moduleGlobalLine } from './functions';
import { blockText, sentenceText } from './language';
import {
  INDENT,
  ROBOT,
  blockWarning,
  movesOfCalls,
  need,
  needTasks,
  noteFunctionMoves,
  portDeviceName,
  usageMark,
  usedSince,
  type Moves,
} from './generator-context';
import { TASKS_BLOCK } from './names';

/** The block's type, named in ./names.ts, which needs no Blockly. */
export { TASKS_BLOCK };

export const MIN_PARTS = 2;
export const MAX_PARTS = 4;
const DEFAULT_PARTS = 2;

export const TASKS_MODES = [
  ['wait for all', 'ALL'],
  ['until the first one finishes', 'RACE'],
] as const;

/** The name each place's function gets: `part_1`, `part_2`, … */
export const PART_PREFIX = 'part_';

type TasksBlock = Blockly.Block & {
  parts_: number;
  updateShape_(): void;
};

/** How many places the block has. */
export function partCount(block: Blockly.Block): number {
  return (block as unknown as Partial<TasksBlock>).parts_ ?? DEFAULT_PARTS;
}

/** Records a change of the number of places, so Undo and Redo can replay it. */
function changeParts(block: TasksBlock, parts: number): void {
  const svg = block as unknown as Blockly.BlockSvg;
  const before = Blockly.Events.BlockChange.getExtraBlockState_(svg);
  block.parts_ = parts;
  block.updateShape_();
  const after = Blockly.Events.BlockChange.getExtraBlockState_(svg);
  if (before !== after) {
    Blockly.Events.fire(new Blockly.Events.BlockChange(block, 'mutation', null, before, after));
  }
}

export function addPart(target: Blockly.Block): void {
  const block = target as TasksBlock;
  if (block.parts_ >= MAX_PARTS) return;
  Blockly.Events.setGroup(true);
  try {
    changeParts(block, block.parts_ + 1);
  } finally {
    Blockly.Events.setGroup(false);
  }
}

/** Removes the last place. Blocks in it are kept, loose on the workspace, not deleted. */
export function removePart(target: Blockly.Block): void {
  const block = target as TasksBlock;
  if (block.parts_ <= MIN_PARTS) return;
  Blockly.Events.setGroup(true);
  try {
    block
      .getInput(`DO${block.parts_ - 1}`)
      ?.connection?.targetBlock()
      ?.unplug();
    changeParts(block, block.parts_ - 1);
  } finally {
    Blockly.Events.setGroup(false);
  }
}

const TASKS = {
  init(this: TasksBlock) {
    this.parts_ = DEFAULT_PARTS;
    this.appendDummyInput('TOP')
      .appendField(blockText('at the same time,'))
      .appendField(
        new Blockly.FieldDropdown(TASKS_MODES.map(([label, value]) => [blockText(label), value])),
        'MODE',
      );
    this.appendDummyInput('END');
    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setInputsInline(false);
    this.setStyle('loop_blocks');
    this.setTooltip(
      blockText(
        'Does the blocks in each place at the same time. “wait for all”: the program goes on when every place is done. “until the first one finishes”: when one place is done, the others stop, with their motors. ⊕ adds a place, ⊖ removes the last one.',
      ),
    );
    this.updateShape_();
  },
  saveExtraState(this: TasksBlock) {
    return { parts: this.parts_ };
  },
  loadExtraState(this: TasksBlock, state: unknown) {
    const parts = Number((state as { parts?: unknown } | null)?.parts);
    this.parts_ = Number.isInteger(parts)
      ? Math.min(MAX_PARTS, Math.max(MIN_PARTS, parts))
      : DEFAULT_PARTS;
    this.updateShape_();
  },
  updateShape_(this: TasksBlock) {
    for (let index = 0; index < this.parts_; index += 1) {
      if (this.getInput(`DO${index}`)) continue;
      this.appendStatementInput(`DO${index}`).appendField(blockText(index === 0 ? 'do' : 'and'));
      this.moveInputBefore(`DO${index}`, 'END');
    }
    for (let index = this.parts_; this.getInput(`DO${index}`); index += 1) {
      this.removeInput(`DO${index}`);
    }
    const end = this.getInput('END')!;
    for (const name of ['ADD', 'REMOVE']) {
      if (end.fieldRow.some((field) => field.name === name)) end.removeField(name);
    }
    if (this.parts_ < MAX_PARTS) {
      end.appendField(
        new Blockly.FieldImage(
          ADD_PICTURE,
          20,
          20,
          blockText('Add a place: it runs at the same time'),
          () => addPart(this),
        ),
        'ADD',
      );
    }
    if (this.parts_ > MIN_PARTS) {
      end.appendField(
        new Blockly.FieldImage(REMOVE_PICTURE, 20, 20, blockText('Remove the last place'), () =>
          removePart(this),
        ),
        'REMOVE',
      );
    }
  },
};

export function registerTasksBlock(): void {
  if (!Blockly.Blocks[TASKS_BLOCK]) Blockly.Blocks[TASKS_BLOCK] = TASKS;
}

/** The last place's number in the file being made. */
let lastPart = 0;

/** Starts the places' numbers again, for the next file (./generator.ts, after `init`). */
export function beginPartNames(): void {
  lastPart = 0;
}

function partName(): string {
  lastPart += 1;
  return pythonGenerator.nameDB_!.getDistinctName(
    `${PART_PREFIX}${lastPart}`,
    Blockly.Names.NameType.VARIABLE,
  );
}

/**
 * The motors of the "set up" block that the blocks in a place use, by Python name; with
 * `commanded`, only those they command (a value block, such as a motor's angle, only reads).
 */
function setUpMotors(block: Blockly.Block | null, commanded = false): string[] {
  const names = new Set<string>();
  for (const each of block?.getDescendants(false) ?? []) {
    if (!each.isEnabled() || (commanded && each.outputConnection)) continue;
    for (const input of each.inputList) {
      for (const field of input.fieldRow) {
        if (!(field instanceof Blockly.FieldVariable)) continue;
        const variable = field.getVariable();
        if (variable?.getType() === 'Motor') {
          names.add(pythonGenerator.getVariableName(variable.getId()));
        }
      }
    }
  }
  return [...names];
}

/**
 * The Python of the "define" block, noting what the blocks inside it move (./generator-context.ts
 * `movesOfCalls`), for the places that call it.
 */
export function defineCode(block: Blockly.Block): string {
  const mark = usageMark();
  const code = pythonGenerator.blockToCode(block) as string;
  noteFunctionMoves(block.id, mark, setUpMotors(block.getInputTargetBlock('DO'), true));
  return code;
}

/** The lines that stop these motors: the drive base, motors by port, then set-up motors. */
const stopLines = (moves: Moves): string[] => [
  ...(moves.robot ? [`${ROBOT.robot}.stop()`] : []),
  ...moves.motorPorts.map((port) => `${portDeviceName('Motor', port)}.stop()`),
  ...moves.setUpMotors.map((motor) => `${motor}.stop()`),
];

export function registerTasksGenerator(): void {
  pythonGenerator.forBlock[TASKS_BLOCK] = (block) => {
    const g = pythonGenerator;
    const race = block.getFieldValue('MODE') === 'RACE';
    needTasks();
    need('pybricks.tools', 'multitask');
    const ROBOT_LABEL = sentenceText('The robot');
    const names: string[] = [];
    // What moves in each place: "robot", "motor C", or a set-up motor's name.
    const moving: string[][] = [];
    let code = '';
    for (let index = 0; index < partCount(block); index += 1) {
      const name = partName();
      const mark = usageMark();
      const body = g.statementToCode(block, `DO${index}`) || g.PASS;
      const used = usedSince(mark);
      const own: Moves = {
        robot: used.robot,
        motorPorts: used.motorPorts,
        setUpMotors: setUpMotors(block.getInputTargetBlock(`DO${index}`)),
      };
      // The robot or a motor moves in this place only if a block commands it, not if one only
      // sets its speed or reads it, such as a motor's position (the facts above); what a place cut
      // short stops is as before.
      moving.push([
        ...(used.robotMoves ? [ROBOT_LABEL] : []),
        ...used.motorMoves.map((port) => sentenceText('Motor {port}', { port })),
        ...setUpMotors(block.getInputTargetBlock(`DO${index}`), true).map((motor) => `“${motor}”`),
      ]);
      const inputs = enclosingInputs(block);
      let cutShort = body;
      if (race) {
        // What it stops: the motors its own blocks use, and those the blocks of your own it calls
        // move. An input of the block of your own this is in hides a set-up motor of its name.
        const called = movesOfCalls(used.calls);
        const stops = new Set([
          ...stopLines(own),
          ...stopLines({
            ...called,
            setUpMotors: called.setUpMotors.filter((motor) => !inputs.includes(motor)),
          }),
        ]);
        if (stops.size > 0) {
          const handler = [...stops, 'raise'].map((line) => `${INDENT}${INDENT}${line}\n`).join('');
          cutShort = `${INDENT}try:\n${g.prefixLines(body, INDENT)}${INDENT}except GeneratorExit:\n${handler}`;
        }
      }
      code += `async def ${name}():\n${moduleGlobalLine(body, inputs, true)}${cutShort}\n`;
      names.push(name);
    }
    // The same motor in two places: allowed, and said (D3). Said as a note, not as an error: places
    // that take turns are fine, such as one that waits for the other's signal (levels 14-6 and
    // 14-8 say why their own answers are marked; ADR 0025, D3 as of 2026-12-21).
    const counted = new Map<string, number>();
    for (const labels of moving) {
      for (const label of labels) counted.set(label, (counted.get(label) ?? 0) + 1);
    }
    // Two places is its own sentence, not "two" in the {count} slot: Thai writes a number word
    // without spaces (ในสองช่อง) but a digit with them (ใน 3 ช่อง), docs/translation/thai.md.
    for (const [label, count] of counted) {
      if (count < 2) continue;
      const robot = label === ROBOT_LABEL;
      blockWarning(
        block,
        count === 2
          ? sentenceText(
              robot
                ? '{what} is driven in two places at the same time. If two places command it at once, the later command takes over. That is fine when the places take turns, for example when one waits for a signal from the other.'
                : '{what} is used in two places at the same time. If two places command it at once, the later command takes over. That is fine when the places take turns, for example when one waits for a signal from the other.',
              { what: label },
            )
          : sentenceText(
              robot
                ? '{what} is driven in {count} places at the same time. If two places command it at once, the later command takes over. That is fine when the places take turns, for example when one waits for a signal from the other.'
                : '{what} is used in {count} places at the same time. If two places command it at once, the later command takes over. That is fine when the places take turns, for example when one waits for a signal from the other.',
              { what: label, count },
            ),
      );
    }
    const calls = names.map((name) => `${name}()`).join(', ');
    return `${code}await multitask(${calls}${race ? ', race=True' : ''})\n`;
  };
}
