/**
 * Making the marked copy of a program (ADR 0028, step 18a): the generator runs once more with
 * Blockly's `STATEMENT_PREFIX` set, so every statement block's code comes after a marker line,
 * `_mp_step(n)`; ./generator.ts then numbers the markers and gives them the values to note
 * (`finishStepMarks`). Only the simulation runs the marked copy (../sim/runner.ts); the Python
 * shown, saved and sent to the hub is the plain copy, made as before.
 *
 * Blockly's generator, cited at blockly 13.5.0 (`core/generator.ts`; the Python blocks in
 * `generators/python/`):
 * - `STATEMENT_PREFIX` is "arbitrary code to inject before every statement"; `blockToCode` puts it
 *   before the code of every statement block not marked `suppressPrefixSuffix`, through
 *   `injectId(STATEMENT_PREFIX, block)`;
 * - `addLoopTrap` puts it again at the end of each round of Blockly's loops (repeat, while,
 *   for), so a loop block is a step at each new round; "if" and "break out of loop", which are
 *   marked `suppressPrefixSuffix`, add it themselves (logic.ts `controls_if`, loops.ts
 *   `controls_flow_statements`, which adds the loop's too).
 *
 * What this module changes for the one call, all put back in `finally`, even when the call
 * throws (`pythonGenerator` is one shared object):
 * - `STATEMENT_PREFIX`;
 * - `injectId`: a number from a table kept here, never the block's id, which Blockly puts between
 *   quotes without escaping it (a crafted file's id could write Python of its own); the hats
 *   ("when the program starts", "when …", "define") get none, as they place their own (`hatMark`);
 * - `statementToCode`: a body of markers only (blocks that make no code of their own, such as
 *   "set movement motors") is no body, as in the plain copy, so the caller writes `pass` alike;
 * - `addLoopTrap`: the marker after the body, with `pass` first when the body is empty.
 */
import type * as Blockly from 'blockly/core';
import { pythonGenerator } from 'blockly/python';
import type { NamesShown } from './names-shown';
import { PYTHON_NAME, type ProgramTab } from './tabs';
import { STEP_CALL, isStepMarkerLine, withoutStepMarkers } from './steps';

/**
 * Blocks that start a stack: each puts its own marker where it runs (`hatMark`): "when the program
 * starts", "when …" (./events.ts `WHEN_BLOCK`) and "define" (./functions.ts, which imports this
 * module, so the names are written out here; ./steps.test.ts uses the constants).
 */
const HAT_TYPES = new Set(['mp_program', 'mp_when', 'mp_func_define']);

/** The define block, whose inputs a marker inside it notes (./functions.ts). */
const DEFINE_TYPE = 'mp_func_define';

/** One marked block, while the copy is made. */
export interface StepMark {
  readonly tabId: string;
  readonly blockId: string;
  /** A hat: its line is its function's `def` line, when it has one. */
  readonly hat: boolean;
  /** The inputs of the block of your own it is in, which its marker passes by name. */
  readonly inputs: readonly string[];
}

interface Marking {
  readonly tabs: readonly ProgramTab[];
  readonly keys: Map<string, number>;
  readonly marks: StepMark[];
}

let marking: Marking | null = null;

/** The block of your own a block is in (or is), and its inputs' names. */
function inputsOf(block: Blockly.Block): string[] {
  for (let each: Blockly.Block | null = block; each; each = each.getSurroundParent()) {
    if (each.type !== DEFINE_TYPE) continue;
    const inputs = (each as unknown as { inputs_?: readonly { name: string }[] }).inputs_ ?? [];
    return inputs.map((input) => input.name).filter((name) => PYTHON_NAME.test(name));
  }
  return [];
}

/** The marker's number while the copy is made (renumbered by `finishStepMarks`). */
function markKey(state: Marking, block: Blockly.Block): number {
  const tabId = state.tabs.find((tab) => tab.workspace === block.workspace)?.id ?? '';
  const key = `${tabId}\u0000${block.id}`;
  let n = state.keys.get(key);
  if (n === undefined) {
    n = state.marks.length;
    state.keys.set(key, n);
    state.marks.push({
      tabId,
      blockId: block.id,
      hat: HAT_TYPES.has(block.type),
      inputs: inputsOf(block),
    });
  }
  return n;
}

const markerFor = (n: number) => `${STEP_CALL}(${n})\n`;

/** A hat's marker, where its generator puts it; nothing while the plain copy is made. */
export function hatMark(block: Blockly.Block): string {
  return marking ? markerFor(markKey(marking, block)) : '';
}

/** Whether generated code is empty but for its markers. */
export const emptyBut = (code: string): boolean => withoutStepMarkers(code).trim() === '';

type Generator = typeof pythonGenerator;
/** What the marked copy changes on the shared generator, for one call. */
const SWAPPED = ['STATEMENT_PREFIX', 'injectId', 'statementToCode', 'addLoopTrap'] as const;

/**
 * Runs `make` (a whole generation) with the markers on, and gives what it made and the marks, by
 * the number each marker carries. Everything changed on the shared generator is put back.
 */
export function withStepMarks<T>(
  tabs: readonly ProgramTab[],
  make: () => T,
): { readonly made: T; readonly marks: readonly StepMark[] } {
  const g: Generator = pythonGenerator;
  const saved = SWAPPED.map((name) => Object.getOwnPropertyDescriptor(g, name));
  const statementToCode = g.statementToCode;
  const state: Marking = { tabs, keys: new Map(), marks: [] };
  marking = state;
  try {
    g.STATEMENT_PREFIX = `${STEP_CALL}(%1)\n`;
    g.injectId = (message: string, block: Blockly.Block): string =>
      HAT_TYPES.has(block.type) ? '' : message.replace(/%1/g, String(markKey(state, block)));
    g.statementToCode = function (this: Generator, block: Blockly.Block, name: string): string {
      const code = statementToCode.call(this, block, name);
      return emptyBut(code) ? '' : code;
    };
    g.addLoopTrap = function (this: Generator, branch: string, block: Blockly.Block): string {
      const marker = this.prefixLines(markerFor(markKey(state, block)), this.INDENT);
      return `${branch || this.PASS}${marker}`;
    };
    return { made: make(), marks: state.marks };
  } finally {
    marking = null;
    SWAPPED.forEach((name, i) => {
      const descriptor = saved[i];
      if (descriptor) Object.defineProperty(g, name, descriptor);
      else Reflect.deleteProperty(g, name);
    });
  }
}

/** A marked file as made, with what its markers may note. */
export interface MarkedFile {
  readonly name: string;
  readonly code: string;
  /**
   * The program's own variables this file's code sees, as it writes them: its tab's (`count`)
   * and the shared ones (`score`, or `setup.score` in a program of several files, ./shared.ts).
   */
  readonly variables: readonly string[];
  /** The child's own names for them (./names-shown.ts). */
  readonly names: NamesShown;
}

/** A marker's block once numbered: see `StepBlock` in ./generator.ts. */
export interface NumberedMark {
  readonly n: number;
  readonly tabId: string;
  readonly blockId: string;
  readonly file: string;
  readonly line: number;
  readonly names: NamesShown;
}

/** A file's names inside a block of your own: an input hides a variable Python calls the same. */
function withoutInputs(names: NamesShown, inputs: readonly string[]): NamesShown {
  if (!inputs.some((input) => names.has(input))) return names;
  return new Map([...names].filter(([python]) => !inputs.includes(python)));
}

const indentOf = (line: string) => line.length - line.trimStart().length;
const DEF_LINE = /^\s*(?:async\s+)?def\s/;

/**
 * Numbers the markers in the order they come in the files (main.py first), so `n` counts from 0
 * with no gaps, and gives each marker its arguments: the module's variables (`globals()` and
 * their names) and, inside a block of your own, its inputs (`x=x`). Gives each block its line in
 * the plain file: the line of the code after its marker, or, for a hat, its function's `def`
 * line ("when the program starts" in a program without run_task has none: its first block's).
 * A block that makes no code of its own ("set movement motors") has the line of the code after it
 * (blank lines skipped), or, last in its file, the line before.
 */
export function finishStepMarks(
  files: readonly MarkedFile[],
  marks: readonly StepMark[],
): { readonly files: readonly { name: string; code: string }[]; readonly blocks: NumberedMark[] } {
  const numbers = new Map<number, number>();
  const blocks: NumberedMark[] = [];
  const out = files.map((file) => {
    const lines = file.code.split('\n');
    const code = codeLines(lines);
    const result = lines.map((line, index) => {
      if (!isStepMarkerLine(line)) return line;
      const key = Number(/\((\d+)\)/.exec(line)?.[1]);
      const mark = marks[key];
      if (!mark) return line;
      let n = numbers.get(key);
      if (n === undefined) {
        n = blocks.length;
        numbers.set(key, n);
        blocks.push({
          n,
          tabId: mark.tabId,
          blockId: mark.blockId,
          file: file.name,
          line: (mark.hat ? hatLine(lines, index) : null) ?? code[index]!,
          names: withoutInputs(file.names, mark.inputs),
        });
      }
      // Inside a block of your own, an input hides a variable of the same name.
      const names = file.variables
        .filter((name) => !mark.inputs.includes(name))
        .map((name) => `, '${name}'`)
        .join('');
      const inputs = mark.inputs.map((name) => `, ${name}=${name}`).join('');
      const scope = names || inputs ? `, ${names ? 'globals()' : 'None'}${names}${inputs}` : '';
      return `${line.slice(0, indentOf(line))}${STEP_CALL}(${n}${scope})`;
    });
    return { name: file.name, code: result.join('\n') };
  });
  return { files: out, blocks };
}

/**
 * For each line of a marked file, the plain line of the first line of code from there on (not a
 * marker, not blank), or of the last one before when there is none after.
 */
function codeLines(lines: readonly string[]): number[] {
  const plainAt: number[] = [];
  let plain = 0;
  for (const line of lines) {
    if (!isStepMarkerLine(line)) plain += 1;
    plainAt.push(plain);
  }
  const out: number[] = new Array<number>(lines.length);
  let next: number | null = null;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i]!;
    if (!isStepMarkerLine(line) && line.trim() !== '') next = plainAt[i]!;
    out[i] = next ?? 0;
  }
  let last = 1;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (!isStepMarkerLine(line) && line.trim() !== '') last = plainAt[i]!;
    if (out[i] === 0) out[i] = last;
  }
  return out;
}

/**
 * The plain line of the `def` a hat's marker is in: up from the marker, past its body's lines,
 * to the first `def` less indented than it, stopping at any other line of the module's own level.
 */
function hatLine(lines: readonly string[], index: number): number | null {
  const indent = indentOf(lines[index]!);
  for (let i = index - 1; i >= 0; i -= 1) {
    const line = lines[i]!;
    if (line.trim() === '' || indentOf(line) >= indent) continue;
    if (DEF_LINE.test(line)) {
      // Its plain line: the lines above it that are not markers, and itself.
      return lines.slice(0, i + 1).filter((each) => !isStepMarkerLine(each)).length;
    }
    if (indentOf(line) === 0) return null;
  }
  return null;
}
