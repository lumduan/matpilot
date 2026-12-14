/**
 * "when ⟨something is true⟩" (ADR 0025, D1 C, step 15c): a stack of its own, beside "when the
 * program starts". Each time its question becomes true, the blocks under it run, while the
 * program goes on; then it waits until the question is false again, so a robot that crosses one
 * red line beeps once, however long the sensor sees red. It stops when the program ends.
 *
 * The question is any true-or-false block: the toolbox offers it with the colour sensor, the
 * hub's buttons and the controller's buttons already in it.
 *
 * A program with a "when" block runs with `run_task` (./async-python.ts, ADR 0025 D2). The Python,
 * in the Main section:
 *
 *     async def main():
 *         await robot.straight(500)
 *
 *
 *     async def when_1():
 *         while True:
 *             while not await colour_sensor_c.color() == Color.RED:
 *                 await wait(10)
 *             await hub.speaker.beep()
 *             while await colour_sensor_c.color() == Color.RED:
 *                 await wait(10)
 *
 *
 *     try:
 *         run_task(multitask(main(), when_1(), race=True))
 *     finally:
 *         …
 *
 * With race=True the run ends when the program (`main()`) does, and the "when" blocks are
 * cancelled; the `finally` stops every motor, as in every program. A "when" block's waiting loops
 * always wait, so it gives the program a turn while nothing happens.
 *
 * Pybricks facts, cited at v4.1.3 (FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/):
 * - `run_task(task)` runs any iterable, a round at a time, until it ends: FW
 *   pybricks/tools/pb_module_tools.c#L161-L193;
 * - `multitask(…)` gives such an iterable (its type iterates itself): FW
 *   pybricks/tools/pb_type_task.c#L157-L162;
 * - with race=True it ends when the first task ends, and cancels the others: FW
 *   pybricks/tools/pb_type_task.c#L103-L108; an error in one task cancels the others and is
 *   raised: #L126-L129;
 * - `wait(time)` gives the other tasks a turn: FW pybricks/tools/pb_module_tools.c#L69-L105.
 * ./from-python/reader.ts reads this shape back into the block.
 */
import * as Blockly from 'blockly/core';
import { Order, pythonGenerator } from 'blockly/python';
import { STYLE } from './definitions';
import { INDENT, blockProblem, blockWarning, need, needTasks } from './generator-context';
import { WHEN_BLOCK } from './names';

/** The block's type, named in ./names.ts, which needs no Blockly. */
export { WHEN_BLOCK };

/** The name each "when" block's function gets: `when_1`, `when_2`, … */
export const WHEN_PREFIX = 'when_';

/** How often a "when" block asks its question, in ms (the "wait until" block's 10 ms). */
export const WHEN_POLL_MS = 10;

export const WHEN_BLOCK_DEFINITIONS = [
  {
    type: WHEN_BLOCK,
    message0: 'when %1',
    args0: [{ type: 'input_value', name: 'CONDITION', check: 'Boolean' }],
    nextStatement: null,
    inputsInline: true,
    style: STYLE.start,
    tooltip:
      'Each time this becomes true, the blocks under it run, while the program goes on. Then it waits until it is false again: one red line is one time. It stops when the program ends.',
  },
];

/** One "when" block's Python before it is made async: its question and its blocks. */
export interface WhenCode {
  readonly blockId: string;
  /** `when_1`, … */
  readonly name: string;
  /** The question, safe after `not ` (Blockly's LOGICAL_NOT order). */
  readonly condition: string;
  /** The blocks under it, not indented. */
  readonly body: string;
}

/**
 * Generates the "when" blocks of the main tab, in the order they are on the workspace. Runs
 * inside the main tab's generation (`pythonGenerator.init` done), after the program, so the
 * program's names come first.
 */
export function generateWhens(hats: readonly Blockly.Block[]): WhenCode[] {
  const g = pythonGenerator;
  if (hats.length > 0) {
    needTasks();
    need('pybricks.tools', 'multitask');
    need('pybricks.tools', 'wait');
  }
  return hats.map((hat, index) => {
    if (!hat.getInputTargetBlock('CONDITION')) {
      blockProblem(hat, 'Put a question in “when”, such as “colour sensor sees red”.');
    }
    if (!hat.getNextBlock()) {
      blockWarning(hat, 'Nothing is under this “when” block yet, so it does nothing.');
    }
    // Same kind of name as the program's variables, so the two never take one name.
    const name = g.nameDB_!.getDistinctName(
      `${WHEN_PREFIX}${index + 1}`,
      Blockly.Names.NameType.VARIABLE,
    );
    // The question needs no brackets after `not `.
    const condition = g.valueToCode(hat, 'CONDITION', Order.LOGICAL_NOT) || 'False';
    const body = g.blockToCode(hat) as string;
    return { blockId: hat.id, name, condition, body };
  });
}

/** The async def of one "when" block: `globals` are the module names its blocks change. */
export function whenFunction(when: WhenCode, globals: readonly string[]): string {
  const two = INDENT + INDENT;
  const body = when.body.trimEnd();
  return [
    `async def ${when.name}():`,
    ...(globals.length > 0 ? [`${INDENT}global ${globals.join(', ')}`] : []),
    `${INDENT}while True:`,
    `${two}while not ${when.condition}:`,
    `${two}${INDENT}await wait(${WHEN_POLL_MS})`,
    ...(body ? [pythonGenerator.prefixLines(body, two).trimEnd()] : []),
    `${two}while ${when.condition}:`,
    `${two}${INDENT}await wait(${WHEN_POLL_MS})`,
  ].join('\n');
}

/** The line that runs the program, with its "when" blocks beside it until it ends. */
export function runLine(whens: readonly { name: string }[]): string {
  if (whens.length === 0) return 'run_task(main())';
  return `run_task(multitask(main(), ${whens.map((when) => `${when.name}()`).join(', ')}, race=True))`;
}
