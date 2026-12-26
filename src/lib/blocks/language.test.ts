import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NO_HINTS } from './fields/hints';
import { generateTabs } from './generator';
import { blockJsonTexts, blockLocale, blockText, blockTexts } from './language';
import {
  ALL_JSON_BLOCK_DEFINITIONS,
  ENGLISH_BLOCKS,
  applyBlockLanguage,
  loadBlockLanguage,
  loadWorkspace,
  registerBlocks,
  remakeBlocks,
  type BlockLanguage,
} from './register';
import { blockWords } from './search';
import {
  conditionsFlyout,
  controllerFlyout,
  motorsFlyout,
  movementFlyout,
  sensorsFlyout,
} from './simple-toolbox';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import {
  TOOLBOX,
  inputFlyout,
  outputFlyout,
  setupFlyout,
  staticToolboxBlocks,
  type FlyoutItem,
  type ToolboxState,
} from './toolbox';
import TH from './texts/th.json';

const THAI = /[฀-๿]/;

const STATE: ToolboxState = {
  devices: [
    { type: 'Motor', variableId: 'd-motor', name: 'motor', port: 'C' },
    { type: 'ColorSensor', variableId: 'd-colour', name: 'colour sensor', port: 'D' },
    { type: 'UltrasonicSensor', variableId: 'd-distance', name: 'distance sensor', port: 'E' },
    { type: 'ForceSensor', variableId: 'd-touch', name: 'touch sensor', port: 'F' },
  ],
  variableNames: {
    Motor: ['motor'],
    ColorSensor: ['colour sensor'],
    UltrasonicSensor: ['distance sensor'],
    ForceSensor: ['touch sensor'],
  },
  hasSetupBlock: true,
};

const VARIABLES = STATE.devices.map((device) => ({
  name: device.name,
  id: device.variableId,
  type: device.type,
}));

/** Every block the toolbox offers, in its own state (fields, inputs, more motors). */
function toolboxBlocks(): FlyoutItem[] {
  const noHub = { hints: NO_HINTS, movement: null };
  return [
    movementFlyout(noHub),
    motorsFlyout(noHub),
    conditionsFlyout(noHub),
    sensorsFlyout(noHub),
    controllerFlyout(noHub),
    setupFlyout({ ...STATE, devices: [], hasSetupBlock: false }),
    outputFlyout(STATE),
    inputFlyout(STATE),
    staticToolboxBlocks(),
  ]
    .flat()
    .filter((item) => item.kind === 'block');
}

/** A tab with these blocks (and the devices), ready to make Python. */
const COUNT = { name: 'count', id: 'v-count', type: '' };

function programWith(
  blocks: readonly object[],
  variables: readonly object[] = [...VARIABLES, COUNT],
): ProgramTab[] {
  const workspace = new Blockly.Workspace();
  const tabs: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => tabs, null);
  loadWorkspace(workspace, {
    blocks: { languageVersion: 0, blocks },
    variables,
  });
  return tabs;
}

/** Each toolbox block on its own, placed down the page, beside the program. */
function everyBlock(): object[] {
  return toolboxBlocks().map((item, index) => {
    const { kind: _kind, ...state } = item;
    void _kind;
    return { ...state, x: 600, y: 200 + index * 80 };
  });
}

/** The program used by the language tests: the start block with a little in it, and every block. */
function sampleProgram(): object[] {
  return [
    {
      type: 'mp_program',
      x: 0,
      y: 0,
      next: {
        block: {
          type: 'mp_move',
          fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
          inputs: { AMOUNT: { shadow: { type: 'math_number', fields: { NUM: 300 } } } },
          next: {
            block: {
              type: 'controls_if',
              extraState: { hasElse: true },
              inputs: {
                IF0: {
                  block: { type: 'mp_sensor_color_is', fields: { PORT: 'D', COLOR: 'BLUE' } },
                },
                DO0: {
                  block: {
                    type: 'mp_move_turn',
                    inputs: {
                      ANGLE: { shadow: { type: 'mp_turn_angle', fields: { ANGLE: -90 } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    ...everyBlock(),
  ];
}

const disposeAll = (tabs: readonly ProgramTab[]) => tabs.forEach((tab) => tab.workspace.dispose());

/** What a block shows that a language translates: its labels, menus' labels and pictures' words. */
function shownTexts(block: Blockly.Block): string[] {
  const out: string[] = [];
  for (const input of block.inputList) {
    for (const field of input.fieldRow) {
      // Values a child types or chooses by name stay as they are.
      if (
        field instanceof Blockly.FieldVariable ||
        field instanceof Blockly.FieldTextInput ||
        field instanceof Blockly.FieldNumber
      ) {
        continue;
      }
      if (field instanceof Blockly.FieldDropdown) {
        if (block.type === 'mp_func_call') continue;
        for (const [label] of field.getOptions(false)) {
          if (typeof label === 'string') out.push(label);
          else if (label && typeof label === 'object' && 'alt' in label) {
            out.push(String((label as { alt: string }).alt));
          }
        }
      } else if (field instanceof Blockly.FieldImage) {
        out.push(field.getText());
      } else {
        out.push(field.getText());
      }
    }
  }
  return out.filter((text) => text.trim() !== '');
}

/** English that may stay in a Thai block: letters, units, names of things, controller buttons. */
const ALLOWED = new Set([
  'mm',
  'ms',
  'Hz',
  'N',
  'x',
  'y',
  'LT',
  'RT',
  'LB',
  'RB',
  'LS',
  'RS',
  'D-pad',
  'View',
  'Menu',
  'Xbox',
  'Bluetooth',
  'SPIKE',
  'Prime',
  'Run',
  'None',
  'Python',
]);

/** The English words left in a text, but for those allowed and single letters (ports, buttons). */
const englishIn = (text: string) =>
  (text.match(/[A-Za-z][A-Za-z-]+/g) ?? []).filter((word) => !ALLOWED.has(word));

let thai: BlockLanguage;

beforeAll(async () => {
  registerBlocks();
  thai = await loadBlockLanguage('th');
});

afterAll(() => applyBlockLanguage(ENGLISH_BLOCKS));

describe('the blocks’ words in Thai (ADR 0029, step 3)', () => {
  it('has the Thai of every English text of the JSON blocks and the toolbox', () => {
    const english = new Set<string>();
    for (const json of ALL_JSON_BLOCK_DEFINITIONS) {
      for (const text of blockJsonTexts(json)) english.add(text);
    }
    const walk = (node: unknown) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== 'object') return;
      const each = node as Record<string, unknown>;
      if (each.kind === 'block') return;
      if (typeof each.name === 'string') english.add(each.name);
      if (typeof each.text === 'string') english.add(each.text);
      walk(each.contents);
    };
    walk(TOOLBOX.contents);
    const words: Record<string, string> = TH.words;
    const missing = [...english].filter((text) => englishIn(text).length > 0 && !words[text]);
    expect(missing).toEqual([]);
  });

  it('keeps every slot of the English in the Thai: %1 in messages, {name} in texts', () => {
    const slots = (text: string) =>
      [...text.matchAll(/%\d+|%%|\{[a-zA-Z]+\}/g)].map((match) => match[0]).sort();
    for (const [english, translated] of Object.entries(TH.words)) {
      expect(slots(translated), english).toEqual(slots(english));
      expect(translated, english).not.toBe('');
    }
  });

  it('writes a number word without spaces round it, as Thai does (docs/translation/thai.md)', () => {
    // The maintainer, 2026-12-21: "ใน สอง ช่อง" read oddly. A digit has spaces (ใน 3 ช่อง); a
    // word has none (ในสองช่อง).
    const spaced = /(^| )(หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ)( |$)/;
    const words: Record<string, string> = TH.words;
    expect(Object.values(words).filter((thai) => spaced.test(thai))).toEqual([]);
  });

  it('translates only texts the code uses, and every text blockText is asked for', () => {
    // Every key must be a text of a block definition or be written in the blocks' code; every
    // literal the code passes to blockText must have its Thai.
    const root = join(__dirname);
    const sources = [
      ...readdirSync(root).map((name) => join(root, name)),
      ...readdirSync(join(root, 'fields')).map((name) => join(root, 'fields', name)),
      ...readdirSync(join(root, 'from-python')).map((name) => join(root, 'from-python', name)),
      join(root, '../controller/layout.ts'),
      join(root, '../controller/xbox.ts'),
      join(root, '../learn/own-blocks.ts'),
      ...readdirSync(join(root, '../learn/units')).map((name) =>
        join(root, '../learn/units', name),
      ),
    ]
      .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
      .map((path) => readFileSync(path, 'utf8'))
      .join('\n');
    const definitions = new Set(ALL_JSON_BLOCK_DEFINITIONS.flatMap((json) => blockJsonTexts(json)));
    // A text the code builds from a template (`The touch sensor on port ${port}.`) is used when
    // the template, with any value in its places, gives it.
    const templates = [...sources.matchAll(/`((?:[^`\\]|\\.)*\$\{(?:[^`\\]|\\.)*)`/g)].map(
      (match) =>
        new RegExp(
          `^${match[1]!
            .split(/\$\{[^}]*\}/)
            .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
            .join('.+')}$`,
          'u',
        ),
    );
    const unused = Object.keys(TH.words).filter((english) => {
      if (definitions.has(english)) return false;
      // A text with {slots} is written with them; a plain one appears as it is.
      if (sources.includes(english)) return false;
      return !templates.some((template) => template.test(english));
    });
    expect(unused).toEqual([]);
    const asked = [...sources.matchAll(/blockText\(\s*'((?:[^'\\\n]|\\.)*)'/g)].map(
      (match) => match[1]!,
    );
    const words: Record<string, string> = TH.words;
    expect(asked.filter((english) => englishIn(english).length > 0 && !words[english])).toEqual([]);
  });

  it('shows every toolbox block in Thai, but for names, port letters and units', () => {
    applyBlockLanguage(thai);
    try {
      const tabs = programWith(everyBlock());
      const left: string[] = [];
      for (const block of tabs[0]!.workspace.getAllBlocks(false)) {
        for (const text of shownTexts(block)) {
          if (englishIn(text).length > 0) left.push(`${block.type}: ${text}`);
        }
        const tooltip = Blockly.Tooltip.getTooltipOfObject(block);
        if (block.type.startsWith('mp_') && tooltip && !THAI.test(tooltip)) {
          left.push(`${block.type} (tooltip): ${tooltip}`);
        }
      }
      disposeAll(tabs);
      expect([...new Set(left)]).toEqual([]);
    } finally {
      applyBlockLanguage(ENGLISH_BLOCKS);
    }
  });

  it('saves and runs the same program in either language', () => {
    const made = (language: BlockLanguage) => {
      applyBlockLanguage(language);
      const tabs = programWith(sampleProgram());
      const state = Blockly.serialization.workspaces.save(tabs[0]!.workspace);
      const python = generateTabs(tabs).files.map((file) => file.code);
      return { tabs, state, python };
    };
    try {
      const inThai = made(thai);
      // A program saved in Thai, opened in English.
      applyBlockLanguage(ENGLISH_BLOCKS);
      const saved = inThai.state as { blocks: { blocks: object[] }; variables: object[] };
      const opened = programWith(saved.blocks.blocks, saved.variables);
      const reopened = Blockly.serialization.workspaces.save(opened[0]!.workspace);
      const inEnglish = made(ENGLISH_BLOCKS);
      expect(reopened).toEqual(inThai.state);
      // Made afresh in English: the same, but for the new blocks' ids.
      const withoutIds = (state: object) =>
        JSON.parse(
          JSON.stringify(state, (key, value: unknown) => (key === 'id' ? undefined : value)),
        );
      expect(withoutIds(inEnglish.state)).toEqual(withoutIds(inThai.state));
      expect(inEnglish.python).toEqual(inThai.python);
      expect(generateTabs(opened).files.map((file) => file.code)).toEqual(inThai.python);
      expect(inThai.python.join('\n')).not.toMatch(THAI);
      disposeAll([...inThai.tabs, ...opened, ...inEnglish.tabs]);
    } finally {
      applyBlockLanguage(ENGLISH_BLOCKS);
    }
  });

  it('makes the blocks again in another language, keeping every block and its Python', () => {
    applyBlockLanguage(ENGLISH_BLOCKS);
    const tabs = programWith(sampleProgram());
    const workspace = tabs[0]!.workspace;
    const ids = () => workspace.getAllBlocks(true).map((block) => block.id);
    const before = { ids: ids(), python: generateTabs(tabs).files.map((file) => file.code) };
    const move = () => workspace.getBlocksByType('mp_move', false)[0]!.toString();
    try {
      expect(move()).toBe('move forward for 300 mm');
      applyBlockLanguage(thai);
      remakeBlocks(workspace);
      expect(ids()).toEqual(before.ids);
      expect(move()).toBe('เคลื่อนที่ เดินหน้า 300 mm');
      expect(generateTabs(tabs).files.map((file) => file.code)).toEqual(before.python);
      applyBlockLanguage(ENGLISH_BLOCKS);
      remakeBlocks(workspace);
      expect(ids()).toEqual(before.ids);
      expect(move()).toBe('move forward for 300 mm');
    } finally {
      applyBlockLanguage(ENGLISH_BLOCKS);
      disposeAll(tabs);
    }
  });

  it('says Blockly’s own blocks in Thai, and gives a new variable the same name in both', () => {
    try {
      applyBlockLanguage(thai);
      expect(blockLocale()).toBe('th');
      expect(blockTexts()).not.toBeNull();
      expect(Blockly.Msg['CONTROLS_IF_MSG_ELSE']).toBe('ไม่อย่างนั้น');
      expect(Blockly.Msg['VARIABLES_DEFAULT_NAME']).toBe('item');
      expect(blockText('Motor {port}', { port: 'C' })).toBe('มอเตอร์ C');
      expect(blockWords({ kind: 'block', type: 'mp_wait_seconds', inputs: {} })).toMatch(THAI);
      applyBlockLanguage(ENGLISH_BLOCKS);
      expect(Blockly.Msg['CONTROLS_IF_MSG_ELSE']).toBe('else');
      expect(blockText('Motor {port}', { port: 'C' })).toBe('Motor C');
    } finally {
      applyBlockLanguage(ENGLISH_BLOCKS);
    }
  });
});
