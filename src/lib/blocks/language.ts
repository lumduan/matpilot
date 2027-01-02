/**
 * The blocks' own words in the language shown (ADR 0029, step 3).
 *
 * The blocks are written in English, in their definitions, as before: the English is the source,
 * and English is shown exactly as it always was. Another language is a table from each English
 * text to its translation (`./texts/th.json`), applied when a block is made:
 * - a JSON block's messages, tooltip, dropdown labels and pictures' words (`localizeBlockJson`,
 *   which ./register.ts puts in each block's `init`);
 * - a block, a label or a message built in code, through `blockText`;
 * - the toolbox's categories and labels (`localizeToolbox`).
 *
 * Only what is shown changes. Block types, field values, dropdown values, variable names and the
 * Python are the same in every language, so a program saved in one opens unchanged in the other.
 * Blockly's own words (its menus, the built-in "if" and "repeat") come from Blockly's own
 * translation with the table's `blockly` messages on top (./register.ts, `applyBlockLanguage`).
 *
 * The language is one for the page, as Blockly's messages are: the editor sets it before it makes
 * blocks, and makes its blocks again when it changes (./editor.ts).
 *
 * Framework-agnostic and without Blockly, so the Docs can read the same words.
 */
import { withEnglishBlocks } from '../i18n/block-quotes';
import type { Locale } from '../i18n/locales';

/** A language's words for the blocks (`./texts/<locale>.json`). */
export interface BlockTexts {
  /** Blockly's own messages, by their key, over Blockly's own translation. */
  readonly blockly: Readonly<Record<string, string>>;
  /** MatPilot's words, by the English they translate; `{name}` marks a slot. */
  readonly words: Readonly<Record<string, string>>;
  /**
   * A dropdown's label where it differs from `words`, by the field's name and the English: Spanish
   * says "izquierda" of a wheel, "izquierdo" of an edge.
   */
  readonly options?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** More words to find a block by, by block type, besides the English ones (./words.ts). */
  readonly search: Readonly<Record<string, readonly string[]>>;
  /** Each "Every block" entry's words (../blocks/reference.ts), by its id on the page. */
  readonly reference: Readonly<Record<string, string>>;
}

let shown: Locale = 'en';
let table: BlockTexts | null = null;

/**
 * The words of the language the site shows while the blocks are English in it (the blocks start
 * in English in every language, src/lib/i18n/block-words.ts): the block search reads them, so a
 * block is still found by its words in that language (./search.ts), and so does what is said
 * about the program (`sentenceText`).
 */
let page: { readonly locale: Locale; readonly texts: BlockTexts } | null = null;

/** The language the blocks are in now. */
export const blockLocale = (): Locale => shown;

/** The words of the language the blocks are in, or null for English. */
export const blockTexts = (): BlockTexts | null => table;

/** The blocks' words in the site's language while the blocks are English, or null. */
export const pageTexts = (): BlockTexts | null => (table ? null : (page?.texts ?? null));

/** Gives the blocks' words in the site's language, for while they are English (null: none). */
export function setPageTexts(locale: Locale, texts: BlockTexts | null): void {
  page = texts && { locale, texts };
}

/**
 * Makes new blocks, labels and messages speak this language: `texts` is its table, or null for
 * English. Blocks already made keep their words until they are made again.
 */
export function setBlockLanguage(locale: Locale, texts: BlockTexts | null): void {
  shown = locale;
  table = locale === 'en' ? null : texts;
}

/** Fills `{name}` slots. */
const fill = (text: string, values: Readonly<Record<string, string | number>>) =>
  text.replace(/\{([a-zA-Z]+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );

/** An English text's translation in `texts`, or the English when it has none. */
export const translateWith = (
  texts: BlockTexts | null,
  english: string,
  values?: Readonly<Record<string, string | number>>,
): string => {
  const text = (english && texts?.words[english]) || english;
  return values ? fill(text, values) : text;
};

/**
 * A text of the blocks in the language shown: `english` is its key in the table, and its words in
 * English. `{name}` slots are filled from `values` in either language.
 */
export const blockText = (
  english: string,
  values?: Readonly<Record<string, string | number>>,
): string => translateWith(table, english, values);

/**
 * A sentence about the program (what is wrong with it, what the hub lacks), which the page says:
 * in the site's language even while the blocks are English, with each block it quotes (“…”) as
 * the English block reads, as every other sentence of the site has it (../i18n/block-quotes.ts).
 * So a child who reads Thai can read what is wrong, and still finds the block it names. `english`
 * is its key, as in `blockText`; a word put in one of its slots (“left”, “a motor”) is said with
 * this too, and a block's own words are put in as they are shown.
 */
export function sentenceText(
  english: string,
  values?: Readonly<Record<string, string | number>>,
): string {
  const said = table || !page ? undefined : page.texts.words[english];
  if (!page || !said) return blockText(english, values);
  // The quotes first: a slot may hold a name that a block's words happen to equal.
  const text = withEnglishBlocks(page.locale, said);
  return values ? fill(text, values) : text;
}

// ---------------------------------------------------------------------------------------------
// JSON blocks
// ---------------------------------------------------------------------------------------------

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A field of a JSON block with its words in the language: dropdown labels, a picture's words. */
function localizeField(field: unknown, texts: BlockTexts): unknown {
  if (!isObject(field)) return field;
  const out: Json = { ...field };
  if (field.type === 'field_image' && typeof field.alt === 'string') {
    out.alt = translateWith(texts, field.alt);
  }
  if (field.type === 'field_dropdown' && Array.isArray(field.options)) {
    const own = texts.options?.[String(field.name)];
    out.options = field.options.map((option: unknown) => {
      if (!Array.isArray(option)) return option;
      const [label, value] = option as [unknown, unknown];
      if (typeof label === 'string') return [own?.[label] ?? translateWith(texts, label), value];
      if (isObject(label) && typeof label.alt === 'string') {
        return [{ ...label, alt: translateWith(texts, label.alt) }, value];
      }
      return option;
    });
  }
  return out;
}

/**
 * A JSON block definition with its words in `texts`' language: its messages, tooltip, dropdown
 * labels and pictures' words. Field values, names and everything else stay as they are.
 */
export function localizeBlockJson<T extends Json>(json: T, texts: BlockTexts | null): T {
  if (!texts) return json;
  const out: Json = { ...json };
  for (const [key, value] of Object.entries(json)) {
    if ((/^message\d+$/.test(key) || key === 'tooltip') && typeof value === 'string') {
      out[key] = translateWith(texts, value);
    } else if (/^args\d+$/.test(key) && Array.isArray(value)) {
      out[key] = value.map((field) => localizeField(field, texts));
    }
  }
  return out as T;
}

/** Every text of a JSON block definition that is shown, in English: what the table translates. */
export function blockJsonTexts(json: Json): string[] {
  const out: string[] = [];
  for (const [key, value] of Object.entries(json)) {
    if ((/^message\d+$/.test(key) || key === 'tooltip') && typeof value === 'string') {
      out.push(value);
    } else if (/^args\d+$/.test(key) && Array.isArray(value)) {
      for (const field of value) {
        if (!isObject(field)) continue;
        if (field.type === 'field_image' && typeof field.alt === 'string') out.push(field.alt);
        if (field.type !== 'field_dropdown' || !Array.isArray(field.options)) continue;
        for (const option of field.options as unknown[]) {
          const label = Array.isArray(option) ? (option[0] as unknown) : null;
          if (typeof label === 'string') out.push(label);
          else if (isObject(label) && typeof label.alt === 'string') out.push(label.alt);
        }
      }
    }
  }
  return out.filter((text) => text.trim() !== '');
}

// ---------------------------------------------------------------------------------------------
// The toolbox
// ---------------------------------------------------------------------------------------------

/**
 * A toolbox, or a flyout's items, with its words in the language shown: categories' names, labels
 * and buttons. Blocks are left as they are: they speak the language when they are made.
 */
export function localizeToolbox<T>(toolbox: T): T {
  if (!table) return toolbox;
  const texts = table;
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!isObject(node)) return node;
    if (node.kind === 'block') return node;
    const out: Json = { ...node };
    if (typeof node.name === 'string') out.name = translateWith(texts, node.name);
    if ((node.kind === 'label' || node.kind === 'button') && typeof node.text === 'string') {
      out.text = translateWith(texts, node.text);
    }
    if (Array.isArray(node.contents)) out.contents = node.contents.map(walk);
    return out;
  };
  return walk(toolbox) as T;
}

// ---------------------------------------------------------------------------------------------
// Loading a language's table
// ---------------------------------------------------------------------------------------------

/** A language's table, loaded only when that language is shown; null for English. */
export async function loadBlockTexts(locale: Locale): Promise<BlockTexts | null> {
  if (locale === 'th') return (await import('./texts/th.json')).default as BlockTexts;
  if (locale === 'es') return (await import('./texts/es.json')).default as BlockTexts;
  return null;
}
