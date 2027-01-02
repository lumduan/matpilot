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
import ES from './texts/es.json';
import TH from './texts/th.json';

const THAI = /[฀-๿]/;

/** The languages the blocks are in beside English, each with what the tests below look for. */
const LANGUAGES = [
  {
    locale: 'th',
    name: 'Thai',
    table: TH,
    forward: 'เคลื่อนที่ เดินหน้า 300 mm',
    otherwise: 'ไม่อย่างนั้น',
    motor: 'มอเตอร์ C',
  },
  {
    locale: 'es',
    name: 'Spanish',
    table: ES,
    forward: 'mover hacia adelante 300 mm',
    otherwise: 'si no',
    motor: 'El motor C',
  },
] as const;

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

const loaded: Partial<Record<(typeof LANGUAGES)[number]['locale'], BlockLanguage>> = {};

beforeAll(async () => {
  registerBlocks();
  for (const { locale } of LANGUAGES) loaded[locale] = await loadBlockLanguage(locale);
});

afterAll(() => applyBlockLanguage(ENGLISH_BLOCKS));

/** The same in Spanish as in English: names, and words the two languages share. */
const SAME_IN_SPANISH = new Set([
  ...ALLOWED,
  'magenta',
  'motor',
  'Control',
  'Variables',
  'Hub',
  'no',
  'error',
]);

/** What a block shows in Spanish that its English shows too. */
function stillEnglish(english: readonly string[], spanish: readonly string[]): string[] {
  return spanish.filter(
    (text) =>
      english.includes(text) &&
      (text.match(/[A-Za-z][A-Za-z-]+/g) ?? []).some((word) => !SAME_IN_SPANISH.has(word)),
  );
}

describe.each(LANGUAGES)('the blocks’ words in $name (ADR 0029 step 3, ADR 0061)', (each) => {
  const { locale, table } = each;
  const words: Readonly<Record<string, string>> = table.words;
  const language = () => loaded[locale]!;

  it('has every English text of the JSON blocks and the toolbox', () => {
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
    const missing = [...english].filter((text) => englishIn(text).length > 0 && !words[text]);
    expect(missing).toEqual([]);
  });

  it('keeps every slot of the English: %1 in messages, {name} in texts', () => {
    const slots = (text: string) =>
      [...text.matchAll(/%\d+|%%|\{[a-zA-Z]+\}/g)].map((match) => match[0]).sort();
    for (const [english, translated] of Object.entries(words)) {
      expect(slots(translated), english).toEqual(slots(english));
      expect(translated, english).not.toBe('');
    }
  });

  it('translates only texts the code uses, and every text blockText is asked for', () => {
    // Every key must be a text of a block definition or be written in the blocks' code; every
    // literal the code passes to blockText must be translated.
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
    const unused = Object.keys(words).filter((english) => {
      if (definitions.has(english)) return false;
      // A text with {slots} is written with them; a plain one appears as it is.
      if (sources.includes(english)) return false;
      return !templates.some((template) => template.test(english));
    });
    expect(unused).toEqual([]);
    const asked = [...sources.matchAll(/blockText\(\s*'((?:[^'\\\n]|\\.)*)'/g)].map(
      (match) => match[1]!,
    );
    expect(asked.filter((english) => englishIn(english).length > 0 && !words[english])).toEqual([]);
  });

  it('shows every toolbox block in it, but for names, port letters and units', () => {
    const shown = (shownIn: BlockLanguage) => {
      applyBlockLanguage(shownIn);
      const tabs = programWith(everyBlock());
      const blocks = tabs[0]!.workspace.getAllBlocks(false).map((block) => ({
        type: block.type,
        texts: shownTexts(block),
        tooltip: Blockly.Tooltip.getTooltipOfObject(block),
      }));
      disposeAll(tabs);
      return blocks;
    };
    try {
      const english = shown(ENGLISH_BLOCKS);
      const left: string[] = [];
      shown(language()).forEach(({ type, texts, tooltip }, index) => {
        const before = english[index]!;
        expect(type).toBe(before.type);
        // Thai has letters of its own; a Spanish word is known only by not being the English one.
        const still =
          locale === 'th'
            ? texts.filter((text) => englishIn(text).length > 0)
            : stillEnglish(before.texts, texts);
        for (const text of still) left.push(`${type}: ${text}`);
        if (type.startsWith('mp_') && tooltip && tooltip === before.tooltip) {
          left.push(`${type} (tooltip): ${tooltip}`);
        }
      });
      expect([...new Set(left)]).toEqual([]);
    } finally {
      applyBlockLanguage(ENGLISH_BLOCKS);
    }
  });

  it('saves and runs the same program in either language', () => {
    const made = (shownIn: BlockLanguage) => {
      applyBlockLanguage(shownIn);
      const tabs = programWith(sampleProgram());
      const state = Blockly.serialization.workspaces.save(tabs[0]!.workspace);
      const python = generateTabs(tabs).files.map((file) => file.code);
      return { tabs, state, python };
    };
    try {
      const translated = made(language());
      // A program saved in this language, opened in English.
      applyBlockLanguage(ENGLISH_BLOCKS);
      const saved = translated.state as { blocks: { blocks: object[] }; variables: object[] };
      const opened = programWith(saved.blocks.blocks, saved.variables);
      const reopened = Blockly.serialization.workspaces.save(opened[0]!.workspace);
      const inEnglish = made(ENGLISH_BLOCKS);
      expect(reopened).toEqual(translated.state);
      // Made afresh in English: the same, but for the new blocks' ids.
      const withoutIds = (state: object) =>
        JSON.parse(
          JSON.stringify(state, (key, value: unknown) => (key === 'id' ? undefined : value)),
        );
      expect(withoutIds(inEnglish.state)).toEqual(withoutIds(translated.state));
      expect(inEnglish.python).toEqual(translated.python);
      expect(generateTabs(opened).files.map((file) => file.code)).toEqual(translated.python);
      expect(translated.python.join('\n')).not.toMatch(THAI);
      disposeAll([...translated.tabs, ...opened, ...inEnglish.tabs]);
    } finally {
      applyBlockLanguage(ENGLISH_BLOCKS);
    }
  });

  it('makes the blocks again in another language, keeping every block and its Python', () => {
    applyBlockLanguage(ENGLISH_BLOCKS);
    const tabs = programWith(sampleProgram());
    const workspace = tabs[0]!.workspace;
    // Sorted: a language may put a block's gaps in another order, and the blocks in them with it.
    const ids = () =>
      workspace
        .getAllBlocks(false)
        .map((block) => block.id)
        .sort();
    const before = { ids: ids(), python: generateTabs(tabs).files.map((file) => file.code) };
    const move = () => workspace.getBlocksByType('mp_move', false)[0]!.toString();
    try {
      expect(move()).toBe('move forward for 300 mm');
      applyBlockLanguage(language());
      remakeBlocks(workspace);
      expect(ids()).toEqual(before.ids);
      expect(move()).toBe(each.forward);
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

  it('says Blockly’s own blocks in it, and gives a new variable the same name in both', () => {
    try {
      applyBlockLanguage(language());
      expect(blockLocale()).toBe(locale);
      expect(blockTexts()).not.toBeNull();
      expect(Blockly.Msg['CONTROLS_IF_MSG_ELSE']).toBe(each.otherwise);
      expect(Blockly.Msg['VARIABLES_DEFAULT_NAME']).toBe('item');
      expect(blockText('Motor {port}', { port: 'C' })).toBe(each.motor);
      const wait = () => blockWords({ kind: 'block', type: 'mp_wait_seconds', inputs: {} });
      expect(wait()).not.toContain('wait');
      applyBlockLanguage(ENGLISH_BLOCKS);
      expect(Blockly.Msg['CONTROLS_IF_MSG_ELSE']).toBe('else');
      expect(blockText('Motor {port}', { port: 'C' })).toBe('Motor C');
    } finally {
      applyBlockLanguage(ENGLISH_BLOCKS);
    }
  });
});

describe('the blocks’ words in Thai', () => {
  it('writes a number word without spaces round it, as Thai does (docs/translation/thai.md)', () => {
    // The maintainer, 2026-12-21: "ใน สอง ช่อง" read oddly. A digit has spaces (ใน 3 ช่อง); a
    // word has none (ในสองช่อง).
    const spaced = /(^| )(หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ)( |$)/;
    const words: Record<string, string> = TH.words;
    expect(Object.values(words).filter((thai) => spaced.test(thai))).toEqual([]);
  });
});

describe('the blocks’ words in Spanish (ADR 0061)', () => {
  const texts = (type: string, state: object = {}) => {
    applyBlockLanguage(loaded.es!);
    const workspace = new Blockly.Workspace();
    try {
      const made = Blockly.serialization.blocks.append({ type, ...state }, workspace);
      return made.toString();
    } finally {
      workspace.dispose();
      applyBlockLanguage(ENGLISH_BLOCKS);
    }
  };

  it('says left and right as each block needs them: a choice may have words of its own', () => {
    const turn = (angle: number) =>
      texts('mp_move_turn', {
        inputs: { ANGLE: { shadow: { type: 'mp_turn_angle', fields: { ANGLE: angle } } } },
      });
    expect(turn(-90)).toBe('girar 90° a la izquierda');
    expect(turn(90)).toBe('girar 90° a la derecha');
    for (const table of Object.values(ES.options)) {
      for (const english of Object.keys(table)) expect(Object.keys(ES.words)).toContain(english);
    }
  });
});
