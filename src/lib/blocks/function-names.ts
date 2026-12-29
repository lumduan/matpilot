/**
 * What Python calls a block of your own and its inputs
 * (docs/adr/0046-names-in-any-language.md).
 *
 * A child names them in any language, and that name is on the blocks and in the saved program
 * (./own-name.ts). A name that is a Python name already is used as it is, so a program from before
 * makes the Python it made. Any other gets one here, in plain letters: what is left of it (“my
 * arm” is `my_arm`, “ยก arm” is `arm`), or, when nothing is, `block1`, `block2`… for a block and
 * `x`, `y`, `z`… for an input. A name given here is never one that Python, the program, a tab, a
 * variable or another block of your own has: so it cannot mean something else, and there is
 * nothing in it for the child to put right.
 *
 * The names come from the program alone, the same every time, and are saved nowhere. In Python they
 * are plain letters, digits and `_`, which is all that the parts that look through the generated
 * code know.
 */
import * as Blockly from 'blockly/core';
import { pythonGenerator } from 'blockly/python';
import { PythonNames } from './python-names';
import { PYTHON_NAME, cleanPythonName, isReservedName, type ProgramTab } from './tabs';

export const FUNCTION_NAME_MAX_LENGTH = 30;
export const INPUT_NAME_MAX_LENGTH = 20;

/** The type of the block that defines one (./functions.ts, which imports this file). */
export const DEFINE_TYPE = 'mp_func_define';
/** What a block of your own is called when nothing of its name can be: `block1`. */
const BLOCK_BASE = 'block';
/** And its inputs. */
const INPUT_BASES = ['x', 'y', 'z'];

type Define = Blockly.Block & {
  readonly inputs_: readonly { readonly id: string; readonly name: string }[];
};

/** What Python calls one block of your own, and its inputs by their ids. */
export interface FunctionPython {
  readonly name: string;
  readonly inputs: ReadonlyMap<string, string>;
}

/** By the define block's id. */
export type FunctionNames = ReadonlyMap<string, FunctionPython>;

/** Whether a name can be Python's as it stands. */
export const isPlainName = (name: string, maxLength: number): boolean =>
  PYTHON_NAME.test(name) && name.length <= maxLength && !isReservedName(name);

/** Every name a variable of the program has in Python, whatever its kind, in every tab. */
function variableNames(tabs: readonly ProgramTab[]): string[] {
  const { RESERVED_WORDS_ } = pythonGenerator as unknown as { RESERVED_WORDS_: string };
  return tabs.flatMap((tab) => {
    // As the generator does it (its `init`), without disturbing the generator's own.
    const names = new PythonNames(RESERVED_WORDS_);
    names.setVariableMap(tab.workspace.getVariableMap());
    names.populateVariables(tab.workspace);
    return tab.workspace
      .getVariableMap()
      .getAllVariables()
      .map((variable) => names.getName(variable.getId(), Blockly.Names.NameType.VARIABLE));
  });
}

/** `base`, or with the first number that makes it free; without a base, the first of `others`. */
function freeName(
  wanted: string,
  others: (n: number) => string,
  maxLength: number,
  isTaken: (name: string) => boolean,
): string {
  for (let n = 1; ; n += 1) {
    const end = n === 1 ? '' : String(n);
    const name = wanted === '' ? others(n) : `${wanted.slice(0, maxLength - end.length)}${end}`;
    if (!isTaken(name) && !isReservedName(name)) return name;
  }
}

/** The names of the blocks of your own of a program, main first. */
export function functionNames(tabs: readonly ProgramTab[]): FunctionNames {
  const defines = tabs.flatMap(
    (tab) => tab.workspace.getBlocksByType(DEFINE_TYPE, true) as Define[],
  );
  const own = (define: Define) => define.getFieldValue('NAME') as string;
  // Names that are Python's as they stand first: they never change for another's sake.
  const taken = new Set(
    defines.map(own).filter((name) => isPlainName(name, FUNCTION_NAME_MAX_LENGTH)),
  );
  let others: Set<string> | null = null;
  /** The program's other names, only looked for when a name has to be found. */
  const isTaken = (name: string) => {
    others ??= new Set([...tabs.map((tab) => tab.name), ...variableNames(tabs)]);
    return taken.has(name) || others.has(name);
  };
  const names = new Map<string, string>();
  for (const define of defines) {
    let name = own(define);
    if (!isPlainName(name, FUNCTION_NAME_MAX_LENGTH)) {
      name = freeName(
        cleanPythonName(name, FUNCTION_NAME_MAX_LENGTH),
        (n) => `${BLOCK_BASE}${n}`,
        FUNCTION_NAME_MAX_LENGTH,
        isTaken,
      );
      taken.add(name);
    }
    names.set(define.id, name);
  }
  // The inputs after every block of your own: one is seen inside another, and must not hide it.
  const made = new Map<string, FunctionPython>();
  for (const define of defines) {
    const inputs = new Map<string, string>();
    const mine = new Set(
      define.inputs_
        .map((input) => input.name)
        .filter((name) => isPlainName(name, INPUT_NAME_MAX_LENGTH)),
    );
    for (const input of define.inputs_) {
      let name = input.name;
      if (!isPlainName(name, INPUT_NAME_MAX_LENGTH)) {
        name = freeName(
          cleanPythonName(name, INPUT_NAME_MAX_LENGTH),
          (n) => `${INPUT_BASES[(n - 1) % 3]!}${n > 3 ? Math.floor((n - 1) / 3) + 1 : ''}`,
          INPUT_NAME_MAX_LENGTH,
          (each) => mine.has(each) || isTaken(each),
        );
        mine.add(name);
      }
      inputs.set(input.id, name);
    }
    made.set(define.id, { name: names.get(define.id)!, inputs });
  }
  return lent ? new Map([...made, ...[...lent].filter(([id]) => made.has(id))]) : made;
}

let lent: FunctionNames | null = null;

/**
 * Runs `make` with names worked out for another program: a help card makes the Python of one
 * block in a program of its own, and must call it as the child's program does.
 */
export function withFunctionNames<T>(names: FunctionNames, make: () => T): T {
  const before = lent;
  lent = names;
  try {
    return make();
  } finally {
    lent = before;
  }
}

let current: FunctionNames | null = null;

/** The names while a program's Python is made (./generator.ts); `null` when it is done. */
export function setFunctionNames(names: FunctionNames | null): void {
  current = names;
}

/** What Python calls a block of your own, while the Python is made. */
export const pythonOfFunction = (id: string): FunctionPython | undefined => current?.get(id);

/** The inputs of the define block a block is in (or is): Python's name and the child's own. */
export function inputsAround(
  block: Blockly.Block,
): readonly { readonly python: string; readonly own: string }[] {
  for (let each: Blockly.Block | null = block; each; each = each.getSurroundParent()) {
    if (each.type !== DEFINE_TYPE) continue;
    const python = pythonOfFunction(each.id);
    return (each as Define).inputs_.flatMap((input) => {
      const name = python?.inputs.get(input.id);
      return name === undefined ? [] : [{ python: name, own: input.name }];
    });
  }
  return [];
}
