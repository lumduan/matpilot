/**
 * Every block, with what a file could say in each of its fields and its saved state (security
 * reviews, 2026-12-04 and 2026-12-22): a text from a file must never become Python of its own, only
 * a string, a comment, or a name cleaned first. The blocks, their fields and the parts of their
 * saved state are found here by asking Blockly and the blocks themselves, so a new block is covered
 * with nothing to add.
 *
 * The values hold a mark that is no Python and that no cleaned name can hold. So the mark outside a
 * string or a comment, in any file made from the blocks (the plain ones, the simulation's marked
 * copy and the hub's debug copy), is a text that got out; so is a string left open.
 */
import * as Blockly from 'blockly/core';
import { pythonGenerator } from 'blockly/python';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { hubDebugCopy } from '../debug/copy';
import { newRobot } from '../robots/profile';
import { blockLinesOf, generateTabs, type GeneratedProgram } from './generator';
import { loadWorkspace, registerBlocks } from './register';
import { MAIN_TAB_ID, cleanTabNames, linkTab, type ProgramTab } from './tabs';
import { HELPER_BLOCKS, PICTURE_FIELDS, RefusedProgram, upgradeWorkspace } from './upgrade';

const MARK = 'q7!q7';
/** The mark after each character that could end a string, a comment, a line or a list. */
const TEXTS = ['', "'", '"', "\\'", '\\"', '\n', '\r', '\\\r', ')', ']', '#', ';', '\u0000\n'].map(
  (before) => `x${before}${MARK}${before} `,
);
const VALUES: readonly unknown[] = [...TEXTS, 12345, 2, -1, true, null, [MARK], { name: MARK }];

/** What a program says when its Python cannot be made (./generator.ts, failedProgram). */
const NOT_MADE = /cannot make Python/;

/** How many programs' lines were known to be their blocks', or not. */
const LINES = { known: 0, unknown: 0 };

type Workspace = { readonly blocks: object; readonly variables?: object[] };
interface SavedTab {
  readonly name: string;
  readonly workspace: Workspace;
}
const saved = (blocks: object[], variables?: object[]): Workspace => ({
  blocks: { languageVersion: 0, blocks },
  ...(variables ? { variables } : {}),
});
const main = (next: object | null, ...more: object[]): SavedTab => ({
  name: 'main',
  workspace: saved([{ type: 'mp_program', ...(next ? { next: { block: next } } : {}) }, ...more]),
});

/** The code less its strings and comments, by the rules of MicroPython's lexer (./generator.ts). */
function codeOnly(code: string): { readonly code: string; readonly open: boolean } {
  let out = '';
  let open = false;
  const token = /#[^\n\r]*|(['"])(?:\\(?:\r\n|[^])|(?!\1)[^\\\n\r])*(\1?)|[^'"#]+/g;
  for (const [text, quote, end] of code.matchAll(token)) {
    if (quote) open ||= end === '';
    else if (!text.startsWith('#')) out += text;
  }
  return { code: out, open };
}

/** What is wrong with the files made from a program, or null. */
function wrongWith(program: GeneratedProgram): string | null {
  const debug = hubDebugCopy(program);
  for (const [kind, files] of [
    ['plain', program.files],
    ['marked', program.stepped?.files ?? []],
    ['debug', debug?.files ?? []],
  ] as const) {
    for (const file of files) {
      const { code, open } = codeOnly(file.code);
      if (code.includes(MARK)) return `a text is code in ${file.name} (${kind})`;
      if (open) return `a string is left open in ${file.name} (${kind})`;
    }
  }
  return null;
}

/**
 * Opens a saved program as the pages do, and makes its Python. 'refused': it does not open. No
 * page can go on with a program that was refused or has a problem.
 */
function make(tabs: readonly SavedTab[], tasks = false): GeneratedProgram | 'refused' {
  const program: ProgramTab[] = cleanTabNames(tabs).map((tab, index) => ({
    id: index === 0 ? MAIN_TAB_ID : `saved-${index}`,
    name: tab.name,
    workspace: new Blockly.Workspace(),
  }));
  try {
    for (const tab of program) linkTab(tab.workspace, () => program);
    try {
      tabs.forEach((tab, index) => loadWorkspace(program[index]!.workspace, tab.workspace));
    } catch {
      return 'refused';
    }
    // What the page keeps after each change is made from the blocks too: it must not fail either.
    for (const tab of program) Blockly.serialization.workspaces.save(tab.workspace);
    const options = { robot: newRobot(), runTask: tasks };
    const made = generateTabs(program, { ...options, steps: true });
    // Whose lines are whose (ADR 0045): the copy it is read from is the same Python, whatever a
    // file says, or nothing is marked.
    if (!NOT_MADE.test(made.problems.map((problem) => problem.message).join(' '))) {
      LINES[blockLinesOf(program, options, made) ? 'known' : 'unknown'] += 1;
    }
    return made;
  } finally {
    for (const tab of program) {
      try {
        tab.workspace.dispose();
      } catch {
        // Blockly could not take the workspace apart: it was never shown.
      }
    }
  }
}

interface Kind {
  readonly type: string;
  readonly fields: readonly string[];
  /** The parts of its saved state it reads. */
  readonly parts: readonly string[];
  /** Its saved state with `value` in each of `parts`. */
  readonly state: (parts: readonly string[], value: unknown) => unknown;
  /** `value`, and it in the things a part of the state may be a list of, or be. */
  readonly inside: (value: unknown) => unknown[];
  readonly place: (block: object) => SavedTab[][];
}

const each = (names: Iterable<string>, value: unknown) =>
  Object.fromEntries([...names].map((name) => [name, value]));

/** The parts a block reads from its saved state, found by handing it one that notes them. */
function stateOf(block: Blockly.Block): Pick<Kind, 'parts' | 'state' | 'inside'> {
  const parts = new Set<string>();
  const inner = new Set<string>();
  const noting = (names: Set<string>, answer: unknown): object =>
    new Proxy(
      {},
      {
        get: (_, name) => {
          if (typeof name !== 'string') return undefined;
          names.add(name);
          return answer;
        },
      },
    );
  const load = (state: () => unknown, into: 'loadExtraState' | 'domToMutation') => {
    try {
      block[into]!(state() as never);
    } catch {
      // It could not take that; what it read is noted.
    }
  };
  for (const name of Object.keys((block.saveExtraState?.() ?? {}) as object)) parts.add(name);
  if (block.loadExtraState || !block.domToMutation) {
    const thing = noting(inner, 'x');
    for (const answer of block.loadExtraState ? [undefined, [thing], thing, 1] : []) {
      load(() => noting(parts, answer), 'loadExtraState');
    }
    return {
      parts: [...parts],
      state: each,
      inside: (value) => [value, [each(inner, value)], each(inner, value)],
    };
  }
  // A few of Blockly's own blocks read it from a text of XML instead, all from its attributes.
  for (const answer of [null, 'x']) {
    const element = Blockly.utils.xml.createElement('mutation');
    element.getAttribute = (name) => {
      parts.add(name);
      return answer;
    };
    load(() => element, 'domToMutation');
  }
  return {
    parts: [...parts],
    state: (names, value) => {
      const mutation = Blockly.utils.xml.createElement('mutation');
      for (const name of names) mutation.setAttribute(name, String(value));
      return Blockly.Xml.domToText(mutation);
    },
    inside: (value) => [value],
  };
}

/** Where the blocks of a kind go so that they run. */
function placing(block: Blockly.Block): Kind['place'] {
  if (block.outputConnection) {
    return placed((inside) => ({ type: 'mp_print', inputs: { VALUE: { block: inside } } }));
  }
  const goesOn = block.previousConnection?.getCheck();
  if (goesOn?.includes('mp_setup')) {
    return (inside) => [[main(null, { type: 'mp_setup', inputs: { DEVICES: { block: inside } } })]];
  }
  if (block.previousConnection) return placed((inside) => inside);
  // A block that starts a stack of its own.
  return (inside) => [
    [main({ type: 'mp_forever' }, inside)],
    [main(null), { name: 'moves', workspace: saved([inside]) }],
  ];
}

/** In the main program, and in a block of your own in another tab. */
const placed =
  (around: (block: object) => object): Kind['place'] =>
  (block) => {
    const call = { type: 'mp_func_call', fields: { FUNC: 'def' }, extraState: { name: 'wave' } };
    const define = {
      type: 'mp_func_define',
      id: 'def',
      fields: { NAME: 'wave' },
      inputs: { DO: { block: around(block) } },
    };
    return [[main(around(block))], [main(call), { name: 'moves', workspace: saved([define]) }]];
  };

function kinds(): Kind[] {
  const workspace = new Blockly.Workspace();
  try {
    return Object.keys(Blockly.Blocks)
      .filter((type) => !HELPER_BLOCKS.has(type))
      .map((type) => {
        const block = workspace.newBlock(type);
        const fields = block.inputList
          .flatMap((input) => input.fieldRow)
          .flatMap((field) => (field.name ? [field.name] : []));
        return { type, fields, place: placing(block), ...stateOf(block) };
      });
  } finally {
    workspace.dispose();
  }
}

/** What the checks of one test found wrong, and the blocks whose Python they looked at. */
let found: string[] = [];
let looked = new Set<string>();

/**
 * Makes each program with a block of `type`, and notes what is wrong. False when one of them has no
 * Python to look at: it does not open, or says it cannot be made (no page runs it then).
 */
function check(type: string, value: unknown, programs: readonly (readonly SavedTab[])[]): boolean {
  let all = true;
  programs.forEach((tabs, index) => {
    const program = make(tabs, index === 0);
    if (program === 'refused' || program.problems.some(({ message }) => NOT_MADE.test(message))) {
      all = false;
      return;
    }
    looked.add(type);
    const wrong = program.stepped ? wrongWith(program) : 'it has no marked copy';
    if (wrong) found.push(`${type}, ${JSON.stringify(value)}: ${wrong}`);
  });
  return all;
}

beforeAll(() => {
  registerBlocks();
  Blockly.Events.disable();
});
afterAll(() => Blockly.Events.enable());
// Blockly says each thing it could not take, thousands of times over.
beforeEach(() => {
  found = [];
  looked = new Set();
  for (const name of ['log', 'warn', 'error'] as const) {
    vi.spyOn(console, name).mockImplementation(() => undefined);
  }
});

describe('a block from a file', () => {
  it('never lets a field’s value out as Python', () => {
    const all = kinds();
    expect(all.length).toBeGreaterThan(150);
    for (const { type, fields, place } of all) {
      for (const value of fields.length > 0 ? VALUES : [undefined]) {
        // Every field at once; one by one when that gives no Python, so no field hides another.
        if (check(type, value, place({ type, fields: each(fields, value) }))) continue;
        for (const name of fields) check(type, value, place({ type, fields: { [name]: value } }));
      }
    }
    expect(all.filter(({ type }) => !looked.has(type))).toEqual([]);
    expect(found).toEqual([]);
  }, 120_000);

  it('never lets its saved state out as Python', () => {
    const all = kinds().filter((kind) => kind.parts.length > 0);
    const known = all.flatMap((kind) => [...kind.parts, ...Object.keys(kind.inside('')[2] ?? {})]);
    // The search for the parts works: these are Blockly's and MatPilot's own.
    for (const name of ['itemCount', 'elseIfCount', 'divisor_input', 'inputs', 'more', 'port']) {
      expect(known).toContain(name);
    }
    for (const { type, parts, state, inside, place } of all) {
      for (const value of VALUES.flatMap(inside)) {
        if (check(type, value, place({ type, extraState: state(parts, value) }))) continue;
        for (const name of parts) {
          check(type, value, place({ type, extraState: state([name], value) }));
        }
      }
    }
    expect(all.filter(({ type }) => !looked.has(type))).toEqual([]);
    expect(found).toEqual([]);
  }, 120_000);

  it('never lets anything else of it out: its id, comment and data, variables and tabs', () => {
    for (const value of VALUES) {
      const comment = { text: value, pinned: value, height: value, width: value };
      const block = {
        type: 'mp_print',
        id: value,
        data: value,
        icons: { comment },
        inputs: { VALUE: { block: { type: 'variables_get', fields: { VAR: { id: value } } } } },
      };
      for (const type of ['', 'shared', 'Motor', value]) {
        const program = saved(
          [{ type: 'mp_program', icons: { comment }, next: { block } }],
          [{ id: value, name: value, type }],
        );
        check('a program', value, [[{ name: 'main', workspace: program }]]);
      }
      const define = { type: 'mp_func_define', id: 'def', fields: { NAME: 'wave' } };
      const call = { type: 'mp_func_call', fields: { FUNC: value }, extraState: { name: value } };
      check('a tab', value, [[main(call), { name: String(value), workspace: saved([define]) }]]);
    }
    expect(found).toEqual([]);
  }, 60_000);
});

describe('a picture on a block', () => {
  it('is never one that a file names, and what a file says of anything else is kept', () => {
    const seen = new Set<string>();
    const open = (block: object): Blockly.Field[] | null => {
      const workspace = new Blockly.Workspace();
      try {
        loadWorkspace(workspace, saved([block]));
        return workspace.getTopBlocks()[0]!.inputList.flatMap((input) => input.fieldRow);
      } catch {
        return null; // Its saved state is one it cannot take.
      } finally {
        workspace.dispose();
      }
    };
    for (const { type, parts, state, inside } of kinds()) {
      // As it is, and with what its saved state adds: more motors, inputs, cases and places have a ⊖,
      // for a number (3 places at the same time) or a text (a motor's port, an input's name).
      for (const more of [undefined, ...[1, 2, 3, 'x'].flatMap(inside)]) {
        const grown = { type, ...(more ? { extraState: state(parts, more) } : {}) };
        const shown = open(grown);
        if (!shown) continue;
        const named = shown.filter((field) => field.name);
        const names = named.map((field) => field.name!);
        // The names on the list are pictures' alone, on every block; the rest opens as it was saved.
        const others = named.filter((field) => !(field instanceof Blockly.FieldImage));
        expect(others.map(({ name }) => name).filter((name) => PICTURE_FIELDS.has(name!))).toEqual(
          [],
        );
        const program = saved([
          {
            ...grown,
            fields: each(
              others.map((field) => field.name!),
              'x',
            ),
          },
        ]);
        expect(upgradeWorkspace(program)).toEqual(program);
        for (const field of open({ ...grown, fields: each(names, MARK) }) ?? []) {
          if (!(field instanceof Blockly.FieldImage) || !field.name) continue;
          seen.add(`${type}.${field.name}`);
          expect(String(field.getValue()), `${type}, ${field.name}`).not.toContain(MARK);
        }
      }
    }
    // Every block that grows shows both: three motor blocks, a block of your own, switch, at the same time.
    const growing = [...new Set([...seen].map((each) => each.split('.')[0]!))].sort();
    expect(growing.length, growing.join(', ')).toBeGreaterThanOrEqual(6);
    expect([...seen].sort()).toEqual(
      growing.flatMap((type) => [...PICTURE_FIELDS].map((name) => `${type}.${name}`)).sort(),
    );
  }, 60_000);
});

describe('a choice on a block', () => {
  // A menu made as the page runs (a variable, a block of your own, the robot's ports) has no list here:
  // the test above has every field's name.
  it('is the one that was saved, for every fixed choice of every block', () => {
    let choices = 0;
    const workspace = new Blockly.Workspace();
    try {
      for (const { type, fields } of kinds()) {
        const sample = workspace.newBlock(type);
        for (const name of fields) {
          const field = sample.getField(name);
          if (!(field instanceof Blockly.FieldDropdown) || field.isOptionListDynamic()) continue;
          for (const option of field.getOptions(false)) {
            if (option === 'separator') continue;
            const opened = new Blockly.Workspace();
            loadWorkspace(opened, saved([{ type, id: 'it', fields: { [name]: option[1] } }]));
            expect(opened.getBlockById('it')?.getFieldValue(name), `${type}, ${name}`).toBe(
              option[1],
            );
            opened.dispose();
            choices += 1;
          }
        }
      }
    } finally {
      workspace.dispose();
    }
    expect(choices).toBeGreaterThan(200);
  }, 60_000);
});

describe('the check itself', () => {
  it('knew whose lines were whose in every program made above (ADR 0045)', () => {
    expect(LINES.unknown).toBe(0);
    expect(LINES.known).toBeGreaterThan(1000);
  });

  it('finds a text that is code, and a string left open', () => {
    const type = 'fuzz_test_block';
    Blockly.Blocks[type] = {
      init(this: Blockly.Block) {
        this.appendDummyInput().appendField(new Blockly.FieldTextInput(''), 'TEXT');
        this.setPreviousStatement(true);
      },
    };
    const program = () => make([main({ type, fields: { TEXT: TEXTS[6] } })]) as GeneratedProgram;
    try {
      pythonGenerator.forBlock[type] = (block) => `print(${block.getFieldValue('TEXT')})\n`;
      expect(wrongWith(program())).toMatch(/a text is code/);
      pythonGenerator.forBlock[type] = (block) => `print('${block.getFieldValue('TEXT')}')\n`;
      expect(wrongWith(program())).toMatch(/a text is code/);
      pythonGenerator.forBlock[type] = () => `print('x\ry')\n`;
      expect(wrongWith(program())).toMatch(/a string is left open/);
      pythonGenerator.forBlock[type] = (block) =>
        `print(${pythonGenerator.quote_(block.getFieldValue('TEXT') as string)})\n`;
      expect(wrongWith(program())).toBeNull();
      // One that cannot be made is not one with nothing wrong.
      delete pythonGenerator.forBlock[type];
      expect(program().problems[0]?.message).toMatch(NOT_MADE);
    } finally {
      delete Blockly.Blocks[type];
      delete pythonGenerator.forBlock[type];
    }
  });

  it('refuses the blocks of Blockly’s gear bubbles, wherever they are', () => {
    for (const type of HELPER_BLOCKS) {
      expect(Object.keys(Blockly.Blocks)).toContain(type);
      expect(make([main(null, { type })])).toBe('refused');
      const workspace = new Blockly.Workspace();
      const inside = main({ type: 'mp_forever', inputs: { DO: { block: { type } } } });
      expect(() => loadWorkspace(workspace, inside.workspace)).toThrow(RefusedProgram);
      workspace.dispose();
    }
  });
});
