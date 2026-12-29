/**
 * Functions: blocks of your own (docs/adr/0013-block-tabs.md). "define" makes one, with a name
 * and inputs; a call block runs it, from its own tab or from another; an input block reads one of
 * its inputs inside it. In Python they are `def square(side):`, `square(200)`, and
 * `moves.square(200)` when the function is in the tab "moves".
 *
 * A call block finds its function by the define block's id, so renaming a function or moving it
 * to another tab ("Move to tab") keeps every call working. When that define block is gone (cut
 * and pasted, it gets a new id), the call finds the function by its name. Call and input blocks
 * also keep the function's name and inputs in their saved state, so a tab loads on its own; the
 * editor brings them up to date after every change (syncFunctionBlocks).
 *
 * Functions and inputs are named in any language (docs/adr/0046-names-in-any-language.md): the
 * name the child typed is the block's, and what Python calls it is worked out when the Python is
 * made (./function-names.ts). Every `name` in this file is the child's; a name that goes into
 * Python comes from `pythonOfFunction`. Variables belong to their tab, like a Python module's; a
 * value goes into a function through its inputs (or, when it must, a shared variable: ./shared.ts).
 */
import * as Blockly from 'blockly/core';
import { Order, pythonGenerator } from 'blockly/python';
import { ICONS } from './fields/images';
import {
  FUNCTION_NAME_MAX_LENGTH,
  INPUT_NAME_MAX_LENGTH,
  inputsAround,
  isPlainName,
  pythonOfFunction,
} from './function-names';
import { INDENT, noteCall } from './generator-context';
import { blockText, sentenceText } from './language';
import { checkName, type NameRules } from './name-check';
import { FieldName } from './name-field';
import { cleanOwnName } from './own-name';
import { hatMark } from './step-marks';
import {
  MAIN_TAB_ID,
  cleanPythonName,
  programTabsOf,
  tabActionsOf,
  tabOf,
  type ProgramTab,
} from './tabs';
import type { FlyoutItem } from './toolbox';

export const FUNCTION_BLOCKS = {
  define: 'mp_func_define',
  call: 'mp_func_call',
  input: 'mp_func_input',
} as const;

export const FUNCTION_STYLE = 'mp_function_blocks';
export const FUNCTION_DEFINE_STYLE = 'mp_function_define_blocks';

export { FUNCTION_NAME_MAX_LENGTH, INPUT_NAME_MAX_LENGTH };
export const MAX_FUNCTION_INPUTS = 5;
export const NEW_FUNCTION_NAME = 'my_function';
const NEW_INPUT_NAMES = ['x', 'y', 'z'];

export interface FunctionInput {
  readonly id: string;
  /** The child's own name for it. */
  readonly name: string;
}

/** A "define" block, as calls and the generator see it. */
export interface FunctionInfo {
  /** The define block's id. */
  readonly id: string;
  /** The child's own name for it; Python's is in `functionNames` (./function-names.ts). */
  readonly name: string;
  readonly inputs: readonly FunctionInput[];
  readonly tab: ProgramTab;
  /** `false` when its define block is turned off. */
  readonly enabled: boolean;
}

type DefineBlock = Blockly.Block & {
  inputs_: FunctionInput[];
  updateShape_(): void;
};

type CallBlock = Blockly.Block & {
  func_: { name: string; inputs: FunctionInput[] };
  updateShape_(withShadows: boolean): void;
};

type InputBlock = Blockly.Block & {
  input_: FunctionInput;
};

/** ⊕ and ⊖, for blocks that grow: define (inputs) and switch (cases). */
export const ADD_PICTURE = svgButton('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>');
export const REMOVE_PICTURE = svgButton('<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>');

function svgButton(body: string): string {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round">${body}</svg>`,
  )}`;
}

const isInputList = (value: unknown): value is FunctionInput[] =>
  Array.isArray(value) &&
  value.every(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as FunctionInput).id === 'string' &&
      typeof (item as FunctionInput).name === 'string',
  );

/**
 * Inputs as a saved file gives them, made as typing them would make them: each name one line, not
 * too long, and in the define block once (Blockly does not run a field's validator when the field
 * is made). A name such as `x): …` is only a name: the generated `def` never has it, but Python's
 * own for it (./function-names.ts; a security review of 2026-12-04 found it could get there).
 */
export function cleanInputs(inputs: readonly FunctionInput[]): FunctionInput[] {
  const names: string[] = [];
  return inputs.slice(0, MAX_FUNCTION_INPUTS).map((input, index) => {
    const name =
      cleanOwnName(input.name, INPUT_NAME_MAX_LENGTH) ||
      (NEW_INPUT_NAMES[index] ?? `x${index + 1}`);
    const unique = freeAmong(name, INPUT_NAME_MAX_LENGTH, (each) => names.includes(each));
    names.push(unique);
    return { id: String(input.id).slice(0, 64), name: unique };
  });
}

/** `name`, or with the first number from 2 that nothing has: cut to make room for it. */
function freeAmong(
  name: string,
  maxLength: number,
  isTaken: (name: string) => boolean,
  base = name,
): string {
  if (!isTaken(name)) return name;
  for (let n = 2; ; n += 1) {
    const next = `${[...base].slice(0, maxLength - String(n).length).join('')}${n}`;
    if (!isTaken(next)) return next;
  }
}

const sameInputs = (a: readonly FunctionInput[], b: readonly FunctionInput[]) =>
  a.length === b.length && a.every((item, i) => item.id === b[i]?.id && item.name === b[i]?.name);

// --- The program's functions -------------------------------------------------------------

/** Every define block of the program, by id, in tab order. */
export function collectFunctions(tabs: readonly ProgramTab[]): Map<string, FunctionInfo> {
  const functions = new Map<string, FunctionInfo>();
  for (const tab of tabs) {
    for (const block of tab.workspace.getBlocksByType(FUNCTION_BLOCKS.define, true)) {
      functions.set(block.id, {
        id: block.id,
        name: block.getFieldValue('NAME') as string,
        inputs: [...(block as DefineBlock).inputs_],
        tab,
        enabled: block.isEnabled(),
      });
    }
  }
  return functions;
}

/** `name`, or `name2`, `name3`... if another function or a tab already has it. */
export function uniqueFunctionName(
  name: string,
  workspace: Blockly.Workspace,
  exceptBlockId: string | null,
): string {
  const tabs = programTabsOf(workspace);
  const taken = new Set([
    ...[...collectFunctions(tabs).values()]
      .filter((info) => info.id !== exceptBlockId)
      .map((info) => info.name),
    ...tabs.map((tab) => tab.name),
  ]);
  return freeAmong(
    name,
    FUNCTION_NAME_MAX_LENGTH,
    (each) => taken.has(each),
    name.replace(/\d+$/, '') || name,
  );
}

/** The rules of a function's name: among the program's other functions and its tabs. */
function functionNameRules(block: Blockly.Block | null): NameRules {
  return {
    maxLength: FUNCTION_NAME_MAX_LENGTH,
    free: (name) => (block ? uniqueFunctionName(name, block.workspace, block.id) : name),
    taken: 'numbered',
    example: 'names.exampleBlock',
  };
}

/** The rules of an input's name: among its define block's other inputs. */
function inputNameRules(block: DefineBlock | null, id: string): NameRules {
  const others = new Set(
    (block?.inputs_ ?? []).filter((input) => input.id !== id).map((input) => input.name),
  );
  return {
    maxLength: INPUT_NAME_MAX_LENGTH,
    free: (name) => freeAmong(name, INPUT_NAME_MAX_LENGTH, (each) => others.has(each)),
    taken: 'refused',
    example: 'names.exampleInput',
  };
}

const inputIdOf = (field: Blockly.Field) => (field.name ?? '').slice('INPUT_'.length);

function renameInput(block: DefineBlock, id: string, name: string): void {
  block.inputs_ = block.inputs_.map((input) => (input.id === id ? { ...input, name } : input));
}

/** Function names and the program's other names they may not take. */
function functionNameValidator(this: Blockly.FieldTextInput, text: string): string | null {
  const check = checkName(text, functionNameRules(this.getSourceBlock()));
  return check.ok ? check.name : null;
}

function inputNameValidator(this: Blockly.FieldTextInput, text: string): string | null {
  const block = this.getSourceBlock() as DefineBlock | null;
  const id = inputIdOf(this);
  const check = checkName(text, inputNameRules(block, id));
  if (!check.ok) return null;
  if (block) renameInput(block, id, check.name);
  return check.name;
}

/** The box a function's name is typed into: it says why when the name is not what was typed. */
const functionNameField = () =>
  new FieldName(NEW_FUNCTION_NAME, functionNameValidator, {
    rules: (field) => functionNameRules(field.getSourceBlock()),
  });

const inputNameField = (name: string) =>
  new FieldName(name, inputNameValidator, {
    rules: (field) =>
      inputNameRules(field.getSourceBlock() as DefineBlock | null, inputIdOf(field)),
    // “speed” is taken, but “spee” before it was a name: the block goes back with its field.
    kept: (field, kept) => {
      const block = field.getSourceBlock() as DefineBlock | null;
      if (block) renameInput(block, inputIdOf(field), kept);
    },
  });

/** The define block around `block`, if any. */
function enclosingDefinition(block: Blockly.Block): DefineBlock | null {
  let parent = block.getSurroundParent();
  while (parent) {
    if (parent.type === FUNCTION_BLOCKS.define) return parent as DefineBlock;
    parent = parent.getSurroundParent();
  }
  return null;
}

/** The current name of an input block's input: from its define block, else as saved. */
function inputName(block: InputBlock): string {
  const definition = enclosingDefinition(block);
  return (
    definition?.inputs_.find((input) => input.id === block.input_.id)?.name ?? block.input_.name
  );
}

// --- The blocks --------------------------------------------------------------------------

/** Records a change of a define block's inputs, so Undo and Redo can replay it. */
function changeInputs(block: DefineBlock, next: FunctionInput[]): void {
  const before = Blockly.Events.BlockChange.getExtraBlockState_(
    block as unknown as Blockly.BlockSvg,
  );
  block.inputs_ = next;
  block.updateShape_();
  const after = Blockly.Events.BlockChange.getExtraBlockState_(
    block as unknown as Blockly.BlockSvg,
  );
  if (before !== after) {
    Blockly.Events.fire(new Blockly.Events.BlockChange(block, 'mutation', null, before, after));
  }
}

const DEFINE_BLOCK = {
  init(this: DefineBlock) {
    this.inputs_ = [];
    this.appendDummyInput('HEAD')
      .appendField(new Blockly.FieldImage(ICONS.function, 24, 24, ''), 'ICON')
      .appendField(blockText('define'), 'DEFINE')
      .appendField(functionNameField(), 'NAME');
    this.appendStatementInput('DO');
    this.setStyle(FUNCTION_DEFINE_STYLE);
    this.setTooltip(
      blockText(
        'A block of your own. Name it, add inputs with ⊕, and put blocks inside. Use it from the Functions blocks, in this tab or in another.',
      ),
    );
    this.updateShape_();
  },
  saveExtraState(this: DefineBlock) {
    return this.inputs_.length > 0 ? { inputs: this.inputs_.map((input) => ({ ...input })) } : null;
  },
  loadExtraState(this: DefineBlock, state: unknown) {
    const inputs = (state as { inputs?: unknown } | null)?.inputs;
    this.inputs_ = isInputList(inputs) ? cleanInputs(inputs) : [];
    this.updateShape_();
  },
  updateShape_(this: DefineBlock) {
    const head = this.getInput('HEAD');
    if (!head) return;
    for (const field of [...head.fieldRow]) {
      const name = field.name ?? '';
      if (name.startsWith('INPUT_') || ['WITH', 'ADD', 'REMOVE'].includes(name)) {
        head.removeField(name, true);
      }
    }
    if (this.inputs_.length > 0) head.appendField(blockText('with'), 'WITH');
    for (const input of this.inputs_) {
      head.appendField(inputNameField(input.name), `INPUT_${input.id}`);
    }
    if (this.inputs_.length < MAX_FUNCTION_INPUTS) {
      head.appendField(
        new Blockly.FieldImage(ADD_PICTURE, 20, 20, blockText('Add an input'), () =>
          addInput(this),
        ),
        'ADD',
      );
    }
    if (this.inputs_.length > 0) {
      head.appendField(
        new Blockly.FieldImage(REMOVE_PICTURE, 20, 20, blockText('Remove the last input'), () =>
          removeInput(this),
        ),
        'REMOVE',
      );
    }
  },
  customContextMenu(
    this: DefineBlock,
    options: (
      | Blockly.ContextMenuRegistry.ContextMenuOption
      | Blockly.ContextMenuRegistry.LegacyContextMenuOption
    )[],
  ) {
    if (this.isInFlyout) return;
    const actions = tabActionsOf(this.workspace);
    if (!actions) return;
    const own = tabOf(this.workspace);
    for (const tab of programTabsOf(this.workspace)) {
      if (tab.id === own.id) continue;
      options.push({
        text: blockText('Move to the tab “{tab}”', { tab: tab.name }),
        enabled: true,
        callback: () => actions.moveToTab(this, tab.id),
      });
    }
  },
};

function addInput(block: DefineBlock): void {
  if (block.isInFlyout || block.inputs_.length >= MAX_FUNCTION_INPUTS) return;
  const taken = new Set(block.inputs_.map((input) => input.name));
  const name =
    NEW_INPUT_NAMES.find((candidate) => !taken.has(candidate)) ??
    Array.from({ length: MAX_FUNCTION_INPUTS + 1 }, (_, i) => `input${i + 1}`).find(
      (candidate) => !taken.has(candidate),
    ) ??
    'input';
  changeInputs(block, [...block.inputs_, { id: Blockly.utils.idGenerator.genUid(), name }]);
}

function removeInput(block: DefineBlock): void {
  if (block.isInFlyout || block.inputs_.length === 0) return;
  changeInputs(block, block.inputs_.slice(0, -1));
}

/**
 * The function a call block runs, as a dropdown of the functions this tab may use. The value is
 * the define block's id; the text is the function's current name.
 */
export class FieldFunction extends Blockly.FieldDropdown {
  constructor(validator?: Blockly.FieldDropdownValidator) {
    super(function (this: Blockly.FieldDropdown) {
      return (this as FieldFunction).menuOptions();
    }, validator);
  }

  /** Functions this block's tab may use, and the current one even if it is gone. */
  menuOptions(): Blockly.MenuOption[] {
    const block = this.getSourceBlock() as CallBlock | null;
    if (!block) return [[NEW_FUNCTION_NAME, '']];
    const options: Blockly.MenuOption[] = callableFunctions(block.workspace).map((info) => [
      info.tab.id === tabOf(block.workspace).id ? info.name : `${info.name} (tab ${info.tab.name})`,
      info.id,
    ]);
    const value = this.getValue();
    if (value && !options.some((option) => option[1] === value)) {
      options.push([block.func_.name, value]);
    }
    return options.length > 0 ? options : [[block.func_.name, value ?? '']];
  }

  /** Any id: the function may be in a tab that is not loaded yet, or gone (a problem). */
  protected override doClassValidation_(value?: unknown): string | null {
    return typeof value === 'string' ? value : null;
  }

  protected override getText_(): string {
    const block = this.getSourceBlock() as CallBlock | null;
    if (!block) return NEW_FUNCTION_NAME;
    const info = collectFunctions(programTabsOf(block.workspace)).get(this.getValue() ?? '');
    return info?.name ?? block.func_.name;
  }
}

/** Functions a block in `workspace`'s tab may call: its own tab's, and other tabs' but main's. */
export function callableFunctions(workspace: Blockly.Workspace): FunctionInfo[] {
  const tab = tabOf(workspace);
  const functions = [...collectFunctions(programTabsOf(workspace)).values()].filter(
    (info) => info.enabled,
  );
  const mainId = programTabsOf(workspace)[0]?.id ?? MAIN_TAB_ID;
  return [
    ...functions.filter((info) => info.tab.id === tab.id),
    ...functions.filter((info) => info.tab.id !== tab.id && info.tab.id !== mainId),
  ];
}

const CALL_BLOCK = {
  init(this: CallBlock) {
    this.func_ = { name: NEW_FUNCTION_NAME, inputs: [] };
    this.appendDummyInput('HEAD')
      .appendField(new Blockly.FieldImage(ICONS.function, 24, 24, ''), 'ICON')
      .appendField(
        new FieldFunction(function (this: Blockly.FieldDropdown, id: string) {
          const block = this.getSourceBlock() as CallBlock | null;
          const info = block ? collectFunctions(programTabsOf(block.workspace)).get(id) : undefined;
          if (block && info && !block.isDeadOrDying()) {
            block.func_ = { name: info.name, inputs: [...info.inputs] };
            block.updateShape_(true);
          }
          return id;
        }) as unknown as Blockly.Field,
        'FUNC',
      );
    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setInputsInline(true);
    this.setStyle(FUNCTION_STYLE);
    this.setTooltip(() => {
      const info = collectFunctions(programTabsOf(this.workspace)).get(
        this.getFieldValue('FUNC') as string,
      );
      return info
        ? blockText('Runs the blocks in “define {name}” (tab {tab}), then carries on.', {
            name: info.name,
            tab: info.tab.name,
          })
        : blockText('Runs a function of your own.');
    });
  },
  saveExtraState(this: CallBlock) {
    return { name: this.func_.name, inputs: this.func_.inputs.map((input) => ({ ...input })) };
  },
  loadExtraState(this: CallBlock, state: unknown) {
    const saved = (state ?? {}) as { name?: unknown; inputs?: unknown };
    this.func_ = {
      name:
        (typeof saved.name === 'string' && cleanOwnName(saved.name, FUNCTION_NAME_MAX_LENGTH)) ||
        NEW_FUNCTION_NAME,
      inputs: isInputList(saved.inputs) ? cleanInputs(saved.inputs) : [],
    };
    // While loading, the saved inputs bring their own blocks.
    this.updateShape_(false);
  },
  updateShape_(this: CallBlock, withShadows: boolean) {
    const wanted = this.func_.inputs;
    for (const input of [...this.inputList]) {
      if (
        input.name.startsWith('ARG_') &&
        !wanted.some((item) => `ARG_${item.id}` === input.name)
      ) {
        this.removeInput(input.name);
      }
    }
    for (const item of wanted) {
      const name = `ARG_${item.id}`;
      const existing = this.getInput(name);
      if (existing) {
        this.setFieldValue(item.name, `LABEL_${item.id}`);
        continue;
      }
      const input = this.appendValueInput(name).appendField(item.name, `LABEL_${item.id}`);
      if (withShadows)
        input.connection?.setShadowState({ type: 'math_number', fields: { NUM: 0 } });
    }
    // Inputs in the function's order.
    for (let i = wanted.length - 1; i >= 0; i -= 1) {
      const next = wanted[i + 1];
      this.moveInputBefore(`ARG_${wanted[i]!.id}`, next ? `ARG_${next.id}` : null);
    }
  },
};

const INPUT_BLOCK = {
  init(this: InputBlock) {
    this.input_ = { id: '', name: 'x' };
    this.appendDummyInput().appendField('x', 'NAME');
    this.setOutput(true);
    this.setStyle(FUNCTION_STYLE);
    this.setTooltip(
      blockText(
        'An input of a function of your own: the value the call block gives it. Use it inside that function’s “define” block.',
      ),
    );
  },
  saveExtraState(this: InputBlock) {
    return { input: this.input_.id, name: this.input_.name };
  },
  loadExtraState(this: InputBlock, state: unknown) {
    const saved = (state ?? {}) as { input?: unknown; name?: unknown };
    const name =
      typeof saved.name === 'string' ? cleanOwnName(saved.name, INPUT_NAME_MAX_LENGTH) : '';
    this.input_ = {
      id: typeof saved.input === 'string' ? saved.input.slice(0, 64) : '',
      name: name || 'x',
    };
    this.setFieldValue(this.input_.name, 'NAME');
  },
};

let registered = false;

export function registerFunctionBlocks(): void {
  if (registered) return;
  registered = true;
  for (const [type, definition] of [
    [FUNCTION_BLOCKS.define, DEFINE_BLOCK],
    [FUNCTION_BLOCKS.call, CALL_BLOCK],
    [FUNCTION_BLOCKS.input, INPUT_BLOCK],
  ] as const) {
    if (!Blockly.Blocks[type]) Blockly.Blocks[type] = definition;
  }
}

// --- Keeping call and input blocks up to date ----------------------------------------------

/**
 * Brings every call block's name and inputs, and every input block's name, in line with the
 * define blocks, in all tabs. Not recorded for Undo: the define block's own change is, and this
 * follows it both ways. Returns whether anything changed.
 *
 * A call whose define block is gone runs the function of the same name, if there is exactly one:
 * a define block that is cut and pasted, in its own tab or another, gets a new id, and its calls
 * still work (decision 10 of the ADR).
 */
export function syncFunctionBlocks(tabs: readonly ProgramTab[]): boolean {
  const functions = collectFunctions(tabs);
  let changed = false;
  const wasEnabled = Blockly.Events.isEnabled();
  if (wasEnabled) Blockly.Events.disable();
  try {
    for (const tab of tabs) {
      for (const block of tab.workspace.getBlocksByType(FUNCTION_BLOCKS.call, false)) {
        const call = block as CallBlock;
        if ((call as unknown as Partial<Blockly.BlockSvg>).isDragging?.()) continue;
        let info = functions.get(call.getFieldValue('FUNC') as string);
        if (!info) {
          const named = [...functions.values()].filter((each) => each.name === call.func_.name);
          if (named.length !== 1) continue;
          info = named[0]!;
          call.setFieldValue(info.id, 'FUNC');
          call.getField('FUNC')?.forceRerender();
          changed = true;
        }
        if (info.name === call.func_.name && sameInputs(info.inputs, call.func_.inputs)) continue;
        call.func_ = { name: info.name, inputs: [...info.inputs] };
        call.updateShape_(true);
        call.getField('FUNC')?.forceRerender();
        changed = true;
      }
      for (const block of tab.workspace.getBlocksByType(FUNCTION_BLOCKS.input, false)) {
        const input = block as InputBlock;
        const name = inputName(input);
        if (name === input.input_.name) continue;
        input.input_ = { ...input.input_, name };
        input.setFieldValue(name, 'NAME');
        changed = true;
      }
    }
  } finally {
    if (wasEnabled) Blockly.Events.enable();
  }
  return changed;
}

// --- Python ----------------------------------------------------------------------------------

/** What the function blocks need to know while one tab is generated (set by ./generator.ts). */
export interface FunctionGeneration {
  readonly functions: ReadonlyMap<string, FunctionInfo>;
  readonly tab: ProgramTab;
  /** Module-level names of this tab's file a function may assign: they need `global`. */
  readonly moduleNames: readonly string[];
  /** Tabs this file imports, because it calls their functions. */
  readonly imports: Set<string>;
}

let generation: FunctionGeneration | null = null;

export function beginFunctionGeneration(context: FunctionGeneration): void {
  generation = context;
}

export function endFunctionGeneration(): void {
  generation = null;
}

/** Whether `name` appears in `code` as a name of its own (not `x.name`, not inside a word). */
export function usesName(code: string, name: string): boolean {
  return new RegExp(`(?:^|[^\\w.])${name}\\b`).test(code);
}

/**
 * The `global` line for a body that uses module-level names of the file being made (`x = 0` in
 * Setup or Variables): a function's, or a place's in "at the same time" (./tasks.ts). Names in
 * `exclude` (the function's own inputs) are left out.
 */
export function moduleGlobalLine(
  body: string,
  exclude: readonly string[] = [],
  assignedOnly = false,
): string {
  const globals = (generation?.moduleNames ?? []).filter(
    (moduleName) =>
      !exclude.includes(moduleName) &&
      (assignedOnly ? assignsName(body, moduleName) : usesName(body, moduleName)),
  );
  return globals.length > 0 ? `${INDENT}global ${globals.join(', ')}\n` : '';
}

/**
 * Whether `code` sets `name` (`name = …`, `name += …`, `for name in …`): a function nested in
 * another, or `main()`, needs `global` only for those; it reads the others as they are.
 */
export function assignsName(code: string, name: string): boolean {
  return new RegExp(`^\\s*(?:${name}\\s*(?:[-+*/%]|//)?=(?!=)|for\\s+${name}\\s+in\\b)`, 'm').test(
    code,
  );
}

/** What Python calls the inputs of the function a block is in, if it is in one. */
export const enclosingInputs = (block: Blockly.Block): string[] =>
  inputsAround(block).map((input) => input.python);

export function registerFunctionGenerators(): void {
  const g = pythonGenerator;
  g.forBlock[FUNCTION_BLOCKS.define] = (block) => {
    const python = pythonOfFunction(block.id);
    // No name, no Python: only a block that is in no program has none.
    if (!python) return '';
    const inputs = [...python.inputs.values()];
    const body = g.statementToCode(block, 'DO') || g.PASS;
    // In the marked copy (ADR 0028), a step each time the function is called, after `global`.
    const mark = hatMark(block);
    return `def ${python.name}(${inputs.join(', ')}):\n${moduleGlobalLine(body, inputs)}${mark ? `${INDENT}${mark}` : ''}${body}`;
  };
  g.forBlock[FUNCTION_BLOCKS.call] = (block) => {
    const call = block as CallBlock;
    const info = generation?.functions.get(call.getFieldValue('FUNC') as string);
    const python = info && pythonOfFunction(info.id);
    if (!python) {
      // The child's name, so only its Python-name characters (the call is a problem anyway).
      const missing = cleanPythonName(call.func_.name, FUNCTION_NAME_MAX_LENGTH) || 'a function';
      return `pass  # ${missing} is missing\n`;
    }
    const args = info.inputs.map(
      (input) => g.valueToCode(call, `ARG_${input.id}`, Order.NONE) || '0',
    );
    noteCall(info.id);
    const own = info.tab.id === generation?.tab.id;
    if (!own) generation?.imports.add(info.tab.name);
    return `${own ? '' : `${info.tab.name}.`}${python.name}(${args.join(', ')})\n`;
  };
  g.forBlock[FUNCTION_BLOCKS.input] = (block) => {
    const { id, name } = (block as InputBlock).input_;
    const definition = enclosingDefinition(block);
    const python = definition && pythonOfFunction(definition.id)?.inputs.get(id);
    if (python) return [python, Order.ATOMIC];
    // Outside its “define” block it is a problem; its name as far as it can be one.
    const plain = cleanPythonName(name, INPUT_NAME_MAX_LENGTH);
    return [isPlainName(plain, INPUT_NAME_MAX_LENGTH) ? plain : 'x', Order.ATOMIC];
  };
}

// --- Problems --------------------------------------------------------------------------------

export interface FunctionProblem {
  readonly tabId: string;
  readonly blockId: string;
  readonly message: string;
}

/** Calls and inputs that cannot work, and functions with the same name. */
export function functionProblems(
  tabs: readonly ProgramTab[],
  functions: ReadonlyMap<string, FunctionInfo>,
): FunctionProblem[] {
  const problems: FunctionProblem[] = [];
  const mainId = tabs[0]?.id;
  const byName = new Map<string, FunctionInfo>();
  for (const info of functions.values()) {
    if (!info.enabled) continue;
    const twin = byName.get(info.name);
    if (twin) {
      problems.push({
        tabId: info.tab.id,
        blockId: info.id,
        message: sentenceText(
          'Two functions are called “{name}” (tabs {first} and {second}). Rename one.',
          { name: info.name, first: twin.tab.name, second: info.tab.name },
        ),
      });
    } else {
      byName.set(info.name, info);
    }
    if (tabs.some((tab) => tab.name === info.name)) {
      problems.push({
        tabId: info.tab.id,
        blockId: info.id,
        message: sentenceText(
          '“{name}” is also the name of a tab. Rename the function or the tab.',
          {
            name: info.name,
          },
        ),
      });
    }
  }
  for (const tab of tabs) {
    for (const block of tab.workspace.getBlocksByType(FUNCTION_BLOCKS.call, false)) {
      if (!block.isEnabled()) continue;
      const call = block as CallBlock;
      const info = functions.get(call.getFieldValue('FUNC') as string);
      const name = info?.name ?? call.func_.name;
      if (!info) {
        problems.push({
          tabId: tab.id,
          blockId: block.id,
          message: sentenceText(
            'There is no function “{name}” any more. Remove this block, or tap its name to choose another.',
            { name },
          ),
        });
      } else if (!info.enabled) {
        problems.push({
          tabId: tab.id,
          blockId: block.id,
          message: sentenceText(
            'The function “{name}” is turned off. Turn its “define” block back on.',
            { name },
          ),
        });
      } else if (info.tab.id === mainId && tab.id !== mainId) {
        problems.push({
          tabId: tab.id,
          blockId: block.id,
          message: sentenceText(
            '“{name}” is in the main tab, so other tabs cannot use it. Move it to a tab: right-click its “define” block.',
            { name },
          ),
        });
      }
    }
    for (const block of tab.workspace.getBlocksByType(FUNCTION_BLOCKS.input, false)) {
      if (!block.isEnabled()) continue;
      const input = block as InputBlock;
      const definition = enclosingDefinition(block);
      if (!definition) {
        problems.push({
          tabId: tab.id,
          blockId: block.id,
          message: sentenceText(
            '“{name}” is an input of a function. Use it inside that function’s “define” block.',
            { name: input.input_.name },
          ),
        });
      } else if (!definition.inputs_.some((item) => item.id === input.input_.id)) {
        problems.push({
          tabId: tab.id,
          blockId: block.id,
          message: sentenceText('“{name}” has no input “{input}”. Use one of its own inputs.', {
            name: definition.getFieldValue('NAME') as string,
            input: input.input_.name,
          }),
        });
      }
    }
  }
  return problems;
}

// --- Toolbox ---------------------------------------------------------------------------------

const label = (text: string, values?: Record<string, string>): FlyoutItem => ({
  kind: 'label',
  text: blockText(text, values),
});

/** A call block for the toolbox. */
function callItem(info: FunctionInfo): FlyoutItem {
  return {
    kind: 'block',
    type: FUNCTION_BLOCKS.call,
    extraState: { name: info.name, inputs: info.inputs.map((input) => ({ ...input })) },
    fields: { FUNC: info.id },
    inputs: Object.fromEntries(
      info.inputs.map((input) => [
        `ARG_${input.id}`,
        { shadow: { type: 'math_number', fields: { NUM: 0 } } },
      ]),
    ),
  };
}

/** The Functions category: a new define block, the functions this tab may use, its inputs. */
export function functionsFlyout(workspace: Blockly.Workspace): FlyoutItem[] {
  const tabs = programTabsOf(workspace);
  const tab = tabOf(workspace);
  const main = tabs[0];
  const functions = [...collectFunctions(tabs).values()].filter((info) => info.enabled);
  const items: FlyoutItem[] = [
    label('Make a block of your own: name it, add inputs with ⊕, put blocks inside.'),
    {
      kind: 'block',
      type: FUNCTION_BLOCKS.define,
      fields: { NAME: uniqueFunctionName(NEW_FUNCTION_NAME, workspace, null) },
    },
  ];
  const own = functions.filter((info) => info.tab.id === tab.id);
  if (own.length > 0) {
    items.push(label(tab.id === main?.id ? 'Functions in main' : 'Functions in this tab'));
    items.push(...own.map(callItem));
    const inputs = own.flatMap((info) => info.inputs.map((input) => ({ info, input })));
    if (inputs.length > 0) {
      items.push(label('Inputs: use each inside its own “define” block'));
      for (const { input } of inputs) {
        items.push({
          kind: 'block',
          type: FUNCTION_BLOCKS.input,
          extraState: { input: input.id, name: input.name },
        });
      }
    }
  }
  for (const other of tabs) {
    if (other.id === tab.id || other.id === main?.id) continue;
    const theirs = functions.filter((info) => info.tab.id === other.id);
    if (theirs.length === 0) continue;
    items.push(label('From the tab “{tab}”', { tab: other.name }));
    items.push(...theirs.map(callItem));
  }
  if (tab.id !== main?.id && functions.some((info) => info.tab.id === main?.id)) {
    items.push(label('Functions in main can be used only in main.'));
  }
  return items;
}
