/**
 * Editing a tab's Python on the Blocks page (ADR 0014).
 *
 * `pythonForEditing` gives the tab's file as the generator writes it, with the parts the user may
 * change: the Functions section and, in main, the program under Main. Everything else (imports,
 * Config, Setup, Helpers, Variables) comes from the blocks and the devices, and stays as it is.
 *
 * `readTabPython` turns that text back into the tab's blocks: the functions and main's program
 * are replaced; the "set up" block, loose blocks, and blocks that only change the Config are
 * kept. It changes nothing itself: it returns the problems, or the tab's new saved state.
 */
import type { SyntaxNode, Tree } from '@lezer/common';
import * as Blockly from 'blockly/core';
import { pythonGenerator } from 'blockly/python';
import {
  FUNCTION_BLOCKS,
  FUNCTION_NAME_MAX_LENGTH,
  INPUT_NAME_MAX_LENGTH,
  MAX_FUNCTION_INPUTS,
  collectFunctions,
} from '../functions';
import { WHEN_BLOCK } from '../events';
import { functionNames } from '../function-names';
import { generateTabs, rule, type GenerateOptions } from '../generator';
import { isList } from '../lists';
import { sentenceText } from '../language';
import { motorCount, moreMotorsMark } from '../more-motors';
import { LISTS, LIST_VARIABLE_TYPE } from '../names';
import type { NamesShown } from '../names-shown';
import { isDeviceType, type DeviceType } from '../pybricks';
import { registerBlocks } from '../register';
import { SHARED_VARIABLE_TYPE } from '../shared';
import { PYTHON_NAME, isReservedName, type ProgramTab } from '../tabs';
import {
  NOT_OFFERED,
  Reader,
  SILENT_BLOCKS,
  addComment,
  blockTypes,
  chain,
  newId,
  type FunctionRef,
  type ReaderContext,
} from './reader';
import type { BlockState } from './shadows';
import {
  Source,
  asCall,
  isAsyncDef,
  parsePython,
  parts,
  statements,
  type PythonProblem,
} from './syntax';
import type { ProgramNames } from './vocabulary';

export type { PythonProblem } from './syntax';

/** A range of the text the user may change. */
export interface TextRange {
  readonly from: number;
  readonly to: number;
}

export interface PythonEdit {
  readonly tabId: string;
  /** `main.py`, or the tab's name and `.py`. */
  readonly fileName: string;
  readonly text: string;
  /** The parts the user may change; the rest is made from the blocks. */
  readonly editable: readonly TextRange[];
  /** This program's names, for the editor's suggestions (./vocabulary.ts). */
  readonly names: ProgramNames;
}

const FUNCTIONS = 'Functions';
const MAIN = 'Main';
/** How main's program starts in a program that runs with run_task (../generator.ts). */
const ASYNC_MAIN = 'async def main():\n';
/**
 * `run_task(main())`, or with the "when" blocks `run_task(multitask(main(), when_1(), …,
 * race=True))` (../events.ts), on its own or in the try … finally that stops the motors. The
 * blocks write it, so its list of "when" functions is not read.
 */
const RUN_MAIN = /^run_task\((?:main\(\)|multitask\(main\(\),.*\))\)$/;
const RULE = /^# --- ([A-Za-z ]+?) -+$/;

/** Where each section heading is: its title, and where its line starts and ends. */
function headings(text: string): { title: string; from: number; to: number }[] {
  const out: { title: string; from: number; to: number }[] = [];
  let from = 0;
  for (const line of text.split('\n')) {
    const match = RULE.exec(line);
    if (match && line === rule(match[1]!))
      out.push({ title: match[1]!, from, to: from + line.length });
    from += line.length + 1;
  }
  return out;
}

/** The parts of a file the user may change (see the module comment). */
export function editableRanges(text: string, isMain: boolean): TextRange[] {
  const marks = headings(text);
  const ranges: TextRange[] = [];
  const end = (index: number) => marks[index + 1]?.from ?? text.length;
  for (const [index, mark] of marks.entries()) {
    const start = Math.min(text.length, mark.to + 1);
    if (mark.title === FUNCTIONS) ranges.push({ from: start, to: end(index) });
    if (mark.title === MAIN && isMain) {
      const stop = end(index);
      const body = text.slice(start, stop);
      if (body.startsWith(ASYNC_MAIN)) {
        // A program that runs with run_task (ADR 0025): the program is inside `async def main()`.
        const run = body.search(/\n\n\n(?:try:\n|run_task\()/);
        ranges.push({ from: start + ASYNC_MAIN.length, to: run >= 0 ? start + run + 1 : stop });
      } else if (body.startsWith('try:\n')) {
        const finallyAt = body.lastIndexOf('\nfinally:');
        ranges.push({
          from: start + 'try:\n'.length,
          to: finallyAt >= 0 ? start + finallyAt + 1 : stop,
        });
      } else {
        ranges.push({ from: start, to: stop });
      }
    }
  }
  return ranges;
}

/** The tab's file for editing, with an empty Functions section to type into if it has none. */
export function pythonForEditing(
  tabs: readonly ProgramTab[],
  tabId: string,
  options: GenerateOptions = {},
): PythonEdit {
  registerBlocks();
  const tab = tabs.find((each) => each.id === tabId);
  if (!tab) throw new Error(`No tab ${tabId}.`);
  const isMain = tab === tabs[0];
  const program = generateTabs(tabs, options);
  const file = program.files.find((each) => each.tabId === tabId);
  const fileName = isMain ? 'main.py' : `${tab.name}.py`;
  let text = file?.code ?? `# Generated by MatPilot from blocks: the tab “${tab.name}”.\n`;
  if (!headings(text).some((mark) => mark.title === FUNCTIONS)) {
    const section = `${rule(FUNCTIONS)}\n\n\n`;
    const main = headings(text).find((mark) => mark.title === MAIN);
    text = main
      ? `${text.slice(0, main.from)}${section}${text.slice(main.from)}`
      : `${text.trimEnd()}\n\n${section}`;
  }
  return {
    tabId,
    fileName,
    text,
    editable: editableRanges(text, isMain),
    names: programNames(tabs, tab),
  };
}

/** The names the tab's Python may use: its variables and lists, shared ones, devices, functions, tabs. */
export function programNames(tabs: readonly ProgramTab[], tab: ProgramTab): ProgramNames {
  const main = tabs[0]!;
  const shared: string[] = [];
  const inMain = pythonNames(main.workspace);
  for (const [name, variable] of inMain) {
    if (variable.getType() === SHARED_VARIABLE_TYPE) shared.push(name);
  }
  const variables: string[] = [];
  const lists: string[] = [];
  const devices: { name: string; type: DeviceType }[] = [];
  const inTab = pythonNames(tab.workspace);
  for (const [name, variable] of inTab) {
    const type = variable.getType();
    if (isDeviceType(type)) devices.push({ name, type });
    else if (isList(variable)) lists.push(name);
    else if (type === '') variables.push(name);
  }
  const functions: ProgramNames['functions'][number][] = [];
  const modules = new Set<string>();
  const own = namesShownIn(inMain, inTab);
  const pythons = functionNames(tabs);
  for (const info of collectFunctions(tabs).values()) {
    if (!info.enabled) continue;
    const { name, inputs } = pythons.get(info.id)!;
    const shown = {
      name,
      own: info.name,
      inputs: info.inputs.map((input) => ({ name: inputs.get(input.id)!, own: input.name })),
    };
    if (info.tab === tab) functions.push({ ...shown, tab: null });
    else if (info.tab !== main) {
      functions.push({ ...shown, tab: info.tab.name });
      modules.add(info.tab.name);
    }
  }
  return { variables, lists, shared, devices, functions, tabs: [...modules], own };
}

export interface PythonRead {
  readonly problems: readonly PythonProblem[];
  /** The tab's new saved state (Blockly's workspace JSON), when there are no problems. */
  readonly state: object | null;
  /** Define blocks that are new, with no place yet: the editor puts them below the others. */
  readonly unplaced: readonly string[];
  /** Blocks that were turned off in the replaced code: the Python leaves them out. */
  readonly droppedDisabled: number;
}

type VariableState = { name: string; id: string; type?: string };

/** `type` and `type|FIELD=value,...` for each block: which kinds the tab used. */
function signatures(workspace: Blockly.Workspace): Set<string> {
  const out = new Set<string>();
  for (const block of workspace.getAllBlocks(false)) {
    const fields: string[] = [];
    for (const input of block.inputList) {
      for (const field of input.fieldRow) {
        const value: unknown = field.getValue();
        if (
          field.name &&
          field.isSerializable() &&
          !(field instanceof Blockly.FieldVariable) &&
          (typeof value === 'string' || typeof value === 'number')
        ) {
          fields.push(`${field.name}=${String(value)}`);
        }
      }
    }
    if (motorCount(block) > 1) out.add(moreMotorsMark(block.type));
    out.add(block.type);
    out.add(`${block.type}|${fields.sort().join(',')}`);
  }
  return out;
}

/** Python names of a workspace's variables, as the generator gives them. */
function pythonNames(
  workspace: Blockly.Workspace,
): Map<string, Blockly.IVariableModel<Blockly.IVariableState>> {
  pythonGenerator.init(workspace);
  const out = new Map<string, Blockly.IVariableModel<Blockly.IVariableState>>();
  for (const variable of workspace.getVariableMap().getAllVariables()) {
    out.set(pythonGenerator.getVariableName(variable.getId()), variable);
  }
  return out;
}

/** What the child calls what a tab's Python may name: the shared variables, named in main, and its own. */
function namesShownIn(
  main: ReturnType<typeof pythonNames>,
  tab: ReturnType<typeof pythonNames>,
): NamesShown {
  const named = [
    ...[...main].filter(([, variable]) => variable.getType() === SHARED_VARIABLE_TYPE),
    ...[...tab].filter(([, variable]) => variable.getType() !== SHARED_VARIABLE_TYPE),
  ];
  return new Map(named.map(([python, variable]) => [python, variable.getName()]));
}

/** The `#` comments inside these spans, in order (section headings are not comments). */
function editableComments(
  tree: Tree,
  source: Source,
  spans: readonly ({ from: number; to: number } | null | undefined)[],
): SyntaxNode[] {
  const inside = spans.filter((span): span is { from: number; to: number } => !!span);
  const out: SyntaxNode[] = [];
  tree.iterate({
    enter(node) {
      if (node.name !== 'Comment') return;
      const text = source.of(node.node);
      const heading = RULE.exec(text);
      if (heading && text === rule(heading[1]!)) return;
      if (inside.some((span) => node.from >= span.from && node.from < span.to)) out.push(node.node);
    },
  });
  return out;
}

/** Names assigned anywhere in these statements (`x = ...`, `x += ...`, `for x in ...`). */
function assignedNames(source: Source, nodes: readonly SyntaxNode[]): Set<string> {
  const out = new Set<string>();
  for (const node of nodes) {
    const cursor = node.cursor();
    do {
      if (cursor.name === 'AssignStatement' || cursor.name === 'UpdateStatement') {
        const target = cursor.node.firstChild;
        if (target?.name === 'VariableName') out.add(source.of(target));
      } else if (cursor.name === 'ForStatement') {
        const target = parts(cursor.node)[1];
        if (target?.name === 'VariableName') out.add(source.of(target));
      }
    } while (cursor.next() && cursor.from < node.to);
  }
  return out;
}

/** Names something is added to anywhere in these statements (`list_add(x, ...)`): lists. */
function addedNames(source: Source, nodes: readonly SyntaxNode[]): Set<string> {
  const out = new Set<string>();
  for (const node of nodes) {
    const cursor = node.cursor();
    do {
      if (cursor.name !== 'CallExpression') continue;
      const call = asCall(source, cursor.node);
      const first = call?.args.positional[0];
      if (first?.name === 'VariableName' && source.dotted(call!.callee)?.join('.') === LISTS.add) {
        out.add(source.of(first));
      }
    } while (cursor.next() && cursor.from < node.to);
  }
  return out;
}

export interface ReadOptions {
  /**
   * A Learn level's blocks (ADR 0022): the block types the Python may become. Python that needs
   * another block is a problem, as Python with no block is. Every type when absent.
   */
  readonly offered?: ReadonlySet<string>;
}

export function readTabPython(
  tabs: readonly ProgramTab[],
  tabId: string,
  text: string,
  options: ReadOptions = {},
): PythonRead {
  const { offered } = options;
  registerBlocks();
  const failed = (problems: readonly PythonProblem[]): PythonRead => ({
    problems,
    state: null,
    unplaced: [],
    droppedDisabled: 0,
  });
  const tab = tabs.find((each) => each.id === tabId);
  const main = tabs[0];
  if (!tab || !main)
    return failed([{ from: 0, to: 0, message: sentenceText('This tab is gone.') }]);
  const isMain = tab === main;
  const source = new Source(text);
  const { tree, problems: syntax } = parsePython(text);
  if (syntax.length > 0) return failed(syntax);

  // --- Sections: the statements under "Functions" and "Main" --------------------------------
  const problems: PythonProblem[] = [];
  const definitions: SyntaxNode[] = [];
  let program: SyntaxNode[] = [];
  let section = '';
  // Where the Functions part and main's program are, for their comments.
  const spans = new Map<string, { from: number; to: number }>();
  let mainBody: { from: number; to: number } | null = null;
  let asyncMain = false;
  // "when" blocks (../events.ts): an async def after main(), each.
  const whenDefs: SyntaxNode[] = [];
  for (let node = tree.topNode.firstChild; node; node = node.nextSibling) {
    if (node.name === 'Comment') {
      const match = RULE.exec(source.of(node));
      if (match && source.of(node) === rule(match[1]!)) {
        const open = spans.get(section);
        if (open) spans.set(section, { from: open.from, to: node.from });
        section = match[1]!;
        spans.set(section, { from: node.to, to: text.length });
      }
      continue;
    }
    if (section === FUNCTIONS) {
      if (node.name === 'FunctionDefinition') definitions.push(node);
      else
        problems.push({
          from: node.from,
          to: node.to,
          message: sentenceText(
            'Only functions (def …) go in the “Functions” part. Put this under Main.',
          ),
        });
    } else if (section === MAIN && isMain) {
      const finallyWord =
        node.name === 'TryStatement' ? parts(node).find((part) => part.name === 'finally') : null;
      const runsMain =
        RUN_MAIN.test(source.compact(node)) ||
        (node.name === 'TryStatement' &&
          finallyWord !== undefined &&
          RUN_MAIN.test(
            statements(node.getChild('Body')!)
              .map((each) => source.compact(each))
              .join(';'),
          ));
      if (
        isAsyncDef(node) &&
        source.of(node.getChild('VariableName') ?? node) === 'main' &&
        program.length === 0 &&
        !asyncMain
      ) {
        // async def main(): the program; `global` lines come from the blocks.
        asyncMain = true;
        const body = node.getChild('Body')!;
        mainBody = { from: body.from, to: body.to };
        program = statements(body);
        while (
          program[0]?.name === 'ScopeStatement' &&
          source.of(program[0]).startsWith('global')
        ) {
          program = program.slice(1);
        }
      } else if (asyncMain && isAsyncDef(node)) {
        whenDefs.push(node);
      } else if (asyncMain && runsMain) {
        // run_task(main()) runs it; the blocks write it.
      } else if (node.name === 'TryStatement' && finallyWord && program.length === 0) {
        const body = node.getChild('Body')!;
        mainBody = { from: body.from, to: body.to };
        program = statements(body);
      } else {
        program.push(node);
      }
    }
  }
  program = program.filter((node) => node.name !== 'PassStatement');

  // --- Names ---------------------------------------------------------------------------------
  const mainNames = pythonNames(main.workspace);
  const shared = new Map<string, string>();
  for (const [name, variable] of mainNames) {
    if (variable.getType() === SHARED_VARIABLE_TYPE) shared.set(name, variable.getId());
  }
  const tabNames = pythonNames(tab.workspace);
  const names = namesShownIn(mainNames, tabNames);
  const devices = new Map<string, { id: string; type: DeviceType }>();
  const variables = new Map<string, string>();
  const lists = new Map<string, string>();
  for (const [name, variable] of tabNames) {
    const type = variable.getType();
    if (isDeviceType(type)) devices.set(name, { id: variable.getId(), type });
    else if (isList(variable)) lists.set(name, variable.getId());
    else if (type === '') variables.set(name, variable.getId());
  }

  // --- Functions -----------------------------------------------------------------------------
  const pythons = functionNames(tabs);
  /** The blocks of your own there are, by what Python calls them. */
  const all = [...collectFunctions(tabs).values()].map((info) => {
    const { name, inputs } = pythons.get(info.id)!;
    return {
      tab: info.tab,
      id: info.id,
      name,
      own: info.name,
      inputs: info.inputs.map((input) => ({
        id: input.id,
        name: inputs.get(input.id)!,
        own: input.name,
      })),
    };
  });
  const oldOwn = new Map(all.filter((info) => info.tab === tab).map((info) => [info.name, info]));
  const otherFunctions = new Map<string, Map<string, FunctionRef>>();
  const mainFunctions = new Set<string>();
  const takenElsewhere = new Map<string, string>();
  for (const info of all) {
    if (info.tab === tab) continue;
    takenElsewhere.set(info.name, info.tab.name);
    if (info.tab === main) {
      mainFunctions.add(info.name);
      continue;
    }
    const byName = otherFunctions.get(info.tab.name) ?? new Map<string, FunctionRef>();
    byName.set(info.name, info);
    otherFunctions.set(info.tab.name, byName);
  }
  const tabModuleNames = tabs.map((each) => each.name);
  const ownFunctions = new Map<string, FunctionRef>();
  const refs = new Map<SyntaxNode, FunctionRef>();
  for (const node of definitions) {
    const nameNode = node.getChild('VariableName');
    const params = node.getChild('ParamList');
    if (!nameNode || !params) {
      problems.push({
        from: node.from,
        to: node.to,
        message: sentenceText('A function is def name(inputs):.'),
      });
      continue;
    }
    const name = source.of(nameNode);
    const where = { from: nameNode.from, to: nameNode.to };
    if (!PYTHON_NAME.test(name) || name.length > FUNCTION_NAME_MAX_LENGTH) {
      problems.push({
        ...where,
        message: sentenceText(
          'A function name starts with a letter, then letters, numbers or _, at most {max} characters.',
          { max: FUNCTION_NAME_MAX_LENGTH },
        ),
      });
      continue;
    }
    if (isReservedName(name) || tabModuleNames.includes(name) || devices.has(name)) {
      problems.push({
        ...where,
        message: sentenceText('“{name}” is already a name the program uses. Choose another name.', {
          name,
        }),
      });
      continue;
    }
    if (takenElsewhere.has(name)) {
      problems.push({
        ...where,
        message: sentenceText('The tab “{tab}” already has a function “{name}”.', {
          tab: takenElsewhere.get(name)!,
          name,
        }),
      });
      continue;
    }
    if (ownFunctions.has(name)) {
      problems.push({
        ...where,
        message: sentenceText('There are two functions called “{name}”.', { name }),
      });
      continue;
    }
    const inputNames: string[] = [];
    for (const param of parts(params)) {
      const paramName = source.of(param);
      if (param.name !== 'VariableName') {
        problems.push({
          from: param.from,
          to: param.to,
          message: sentenceText('Function inputs are names only, without default values.'),
        });
      } else if (
        !PYTHON_NAME.test(paramName) ||
        paramName.length > INPUT_NAME_MAX_LENGTH ||
        isReservedName(paramName)
      ) {
        problems.push({
          from: param.from,
          to: param.to,
          message: sentenceText('“{name}” cannot be an input name. Choose another name.', {
            name: paramName,
          }),
        });
      } else if (inputNames.includes(paramName)) {
        problems.push({
          from: param.from,
          to: param.to,
          message: sentenceText('Two inputs are called “{name}”.', { name: paramName }),
        });
      } else {
        inputNames.push(paramName);
      }
    }
    if (inputNames.length > MAX_FUNCTION_INPUTS) {
      problems.push({
        from: params.from,
        to: params.to,
        message: sentenceText('A function has at most {max} inputs.', { max: MAX_FUNCTION_INPUTS }),
      });
    }
    // The block Python calls so keeps the child's own name; a new one is called what was typed.
    const old = oldOwn.get(name);
    const ref: FunctionRef = {
      id: old?.id ?? newId(),
      name,
      own: old?.own ?? name,
      inputs: inputNames.map(
        (input) =>
          old?.inputs.find((each) => each.name === input) ?? {
            id: newId(),
            name: input,
            own: input,
          },
      ),
    };
    ownFunctions.set(name, ref);
    refs.set(node, ref);
  }

  // --- Read ----------------------------------------------------------------------------------
  const reserved = new Set<string>([
    ...tabModuleNames,
    ...takenElsewhere.keys(),
    ...ownFunctions.keys(),
  ]);
  const context: ReaderContext = {
    source,
    devices,
    variables,
    lists,
    shared,
    names,
    ownFunctions,
    otherFunctions,
    mainFunctions: isMain ? new Set() : mainFunctions,
    isReserved: (name) => reserved.has(name) || isReservedName(name),
    assigned: assignedNames(source, [...definitions, ...program]),
    added: addedNames(source, [...definitions, ...program, ...whenDefs]),
    signatures: signatures(tab.workspace),
    comments: editableComments(tree, source, [
      spans.get(FUNCTIONS),
      isMain ? (mainBody ?? spans.get(MAIN)) : undefined,
      ...whenDefs.map((def) => ({ from: def.from, to: def.to })),
    ]),
    ...(offered ? { offered } : {}),
  };
  const reader = new Reader(context);
  const readable = definitions.filter((node) => refs.has(node));
  const defines = readable.map((node) => reader.define(node, refs.get(node)!));
  // The functions' comments: those above a def go to its block.
  reader.placeComments(readable, defines, spans.get(FUNCTIONS) ?? null);
  const functionOrphans = reader.orphans;
  const mainBlocks = isMain ? reader.body(program, mainBody ?? spans.get(MAIN) ?? null) : [];
  const programComments = isMain ? [...functionOrphans, ...reader.orphans] : [];
  reader.orphans = [];
  const whens = whenDefs
    .map((def) => reader.whenBlock(def))
    .filter((block): block is BlockState => block !== null);
  problems.push(...reader.problems);
  if (offered) {
    // Blocks of your own and "when" blocks are read apart from the statements' check.
    for (const [index, node] of readable.entries()) {
      if (offered.has(defines[index]!.type)) continue;
      const name = node.getChild('VariableName') ?? node;
      problems.push({ from: name.from, to: name.to, message: sentenceText(NOT_OFFERED) });
    }
    for (const def of whenDefs) {
      if (offered.has(WHEN_BLOCK)) continue;
      const name = def.getChild('VariableName') ?? def;
      problems.push({ from: name.from, to: name.to, message: sentenceText(NOT_OFFERED) });
    }
  }
  if (problems.length > 0) return failed(problems.sort((a, b) => a.from - b.from));

  // --- The tab's new state -------------------------------------------------------------------
  const old = Blockly.serialization.workspaces.save(tab.workspace) as {
    blocks?: { languageVersion: number; blocks: BlockState[] };
    variables?: VariableState[];
  };
  // The "when" blocks that ran (made Python) are replaced by what was read; others stay.
  const oldWhens = isMain
    ? tab.workspace.getBlocksByType(WHEN_BLOCK, true).filter((block) => block.isEnabled())
    : [];
  const roots = [
    ...(isMain ? tab.workspace.getBlocksByType('mp_program', true).slice(0, 1) : []),
    ...oldWhens,
    ...tab.workspace.getBlocksByType(FUNCTION_BLOCKS.define, false),
  ];
  const silent: BlockState[] = [];
  let droppedDisabled = 0;
  for (const root of roots) {
    for (const block of root.getDescendants(true)) {
      if (block !== root && !block.isEnabled()) droppedDisabled += 1;
      if (SILENT_BLOCKS.has(block.type)) {
        const state = Blockly.serialization.blocks.save(block, {
          addCoordinates: false,
          addNextBlocks: false,
        });
        if (state) silent.push(state);
      }
    }
  }
  const oldDefines = new Map(
    (old.blocks?.blocks ?? [])
      .filter((state) => state.type === FUNCTION_BLOCKS.define)
      .map((state) => [state.id, state]),
  );
  const programId = roots[0]?.type === 'mp_program' ? roots[0].id : null;
  const replacedWhens = new Set(oldWhens.map((block) => block.id));
  const kept = (old.blocks?.blocks ?? []).filter(
    (state) => state.type !== FUNCTION_BLOCKS.define && !replacedWhens.has(state.id ?? ''),
  );
  const tops: BlockState[] = [];
  let silentPlaced = !silent.length;
  for (const state of kept) {
    if (isMain && state.id === programId) {
      const next = chain([...silent, ...mainBlocks]);
      const { next: _old, icons: _icons, ...rest } = state;
      void _old;
      void _icons;
      // Comments under Main that no block took stay on "when the program starts".
      const program: BlockState = next ? { ...rest, next: { block: next } } : rest;
      addComment(program, programComments);
      tops.push(program);
      silentPlaced = true;
    } else {
      tops.push(state);
    }
  }
  if (isMain && programId === null) {
    const next = chain([...silent, ...mainBlocks]);
    tops.unshift({ type: 'mp_program', x: 24, y: 24, ...(next ? { next: { block: next } } : {}) });
    silentPlaced = true;
  }
  const unplaced: string[] = [];
  // Each "when" block where the one before it in that place was; a new one has no place yet.
  for (const [index, when] of whens.entries()) {
    const before = oldWhens[index];
    if (before) {
      const at = before.getRelativeToSurfaceXY();
      tops.push({ ...when, id: before.id, x: at.x, y: at.y });
    } else {
      const id = newId();
      tops.push({ ...when, id, x: 24, y: 24 });
      unplaced.push(id);
    }
  }
  for (const define of defines) {
    const before = oldDefines.get(define.id);
    let state = define;
    if (!silentPlaced) {
      // Outside main, settings blocks go first in the first function, where they still count.
      const body = (state.inputs as Record<string, { block?: BlockState }> | undefined)?.DO?.block;
      const first = chain([...silent, ...(body ? flatten(body) : [])]);
      state = {
        ...state,
        inputs: { ...(state.inputs ?? {}), ...(first ? { DO: { block: first } } : {}) },
      };
      silentPlaced = true;
    }
    if (before && typeof before.x === 'number' && typeof before.y === 'number') {
      tops.push({ ...state, x: before.x, y: before.y });
    } else {
      tops.push({ ...state, x: 24, y: 24 });
      unplaced.push(state.id!);
    }
  }
  if (!silentPlaced) {
    const stack = chain(silent);
    if (stack) tops.push({ ...stack, x: 24, y: 24 });
  }
  const variablesState: VariableState[] = [
    ...(old.variables ?? []),
    ...[...reader.newVariables].map(([name, id]) => ({ name, id, type: '' })),
    ...[...reader.newLists].map(([name, id]) => ({ name, id, type: LIST_VARIABLE_TYPE })),
  ];
  const state = {
    ...old,
    blocks: { languageVersion: old.blocks?.languageVersion ?? 0, blocks: tops },
    ...(variablesState.length > 0 ? { variables: variablesState } : {}),
  };

  // Every block a Learn level's program will hold must be one it offers. The checks above mark
  // the place; this one stands behind them, for a block they did not look at.
  if (offered) {
    const types = new Set<string>();
    for (const top of tops) blockTypes(top, types);
    const missing = [...types].filter((type) => !offered.has(type));
    if (missing.length > 0) {
      const at = mainBody ?? spans.get(MAIN) ?? { from: 0, to: Math.min(1, text.length) };
      return failed([
        {
          from: at.from,
          to: Math.min(at.to, at.from + 1),
          message: `${sentenceText(NOT_OFFERED)} (${missing.join(', ')})`,
        },
      ]);
    }
  }

  // Make sure Blockly can load it before anything is replaced.
  const check = new Blockly.Workspace();
  try {
    Blockly.Events.disable();
    Blockly.serialization.workspaces.load(state, check);
  } catch (error) {
    return failed([
      {
        from: 0,
        to: Math.min(1, text.length),
        message: sentenceText('MatPilot could not make blocks from this: {error}', {
          error: error instanceof Error ? error.message : String(error),
        }),
      },
    ]);
  } finally {
    Blockly.Events.enable();
    check.dispose();
  }
  return { problems: [], state, unplaced, droppedDisabled };
}

/** A chain as a list (the `next` links taken apart). */
function flatten(first: BlockState): BlockState[] {
  const out: BlockState[] = [];
  let current: BlockState | undefined = first;
  while (current) {
    const following: BlockState | undefined = current.next?.block;
    const rest: BlockState = { ...current };
    delete rest.next;
    out.push(rest);
    current = following;
  }
  return out;
}
