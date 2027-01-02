/**
 * The Thai and the Spanish texts quote the blocks in their own words, as the blocks read (ADR 0029
 * step 3, ADR 0061): the Learn levels' words, the Docs' pages, "Every block" and the site's words.
 * A quote (“…”) that is still a block's English fails here, and so does one that starts like a
 * block of that language but does not read as one, so a quote follows its block when the block's
 * words change.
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
import ES from './es.json';
import ES_QUOTES from './es-quotes.json';
import TH from './th.json';
import TH_QUOTES from './th-quotes.json';

const ROOT = join(__dirname, '..', '..', '..', '..');

/** Every text in a language that may quote a block, by its file. */
function textsIn(locale: 'th' | 'es'): { file: string; text: string }[] {
  const dir = (path: string, suffix: string) =>
    readdirSync(join(ROOT, path))
      .filter((name) => name.endsWith(suffix) && !name.endsWith(`.test${suffix}`))
      .map((name) => join(path, name));
  return [
    ...dir(`src/lib/learn/texts/${locale}`, '.json'),
    `src/components/docs/${locale}/every-block.json`,
    ...dir(`src/components/docs/${locale}`, '.tsx'),
    `src/lib/i18n/${locale}.ts`,
  ].map((file) => ({ file, text: readFileSync(join(ROOT, file), 'utf8') }));
}

/** The quotes of a text, each on one line. */
const quotesOf = (text: string) =>
  // In a Docs part a quoted block may be in <Bw en="…">, which names its English itself
  // (src/components/BlockWords.tsx).
  [...text.replace(/“\s*<Bw [^>]*>[^<]*<\/Bw>\s*”/g, '').matchAll(/“([^”]*)”/g)].map((match) =>
    match[1]!.replace(/\s+/g, ' ').trim(),
  );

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
  docs.push('route', 'item');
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

/** How a picture looks, by its words: a quote may show the picture instead. */
const LOOKS: Readonly<Record<string, readonly string[]>> = {
  ตามเข็มนาฬิกา: ['↻'],
  ทวนเข็มนาฬิกา: ['↺'],
  เดินหน้า: ['↑'],
  ถอยหลัง: ['↓'],
  'en sentido horario': ['↻'],
  'en sentido antihorario': ['↺'],
  'hacia adelante': ['↑'],
  'hacia atrás': ['↓'],
};

/** A block's words as a list of patterns, one per word or place, in order. */
function tokensOf(block: Blockly.Block): Token[] {
  const tokens: Token[] = [];
  const any = `(?:…|${ANY})`;
  for (const input of block.inputList) {
    for (const field of input.fieldRow) {
      if (field instanceof Blockly.FieldLabel) {
        for (const word of field.getText().split(/\s+/).filter(Boolean)) {
          // A quote may leave out the comma or the colon at a word's end: "keep track of where I am".
          const [, bare, mark] = /^(.+?)([,:]?)$/.exec(word)!;
          tokens.push(`(?:…|${escape(bare!)}${mark && `${mark}?`})`);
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

/**
 * From one word to the next: with a space or without ("90°"), but never in the middle of a word of
 * Latin letters, or "definir" would read as the block "de …".
 */
const NEXT = '\\s*(?<!\\p{Script=Latin}(?=\\p{Script=Latin}))';

/** Each run of a block's words, as a pattern a whole quote must match; a run starts with a word. */
function runsOf(tokens: readonly Token[]): RegExp[] {
  const out: RegExp[] = [];
  for (let start = 0; start < tokens.length; start += 1) {
    if (tokens[start]!.includes(ANY)) continue;
    for (let end = start + 1; end <= tokens.length; end += 1) {
      out.push(new RegExp(`^${tokens.slice(start, end).join(NEXT)}$`, 'u'));
    }
  }
  return out;
}

/** The languages whose texts quote the blocks, each with its blocks' words and its quotes' English. */
const LANGUAGES = [
  {
    locale: 'th',
    name: 'Thai',
    blocks: TH,
    quotes: TH_QUOTES as Readonly<Record<string, string>>,
    /** Quotes that read like a block but are not one: a sign's meaning, the Path tab's moves. */
    notBlocks: new Set(['เลี้ยวซ้ายตรงนี้', 'เลี้ยวขวาตรงนี้', 'ไปที่เส้น', 'ไม่มีจุดรีเซ็ต']),
    /** "Define" on a block of the child's own, which is not among the blocks this test loads. */
    define: 'สร้างบล็อก ',
    forward: 'เคลื่อนที่',
    read: ['เคลื่อนที่ เดินหน้า 300 mm', 'เลี้ยว ซ้าย 90°', 'ถ้า เซนเซอร์สี C เห็น สีน้ำเงิน'],
    unread: 'เคลื่อนที่ไปข้างหน้า 300 mm',
  },
  {
    locale: 'es',
    name: 'Spanish',
    blocks: ES,
    quotes: ES_QUOTES as Readonly<Record<string, string>>,
    notBlocks: new Set([
      'una palanca',
      'detente',
      'el robot B está cruzando',
      'Casa …',
      // A sum with what a block reads, not one block: these have their English in the table too.
      'reflejo − 50',
      'reflejo < 40',
      // A block of Advanced, whose “motor” is the child's own name for it.
      'motor girar … ° a … °/s',
      'motor girar',
      // The Docs' loose quotes, with no port or with an ellipsis: these have their English too.
      'seguir la línea … hasta que … vea la línea',
      'sensor de color ve rojo',
      'sensor de distancia está a menos de 100 mm',
      'sensor de toque está presionado',
      // What a port picker calls the robot's ports (blocks/port-names.test.ts).
      'sensor de color izquierdo',
      'motor pinza',
      // The Path tab's words for where a move ends, and what the wrong-way card quotes.
      'hasta que … vea una línea que cruza',
      'hasta que los dos vean una línea que cruza',
      'del hub',
    ]),
    define: 'definir ',
    forward: 'mover',
    read: [
      'mover hacia adelante 300 mm',
      'girar 90° a la izquierda',
      'si sensor de color C ve azul',
    ],
    unread: 'mover al frente 300 mm',
  },
] as const;

type Language = (typeof LANGUAGES)[number];

/** What a language's blocks read as, to hold a quote against. */
interface Read {
  /** Each run of each block's words. */
  runs: RegExp[];
  /** The first word of each block that starts with its own: a quote that starts with one is a block. */
  leads: Set<string>;
  /** Every word on its blocks. */
  words: Set<string>;
}
const reads: Partial<Record<Language['locale'], Read>> = {};
let englishRuns: RegExp[] = [];
/** The words of the English blocks' own: an English quote of a block starts with one. */
let englishLeads = new Set<string>();
let englishWords = new Set<string>();

/** The word a token is, when it is a block's own word, not a value or a choice. */
const ownWord = (token: string | undefined) =>
  /^\(\?:…\|([^|()\\?]+?)(?:[,:]\?)?\)$/.exec(token ?? '')?.[1] ?? '';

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
  const wordsOf = (tokens: readonly Token[][]) =>
    new Set(tokens.flat().flatMap((token) => token.match(/[\p{L}][\p{L}-]+/gu) ?? []));

  const english = made(ENGLISH_BLOCKS);
  const englishTokens = english.blocks.map(tokensOf);
  englishRuns = englishTokens.flatMap(runsOf);
  // Every word of an English block's own (not a choice or a value): a quote may start at any.
  englishLeads = new Set(englishTokens.flat().map(ownWord).filter(Boolean));
  englishWords = wordsOf(englishTokens);
  english.workspace.dispose();

  for (const { locale } of LANGUAGES) {
    const here = made(await loadBlockLanguage(locale));
    const tokens = here.blocks.map(tokensOf);
    reads[locale] = {
      runs: tokens.flatMap(runsOf),
      leads: new Set(tokens.map((each) => ownWord(each[0])).filter(Boolean)),
      words: wordsOf(tokens),
    };
    here.workspace.dispose();
  }
});

afterAll(() => applyBlockLanguage(ENGLISH_BLOCKS));

/** True when a quote reads as a run of a block's words (or, after a colon, of several). */
const readsAs = (runs: readonly RegExp[], quote: string): boolean =>
  runs.some((run) => run.test(quote)) ||
  (quote.includes(': ') && quote.split(': ').every((part) => readsAs(runs, part)));

const startsWithOneOf = (words: ReadonlySet<string>, quote: string) =>
  [...words].some((word) => quote === word || quote.startsWith(`${word} `));

/**
 * True when an English quote names an English block: it reads as one, or starts with one of an
 * English block's own words. The English texts quote the blocks a little loosely ("move forward 250 mm"
 * for "move ↑ for 250 mm"), so the English that stands for a translated quote may too.
 */
const namesEnglishBlock = (quote: string): boolean =>
  readsAs(englishRuns, quote) ||
  startsWithOneOf(englishLeads, quote) ||
  (quote.includes(': ') && quote.split(': ').every((part) => namesEnglishBlock(part)));

describe.each(LANGUAGES)('the $name texts quote the blocks in $name', (language) => {
  const { locale, blocks, quotes: table, notBlocks } = language;
  const files = textsIn(locale).map((each) => [each.file, each.text] as const);
  const here = () => reads[locale]!;
  const reading = (quote: string) => readsAs(here().runs, quote);
  const isNotBlock = (quote: string) => (notBlocks as ReadonlySet<string>).has(quote);
  /** True when a quote is a block's: it reads as one, or starts with a block's first word. */
  const isBlockQuote = (quote: string) => reading(quote) || startsWithOneOf(here().leads, quote);
  const names = levelNames();
  // What is said about a program quotes blocks too (../sentences.test.ts checks those quotes).
  const quoted = new Set(
    [...files.map(([, text]) => text), ...Object.values(blocks.words)].flatMap(quotesOf),
  );

  it('has the block words to check against', () => {
    expect(here().runs.length).toBeGreaterThan(1000);
    expect(here().leads.has(language.forward)).toBe(true);
    expect(language.read.filter((quote) => !reading(quote))).toEqual([]);
    expect(reading(language.unread)).toBe(false);
  });

  it.each(files)('%s quotes no block in English', (_, text) => {
    const english = quotesOf(text).filter((quote) => {
      if (NOT_BLOCKS.has(quote) || /\{[a-zA-Z]+\}/.test(quote)) return false;
      const words = quote.match(/[A-Za-z][\w-]*/g) ?? [];
      return words.some(
        (word) =>
          englishWords.has(word) &&
          // "motor" and "no" are Spanish as well.
          !here().words.has(word) &&
          !names.has(word) &&
          !ALLOWED.has(word) &&
          !COMMON.has(word),
      );
    });
    expect(english).toEqual([]);
  });

  it.each(files)('%s quotes each block as the block reads', (_, text) => {
    const wrong = quotesOf(text).filter(
      (quote) => startsWithOneOf(here().leads, quote) && !reading(quote) && !isNotBlock(quote),
    );
    expect(wrong).toEqual([]);
  });

  /*
   * While the blocks are English (the default since 2026-12-14, src/lib/i18n/block-words.ts), each
   * quote of a block is shown as the English block reads, from ./th-quotes.json or ./es-quotes.json
   * (src/lib/i18n/block-quotes.ts).
   */
  /** True when a quote has a word of the language in it: one without is the same in English. */
  const hasItsWords = (quote: string) =>
    locale === 'th'
      ? /[\u0E00-\u0E7F]/.test(quote)
      : (quote.match(/\p{L}{2,}/gu) ?? []).some((word) => !names.has(word) && !ALLOWED.has(word));

  it.each(files)('%s: every quoted block has its English in the table', (_, text) => {
    const missing = quotesOf(text).filter(
      (quote) =>
        hasItsWords(quote) &&
        !isNotBlock(quote) &&
        // A block of the level's own, "define lamp", is not among the blocks this test loads.
        (isBlockQuote(quote) || quote.startsWith(language.define)) &&
        table[quote] === undefined,
    );
    expect(missing).toEqual([]);
  });

  it('gives each of its blocks an English that names an English block', () => {
    const wrong = Object.entries(table)
      .filter(([quote, english]) => reading(quote) && !namesEnglishBlock(english))
      .map(([quote, english]) => `${quote} → ${english}`);
    expect(wrong).toEqual([]);
  });

  it('has no entry that no text quotes', () => {
    expect(Object.keys(table).filter((quote) => !quoted.has(quote))).toEqual([]);
  });
});
