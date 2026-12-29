/**
 * The list blocks (ADR 0041): one name for many things, kept in order. A route is a list of turns;
 * places an arm was taught are a list of angles.
 *
 * - "add … to [my_list]": at the end;
 * - "for each [item] in [my_list]": the blocks inside run once for each thing, from the first;
 * - "item … of [my_list]", counted from 1 (D3), and "how many in [my_list]";
 * - "take out the [first / last] of [my_list]": gives the thing and takes it out, so the list is one
 *   shorter: the first for a queue, the last for going back the way it came;
 * - "set item … of [my_list] to …" and "clear [my_list]".
 *
 * A list is a Blockly variable of the type "list", so the plain variable blocks never offer it
 * (./shared.ts keeps them to their own types) and these never offer a number's variable. It belongs
 * to its tab, as a variable does. In Python it is a module-level name that starts empty each time
 * the program starts (`route = []`, ./generator.ts), and every block changes that same list and
 * never puts another in its place, so no function has to say `global`.
 *
 * A place that is not there, taking from an empty list and a full list stop the program with a
 * plain sentence (D4, ./list-mistakes.ts) instead of a Python traceback: the helper prints it and
 * raises SystemExit, so `finally` stops every motor, as a lost controller does
 * (./controller-generator.ts). The hub says no more about a SystemExit than that the program was
 * stopped (FW bricks/_common/micropython.c#L76-L83, #L265-L268); the simulation reads the sentence
 * from it (../sim/runner.ts).
 *
 * MicroPython facts (MP and FW are the commits ./pybricks.ts cites): `append`, `clear` and `pop`
 * are methods of a list, MP py/objlist.c#L437-L450; `pop(0)` moves the others up, #L261-L278. The
 * whole of "at the same time" runs on one thread that changes task only at an await, and nothing
 * here awaits, so two places may use one list without cutting each other short (D6).
 * ./from-python/reader.ts reads the blocks' Python back.
 */
import * as Blockly from 'blockly/core';
import { loops } from 'blockly/blocks';
import { Order, pythonGenerator } from 'blockly/python';
import type { BlockJson } from './definitions';
import { icon } from './fields/images';
import { enclosingInputs } from './functions';
import { arg, blockProblem, helper, needListMax, variableName } from './generator-context';
import { blockText, sentenceText } from './language';
import { LIST_MAX, LIST_SENTENCES as SAY } from './list-mistakes';
import { DEFAULT_LIST_NAME, LISTS, LIST_BLOCKS, LIST_VARIABLE_TYPE } from './names';
import type { FlyoutItem } from './toolbox';

/** The blocks' types, named in ./names.ts, which needs no Blockly. */
export { DEFAULT_LIST_NAME, LIST_BLOCKS, LIST_VARIABLE_TYPE };

export const LIST_STYLE = 'mp_list_blocks';

/** "for each"'s own variable, until a child names it. */
export const DEFAULT_ITEM_NAME = 'item';

const CREATE_LIST = 'MP_CREATE_LIST';

type Variable = Blockly.IVariableModel<Blockly.IVariableState>;

export const isList = (variable: Variable | null | undefined): boolean =>
  variable?.getType() === LIST_VARIABLE_TYPE;

const listField = {
  type: 'field_variable',
  name: 'LIST',
  variable: DEFAULT_LIST_NAME,
  variableTypes: [LIST_VARIABLE_TYPE],
  defaultType: LIST_VARIABLE_TYPE,
};
const PLACE = { type: 'input_value', name: 'PLACE', check: 'Number' };

export const LIST_BLOCK_DEFINITIONS: readonly BlockJson[] = [
  {
    type: LIST_BLOCKS.add,
    message0: '%1 add %2 to %3',
    args0: [icon('list'), { type: 'input_value', name: 'VALUE' }, listField],
    previousStatement: null,
    nextStatement: null,
    inputsInline: true,
    style: LIST_STYLE,
    tooltip: 'Puts a number, a text or a colour at the end of the list.',
  },
  {
    type: LIST_BLOCKS.each,
    message0: '%1 for each %2 in %3 %4 %5',
    args0: [
      icon('list'),
      {
        type: 'field_variable',
        name: 'ITEM',
        variable: DEFAULT_ITEM_NAME,
        variableTypes: [''],
        defaultType: '',
      },
      listField,
      { type: 'input_dummy' },
      { type: 'input_statement', name: 'DO' },
    ],
    previousStatement: null,
    nextStatement: null,
    style: LIST_STYLE,
    tooltip:
      'Runs the blocks inside once for each thing in the list, from the first to the last. The variable is that thing.',
  },
  {
    type: LIST_BLOCKS.item,
    message0: '%1 item %2 of %3',
    args0: [icon('list'), PLACE, listField],
    output: null,
    inputsInline: true,
    style: LIST_STYLE,
    tooltip: 'The thing at this place in the list. The first one is item 1.',
  },
  {
    type: LIST_BLOCKS.count,
    message0: '%1 how many in %2',
    args0: [icon('list'), listField],
    output: 'Number',
    style: LIST_STYLE,
    tooltip: 'How many things the list has now. An empty list has 0.',
  },
  {
    type: LIST_BLOCKS.take,
    message0: '%1 take out the %2 of %3',
    args0: [
      icon('list'),
      {
        type: 'field_dropdown',
        name: 'END',
        options: [
          ['first', 'FIRST'],
          ['last', 'LAST'],
        ],
      },
      listField,
    ],
    output: null,
    style: LIST_STYLE,
    tooltip:
      'Gives the first or the last thing and takes it out of the list, so the list is one shorter. First: a queue. Last: going back the way you came.',
  },
  {
    type: LIST_BLOCKS.set,
    message0: '%1 set item %2 of %3 to %4',
    args0: [icon('list'), PLACE, listField, { type: 'input_value', name: 'VALUE' }],
    previousStatement: null,
    nextStatement: null,
    inputsInline: true,
    style: LIST_STYLE,
    tooltip: 'Puts another thing at this place in the list. The first one is item 1.',
  },
  {
    type: LIST_BLOCKS.clear,
    message0: '%1 clear %2',
    args0: [icon('list'), listField],
    previousStatement: null,
    nextStatement: null,
    style: LIST_STYLE,
    tooltip: 'Takes everything out of the list, so it is empty.',
  },
];

// --- Python -------------------------------------------------------------------------------

/** The Config line when something is added to a list. */
export function listConfig(): string[] {
  return [
    `${LISTS.max} = ${LIST_MAX}  # the most things one list holds: the hub's memory is small`,
  ];
}

const quoted = (text: string) => `'${text}'`;

/** Says what went wrong, and stops the program as "stop the program" does. */
const stopHelper = () => `def ${LISTS.stop}(why):
    # A list cannot do that: say why, and stop the program. Every motor stops.
    print(why)
    raise SystemExit(why)`;

const placeHelper = () => `def ${LISTS.place}(items, place):
    # The blocks count from 1 and Python counts from 0. A place that is not there stops the program.
    size = len(items)
    if isinstance(place, (int, float)) and 1 <= place <= size and place == int(place):
        return int(place) - 1
    if size == 0:
        ${LISTS.stop}(${quoted(SAY.noItem[0])} + str(place) + ${quoted(SAY.noItemEmpty)})
    ${LISTS.stop}(${quoted(SAY.noItem[0])} + str(place) + ${quoted(SAY.noItem[1])} + str(size) + ${quoted(SAY.noItem[2])})`;

const addHelper = () => `def ${LISTS.add}(items, thing):
    # Puts a thing at the end of the list.
    if len(items) >= ${LISTS.max}:
        ${LISTS.stop}(${quoted(SAY.full[0])} + str(${LISTS.max}) + ${quoted(SAY.full[1])})
    items.append(thing)`;

const itemHelper = () => `def ${LISTS.item}(items, place):
    # The thing at this place: the first is 1.
    return items[${LISTS.place}(items, place)]`;

const setHelper = () => `def ${LISTS.set}(items, place, thing):
    # Puts another thing at this place: the first is 1.
    items[${LISTS.place}(items, place)] = thing`;

const takeHelper = (first: boolean) => `def ${first ? LISTS.takeFirst : LISTS.takeLast}(items):
    # Takes the ${first ? 'first' : 'last'} thing out of the list, and gives it.
    if not items:
        ${LISTS.stop}(${quoted(SAY.nothingToTake)})
    return items.pop(${first ? '0' : ''})`;

/** The helpers that find a place, and the one that says what went wrong. */
function needPlace(): void {
  helper(LISTS.stop, stopHelper());
  helper(LISTS.place, placeHelper());
}

let registered = false;

export function registerListGenerators(): void {
  if (registered) return;
  registered = true;
  const g = pythonGenerator;
  const { forBlock } = g;
  const list = (block: Blockly.Block) => {
    const name = variableName(block, 'LIST');
    // Inside a block of your own, its input would be meant instead of the list.
    if (enclosingInputs(block).includes(name)) {
      blockProblem(
        block,
        sentenceText(
          '“{name}” is a list and an input of this block of your own. Rename one of them.',
          {
            name,
          },
        ),
      );
    }
    return name;
  };
  forBlock[LIST_BLOCKS.add] = (block) => {
    needListMax();
    helper(LISTS.stop, stopHelper());
    helper(LISTS.add, addHelper());
    return `${LISTS.add}(${list(block)}, ${arg(block, 'VALUE')})\n`;
  };
  forBlock[LIST_BLOCKS.each] = (block) => {
    // A copy, so a block inside may add to the list or take from it: the loop still goes once for
    // each thing there was. As Blockly's own loops, a step at the end of each round (ADR 0028).
    const body = g.addLoopTrap(g.statementToCode(block, 'DO'), block) || g.PASS;
    return `for ${variableName(block, 'ITEM')} in list(${list(block)}):\n${body}`;
  };
  forBlock[LIST_BLOCKS.item] = (block) => {
    needPlace();
    helper(LISTS.item, itemHelper());
    return [`${LISTS.item}(${list(block)}, ${arg(block, 'PLACE', '1')})`, Order.FUNCTION_CALL];
  };
  forBlock[LIST_BLOCKS.count] = (block) => [`len(${list(block)})`, Order.FUNCTION_CALL];
  forBlock[LIST_BLOCKS.take] = (block) => {
    const first = block.getFieldValue('END') !== 'LAST';
    helper(LISTS.stop, stopHelper());
    const name = helper(first ? LISTS.takeFirst : LISTS.takeLast, takeHelper(first));
    return [`${name}(${list(block)})`, Order.FUNCTION_CALL];
  };
  forBlock[LIST_BLOCKS.set] = (block) => {
    needPlace();
    helper(LISTS.set, setHelper());
    return `${LISTS.set}(${list(block)}, ${arg(block, 'PLACE', '1')}, ${arg(block, 'VALUE')})\n`;
  };
  forBlock[LIST_BLOCKS.clear] = (block) => `${list(block)}.clear()\n`;

  // "for each" is a loop, so "break out of loop" may be used inside it.
  (loops as { loopTypes?: Set<string> }).loopTypes?.add(LIST_BLOCKS.each);
}

// --- Making one ---------------------------------------------------------------------------

/** Why `name` cannot be a new list's name in this tab, or `null` if it can. */
export function listNameTaken(name: string, workspace: Blockly.Workspace): string | null {
  const existing = Blockly.Variables.nameUsedWithAnyType(name, workspace);
  if (!existing) return null;
  return isList(existing)
    ? blockText('There is already a list called “{name}”.', { name: existing.getName() })
    : blockText('“{name}” is already a name in this program. Choose another name.', {
        name: existing.getName(),
      });
}

/** Asks for a name and makes an empty list in `workspace`. */
export function createList(workspace: Blockly.WorkspaceSvg): void {
  const ask = (defaultName: string) => {
    Blockly.Variables.promptName(blockText('Name of the new list:'), defaultName, (text) => {
      if (!text) return;
      const taken = listNameTaken(text, workspace);
      if (taken) {
        Blockly.dialog.alert(taken, () => ask(text));
        return;
      }
      workspace.getVariableMap().createVariable(text, LIST_VARIABLE_TYPE);
    });
  };
  ask('');
}

// --- Toolbox ------------------------------------------------------------------------------

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

/** The list blocks for the list with this name, which a block dragged out makes if there is none. */
export function listBlocks(name: string): FlyoutItem[] {
  const LIST = { name, type: LIST_VARIABLE_TYPE };
  const ITEM = { name: DEFAULT_ITEM_NAME, type: '' };
  const block = (type: string, rest: Record<string, unknown> = {}): FlyoutItem => ({
    kind: 'block',
    type,
    ...rest,
    fields: { ...((rest.fields as object | undefined) ?? {}), LIST },
  });
  return [
    block(LIST_BLOCKS.add, { inputs: { VALUE: num(90) } }),
    block(LIST_BLOCKS.each, { fields: { ITEM } }),
    // The loop's own thing, to put in the blocks inside it.
    { kind: 'block', type: 'variables_get', fields: { VAR: ITEM } },
    block(LIST_BLOCKS.item, { inputs: { PLACE: num(1) } }),
    block(LIST_BLOCKS.count),
    block(LIST_BLOCKS.take, { fields: { END: 'FIRST' } }),
    block(LIST_BLOCKS.take, { fields: { END: 'LAST' } }),
    block(LIST_BLOCKS.set, { inputs: { PLACE: num(1), VALUE: num(0) } }),
    block(LIST_BLOCKS.clear),
  ];
}

/** The Lists category of a program without a list yet. */
export const LIST_CONTENTS: readonly FlyoutItem[] = listBlocks(DEFAULT_LIST_NAME);

/**
 * The Lists category: "Create list…", then the blocks for the newest list. They are there before
 * any list is, for a list called my_list: dragging one out makes it.
 */
export function listsFlyout(workspace: Blockly.WorkspaceSvg): FlyoutItem[] {
  workspace.registerButtonCallback(CREATE_LIST, (button) =>
    createList(button.getTargetWorkspace()),
  );
  const lists = workspace.getVariableMap().getVariablesOfType(LIST_VARIABLE_TYPE);
  const newest = lists[lists.length - 1];
  return [
    // Short: on a phone the category lies on its side, and the blocks come after these words.
    { kind: 'label', text: blockText('Many things, in order') },
    { kind: 'button', text: blockText('Create list...'), callbackkey: CREATE_LIST },
    ...listBlocks(newest?.getName() ?? DEFAULT_LIST_NAME),
  ];
}
