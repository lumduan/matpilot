/**
 * The Thai texts quote the blocks in Thai, as the blocks read (ADR 0029, step 3): the Learn levels'
 * words, the Docs' Thai pages, "Every block" and the site's words. A quote (“…”) that is still a
 * block's English fails here, and so does one that starts like a Thai block but does not read as
 * one, so a quote follows its block when the block's words change.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ALL_LEVELS } from '../../learn/projects';
import { NO_HINTS } from '../fields/hints';
import { ENGLISH_BLOCKS, applyBlockLanguage, loadBlockLanguage, registerBlocks } from '../register';
import {
  conditionsFlyout,
  controllerFlyout,
  motorsFlyout,
  movementFlyout,
  sensorsFlyout,
} from '../simple-toolbox';
import {
  inputFlyout,
  outputFlyout,
  setupFlyout,
  staticToolboxBlocks,
  type FlyoutItem,
  type ToolboxState,
} from '../toolbox';
import TH from './th.json';
import TH_QUOTES from './th-quotes.json';

const ROOT = join(__dirname, '..', '..', '..', '..');

/** Every Thai text that may quote a block, by its file. */
function thaiTexts(): { file: string; text: string }[] {
  const dir = (path: string, suffix: string) =>
    readdirSync(join(ROOT, path))
      .filter((name) => name.endsWith(suffix) && !name.endsWith(`.test${suffix}`))
      .map((name) => join(path, name));
  return [
    ...dir('src/lib/learn/texts/th', '.json'),
    'src/components/docs/th/every-block.json',
    ...dir('src/components/docs/th', '.tsx'),
    'src/lib/i18n/th.ts',
  ].map((file) => ({ file, text: readFileSync(join(ROOT, file), 'utf8') }));
}

/** The quotes of a text, each on one line. */
const quotesOf = (text: string) =>
  [...text.matchAll(/“([^”]*)”/g)].map((match) => match[1]!.replace(/\s+/g, ' ').trim());

/**
 * Quotes that are not blocks: the pages' and the Docs' own names, a mat's things, search words
 * and the Pybricks tools' messages. Their words are the site's (the other tables).
 */
const NOT_BLOCKS = new Set([
  'Contents: Read and write',
  'Updating…',
  '… house',
  'flower bed',
  'park',
  'city block',
  'Not running',
  'LEGO EV3 Firmware Update',
  'LEGO Technic Large Hub in DFU Mode',
  'Good to know',
  'Where it thought it was',
  'Author',
  '9 in 10 within … mm, facing within ±…°',
  'Gripped',
  'Let go of',
  'Example',
  'arm',
  // The ruler's label on the mat, still English.
  '570 mm · turn left 52°',
  'sleep',
  'score 5',
]);

/** English that a quote may keep: letters, units, the controller's names. */
const ALLOWED = new Set(['mm', 'ms', 'Hz', 'LT', 'RT', 'LB', 'RB', 'D-pad', 'Xbox', 'x', 'y', 'n']);

/** Little English words that say nothing of a block on their own. */
const COMMON = new Set(['the', 'a', 'an', 'of', 'it', 'its', 'is', 'to']);

/** Names the levels give (variables, functions, inputs, messages, plot names), which stay. */
function levelNames(): Set<string> {
  const names = new Set<string>();
  const walk = (value: unknown) => {
    if (typeof value === 'string') {
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) names.add(value);
    } else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(ALL_LEVELS);
  // The Docs' own examples.
  const docs = ['laps', 'square', 'side', 'distance', 'count', 'angle', 'main', 'motor', 'dot'];
  for (const name of docs) names.add(name);
  return names;
}

const STATE: ToolboxState = {
  devices: [
    { type: 'Motor', variableId: 'q-motor', name: 'motor', port: 'C' },
    { type: 'ColorSensor', variableId: 'q-colour', name: 'colour sensor', port: 'D' },
    { type: 'UltrasonicSensor', variableId: 'q-distance', name: 'distance sensor', port: 'E' },
    { type: 'ForceSensor', variableId: 'q-touch', name: 'touch sensor', port: 'F' },
  ],
  variableNames: {
    Motor: ['motor'],
    ColorSensor: ['colour sensor'],
    UltrasonicSensor: ['distance sensor'],
    ForceSensor: ['touch sensor'],
  },
  hasSetupBlock: true,
};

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

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** One place of a block's words: its own words, a choice of words, or a value. */
type Token = string;

const ANY = '(?:[^“”]+?)';

/** How a picture looks, by its Thai words: a quote may show the picture instead. */
const LOOKS: Readonly<Record<string, readonly string[]>> = {
  ตามเข็มนาฬิกา: ['↻'],
  ทวนเข็มนาฬิกา: ['↺'],
  เดินหน้า: ['↑'],
  ถอยหลัง: ['↓'],
};

/** A block's words as a list of patterns, one per word or place, in order. */
function tokensOf(block: Blockly.Block): Token[] {
  const tokens: Token[] = [];
  const any = `(?:…|${ANY})`;
  for (const input of block.inputList) {
    for (const field of input.fieldRow) {
      if (field instanceof Blockly.FieldLabel) {
        for (const word of field.getText().split(/\s+/).filter(Boolean)) {
          tokens.push(`(?:…|${escape(word)})`);
        }
      } else if (field instanceof Blockly.FieldImage) {
        // A picture: its words are not part of a quote.
      } else if (field instanceof Blockly.FieldDropdown) {
        const labels = field
          .getOptions(false)
          .flatMap(([label]) => {
            if (typeof label === 'string') return [label];
            // A picture is quoted by its words, or by its look (↻ for clockwise).
            const alt = String((label as { alt?: string }).alt ?? '');
            return [alt, ...(LOOKS[alt] ?? [])];
          })
          .filter((label) => label.trim() !== '');
        // A port, a function's name, a picture without words: any value.
        // A variable or a function is named by the child: any name.
        tokens.push(
          labels.length > 0 && !(field instanceof Blockly.FieldVariable)
            ? `(?:…|${[...labels].map(escape).join('|')})`
            : any,
        );
      } else {
        tokens.push(any);
      }
    }
    if (input.type === Blockly.inputs.inputTypes.VALUE) tokens.push(any);
  }
  return tokens;
}

/** Each run of a block's words, as a pattern a whole quote must match; a run starts with a word. */
function runsOf(tokens: readonly Token[]): RegExp[] {
  const out: RegExp[] = [];
  for (let start = 0; start < tokens.length; start += 1) {
    if (tokens[start]!.includes(ANY)) continue;
    for (let end = start + 1; end <= tokens.length; end += 1) {
      out.push(new RegExp(`^${tokens.slice(start, end).join('\\s*')}$`, 'u'));
    }
  }
  return out;
}

let thaiRuns: RegExp[] = [];
let englishRuns: RegExp[] = [];
/** The words of the English blocks' own: an English quote of a block starts with one. */
let englishLeads = new Set<string>();
/** The first word of each Thai block: a quote that starts with one is a block. */
let leads = new Set<string>();
let englishWords = new Set<string>();

beforeAll(async () => {
  registerBlocks();
  const made = (language: Parameters<typeof applyBlockLanguage>[0]) => {
    applyBlockLanguage(language);
    const workspace = new Blockly.Workspace();
    workspace.getVariableMap().createVariable('motor', 'Motor', 'q-motor');
    workspace.getVariableMap().createVariable('colour sensor', 'ColorSensor', 'q-colour');
    workspace.getVariableMap().createVariable('distance sensor', 'UltrasonicSensor', 'q-distance');
    workspace.getVariableMap().createVariable('touch sensor', 'ForceSensor', 'q-touch');
    const blocks = toolboxBlocks().flatMap((item) => {
      const { kind: _kind, ...state } = item;
      void _kind;
      try {
        return Blockly.serialization.blocks
          .append(state as unknown as Blockly.serialization.blocks.State, workspace)
          .getDescendants(false);
      } catch {
        return [];
      }
    });
    for (const type of ['variables_set', 'math_change', 'variables_get']) {
      blocks.push(workspace.newBlock(type));
    }
    // A motor block with a second motor (⊕), as the Docs show it.
    blocks.push(
      Blockly.serialization.blocks.append(
        {
          type: 'mp_motor_run_for',
          extraState: { more: [{ port: 'D', direction: 'COUNTERCLOCKWISE' }] },
        },
        workspace,
      ),
    );
    return { workspace, blocks };
  };
  const english = made(ENGLISH_BLOCKS);
  const englishTokens = english.blocks.map(tokensOf);
  englishRuns = englishTokens.flatMap(runsOf);
  // Every word of an English block's own (not a choice or a value): a quote may start at any.
  englishLeads = new Set(
    englishTokens
      .flat()
      .map((token) => /^\(\?:…\|([^|()\\]+)\)$/.exec(token)?.[1] ?? '')
      .filter(Boolean),
  );
  englishWords = new Set(
    english.blocks.flatMap((block) =>
      tokensOf(block).flatMap((token) => token.match(/[A-Za-z][A-Za-z-]+/g) ?? []),
    ),
  );
  english.workspace.dispose();
  const thai = made(await loadBlockLanguage('th'));
  const tokens = thai.blocks.map(tokensOf);
  thaiRuns = tokens.flatMap(runsOf);
  // A block that starts with its own word (not a value or a choice).
  leads = new Set(
    tokens.map((each) => /^\(\?:…\|([^|()\\]+)\)$/.exec(each[0] ?? '')?.[1] ?? '').filter(Boolean),
  );
  thai.workspace.dispose();
});

afterAll(() => applyBlockLanguage(ENGLISH_BLOCKS));

/** True when a quote reads as a run of a Thai block's words (or, after a colon, of several). */
const readsAsBlock = (quote: string): boolean =>
  thaiRuns.some((run) => run.test(quote)) ||
  (quote.includes(': ') && quote.split(': ').every((part) => readsAsBlock(part)));

/**
 * True when an English quote names an English block: it reads as one, or starts with one of an
 * English block's own words. The English texts quote the blocks a little loosely ("move forward 250 mm"
 * for "move ↑ for 250 mm"), so the English that stands for a Thai quote may too.
 */
const namesEnglishBlock = (quote: string): boolean =>
  englishRuns.some((run) => run.test(quote)) ||
  [...englishLeads].some((word) => quote === word || quote.startsWith(`${word} `)) ||
  (quote.includes(': ') && quote.split(': ').every((part) => namesEnglishBlock(part)));

/** Thai quotes that read like a block but are not one: a sign's meaning, the Path tab's moves. */
const THAI_NOT_BLOCKS = new Set(['เลี้ยวซ้ายตรงนี้', 'เลี้ยวขวาตรงนี้', 'ไปที่เส้น', 'ไม่มีจุดรีเซ็ต']);

/** True when a quote has Thai in it: one without is the same with English blocks. */
const hasThai = (quote: string) => /[\u0E00-\u0E7F]/.test(quote);

/** True when a quote is a block's: it reads as one, or starts with a Thai block's first word. */
const isBlockQuote = (quote: string): boolean =>
  readsAsBlock(quote) || [...leads].some((word) => quote === word || quote.startsWith(`${word} `));

describe('the Thai texts quote the blocks in Thai (ADR 0029, step 3)', () => {
  it('has the block words to check against', () => {
    expect(TH.words['%1 move %2 for %3 %4']).toBe('%1 เคลื่อนที่ %2 %3 %4');
    expect(thaiRuns.length).toBeGreaterThan(1000);
    expect(leads.has('เคลื่อนที่')).toBe(true);
    expect(readsAsBlock('เคลื่อนที่ เดินหน้า 300 mm')).toBe(true);
    expect(readsAsBlock('เลี้ยว ซ้าย 90°')).toBe(true);
    expect(readsAsBlock('ถ้า เซนเซอร์สี C เห็น สีน้ำเงิน')).toBe(true);
    expect(readsAsBlock('เคลื่อนที่ไปข้างหน้า 300 mm')).toBe(false);
  });

  const names = levelNames();

  it.each(thaiTexts().map((each) => [each.file, each.text] as const))(
    '%s quotes no block in English',
    (_, text) => {
      const english = quotesOf(text).filter((quote) => {
        if (NOT_BLOCKS.has(quote) || /\{[a-zA-Z]+\}/.test(quote)) return false;
        const words = quote.match(/[A-Za-z][\w-]*/g) ?? [];
        return words.some(
          (word) =>
            englishWords.has(word) && !names.has(word) && !ALLOWED.has(word) && !COMMON.has(word),
        );
      });
      expect(english).toEqual([]);
    },
  );

  it.each(thaiTexts().map((each) => [each.file, each.text] as const))(
    '%s quotes each Thai block as the block reads',
    (_, text) => {
      const wrong = quotesOf(text).filter((quote) => {
        const lead = [...leads].some((word) => quote === word || quote.startsWith(`${word} `));
        return lead && !readsAsBlock(quote);
      });
      expect(wrong).toEqual([]);
    },
  );
});

/**
 * While the blocks are English (the default since 2026-12-14, src/lib/i18n/block-words.ts), each
 * Thai quote of a block is shown as the English block reads, from ./th-quotes.json
 * (src/lib/i18n/block-quotes.ts).
 */
describe('each Thai quote of a block has its English (./th-quotes.json)', () => {
  const table: Readonly<Record<string, string>> = TH_QUOTES;
  // What is said about a program quotes blocks too (../sentences.test.ts checks those quotes).
  const quoted = new Set(
    [...thaiTexts().map((each) => each.text), ...Object.values(TH.words)].flatMap(quotesOf),
  );

  it.each(thaiTexts().map((each) => [each.file, each.text] as const))(
    '%s: every quoted Thai block is in the table',
    (_, text) => {
      const missing = quotesOf(text).filter(
        (quote) =>
          hasThai(quote) &&
          !THAI_NOT_BLOCKS.has(quote) &&
          // A block of the level's own, "define lamp", is not among the blocks this test loads.
          (isBlockQuote(quote) || quote.startsWith('สร้างบล็อก ')) &&
          table[quote] === undefined,
      );
      expect(missing).toEqual([]);
    },
  );

  it('gives each Thai block an English that names an English block', () => {
    const wrong = Object.entries(table)
      .filter(([thai, english]) => readsAsBlock(thai) && !namesEnglishBlock(english))
      .map(([thai, english]) => `${thai} → ${english}`);
    expect(wrong).toEqual([]);
  });

  it('has no entry that no Thai text quotes', () => {
    expect(Object.keys(table).filter((thai) => !quoted.has(thai))).toEqual([]);
  });
});
