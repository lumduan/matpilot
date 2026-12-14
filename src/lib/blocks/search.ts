/**
 * Searching the blocks (asked for on 2026-11-08: "a search box to find blocks fast; I still cannot
 * find sleep"). A box at the top of the toolbox, as in MakeCode; typing shows every block whose
 * words match, from every category, under its category's name, ready to drag. The LEGO SPIKE app
 * has no search, but it keeps "wait 1 seconds" in Control, where MatPilot keeps it too; the search
 * also knows the words a child or a Python reader might type instead ("sleep", "pause", "delay").
 *
 * A block is also found by the Python it makes (`wait`, `straight`, `run_angle`, `print`), for
 * children who read the Python first: the names come from the Python editor's vocabulary
 * (./from-python/vocabulary.ts), loaded when the search is first used so the page loads no slower.
 *
 * The blocks come from the toolbox itself (./toolbox.ts) and from each category's own flyout as it
 * would open now (the ports a connected hub sees, the robot's wheels, the tab's functions), so a
 * result is the same block the category offers.
 *
 * In another language (ADR 0029, step 3) a block is found by its words in that language, the
 * language's other words for it (./texts/), and its English ones too: its other English words, its
 * words in the Docs' "Every block" (./reference.ts), and its Python. Thai writes words without
 * spaces between them, so a Thai word is found anywhere in a word, not only at its start.
 */
import * as Blockly from 'blockly/core';
import { blockLocale, blockText, blockTexts, searchOnlyTexts } from './language';
import { entryId, referenceEntries } from './reference';
import { TOOLBOX, type FlyoutItem } from './toolbox';
import { BLOCK_SYNONYMS, normalise } from './words';

export { BLOCK_SYNONYMS, normalise };

/** The toolbox item kind of the search box (./toolbox.ts places it first). */
export const SEARCH_KIND = 'search';

/** At most this many blocks are shown. */
export const MAX_RESULTS = 40;

/** The Python editor's words for a block (`straight` for "move"), by block type; null until loaded. */
let pythonNames: ReadonlyMap<string, readonly string[]> | null = null;

/** Where the vocabulary lists names: the program's own names, then after `robot.`, `hub.` and so on. */
const PYTHON_CONTEXTS = [
  '',
  'robot',
  'hub',
  'hub.light',
  'hub.display',
  'hub.speaker',
  'hub.imu',
  'hub.buttons',
  'timer',
  'radio',
  'random',
  'math',
  'motor_a',
  'colour_sensor_d',
  'distance_sensor_e',
  'touch_sensor_f',
];

/** The Python names of each block type, from the vocabulary's `wordsAfter`. */
export function pythonNamesOf(
  wordsAfter: (path: string) => readonly { label: string; blockType: string }[],
): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const context of PYTHON_CONTEXTS) {
    for (const word of wordsAfter(context)) {
      if (!word.blockType) continue;
      const list = out.get(word.blockType) ?? [];
      if (!list.includes(word.label)) list.push(word.label);
      out.set(word.blockType, list);
    }
  }
  return out;
}

export function setPythonNames(names: ReadonlyMap<string, readonly string[]> | null): void {
  pythonNames = names;
}

/** One block the toolbox offers, with what it says and where it is. */
export interface SearchEntry {
  /** Its category's name, in the language shown. */
  readonly category: string;
  /** Its category's name in English, when another language is shown. */
  readonly englishCategory?: string;
  readonly item: FlyoutItem;
  /** The block's own words, as it shows them. */
  readonly text: string;
}

/**
 * The entries that match every word of `query`. A query word matches a word of the block (or of
 * its category, or one of its other words) that starts with it. Blocks whose own words match come
 * first; the toolbox's order is kept otherwise.
 */
export function matchEntries(query: string, entries: readonly SearchEntry[]): SearchEntry[] {
  const words = normalise(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const hits: { entry: SearchEntry; own: boolean; index: number }[] = [];
  const found = (word: string, list: readonly string[]) =>
    THAI.test(word)
      ? list.some((each) => each.includes(word))
      : list.some((each) => each.startsWith(word));
  entries.forEach((entry, index) => {
    const own = normalise(entry.text).split(' ');
    const type = String(entry.item.type);
    const other = normalise(
      `${entry.category} ${(BLOCK_SYNONYMS[type] ?? []).join(' ')} ${(pythonNames?.get(type) ?? []).join(' ')} ${otherWords(type, entry)}`,
    ).split(' ');
    const all = [...own, ...other];
    if (!words.every((word) => found(word, all))) return;
    hits.push({ entry, own: words.every((word) => found(word, own)), index });
  });
  hits.sort((a, b) => Number(b.own) - Number(a.own) || a.index - b.index);
  return hits.map((hit) => hit.entry);
}

const THAI = /[\u0E00-\u0E7F]/;

/** The English words of each block type in the Docs' "Every block", for a search in another language. */
let referenceWords: Map<string, string> | null = null;

/**
 * A block's words besides its own, in the language shown: none more in English; in another, that
 * language's other words for it, and its English ones (its category's English name, its words in
 * "Every block").
 */
function otherWords(type: string, entry: SearchEntry): string {
  const texts = blockTexts();
  if (!texts) return searchOnlyWords(type);
  if (!referenceWords) {
    referenceWords = new Map();
    for (const { block } of referenceEntries()) {
      const words = block.words.replace(/…/g, ' ');
      referenceWords.set(block.type, `${referenceWords.get(block.type) ?? ''} ${words}`);
    }
  }
  return [
    ...(texts.search[type] ?? []),
    entry.englishCategory ?? '',
    referenceWords.get(type) ?? '',
  ].join(' ');
}

/** Each block type's words in another language's "Every block", by its texts' table. */
const shownWords = new WeakMap<object, Map<string, string>>();

/**
 * A block's words in the site's language while the blocks are English in it (./language.ts,
 * `searchOnlyTexts`): that language's other words for it, and its own words as they read there,
 * so "เลี้ยว" still finds "turn".
 */
function searchOnlyWords(type: string): string {
  const texts = searchOnlyTexts();
  if (!texts) return '';
  let byType = shownWords.get(texts);
  if (!byType) {
    byType = new Map();
    for (const { block } of referenceEntries()) {
      const words = (texts.reference[entryId(block)] ?? '').replace(/…/g, ' ');
      byType.set(block.type, `${byType.get(block.type) ?? ''} ${words}`);
    }
    shownWords.set(texts, byType);
  }
  return [...(texts.search[type] ?? []), byType.get(type) ?? ''].join(' ');
}

/** What the search shows: each category's matches under its name, or a hint. */
export function searchFlyout(query: string, entries: readonly SearchEntry[]): FlyoutItem[] {
  const label = (text: string): FlyoutItem => ({ kind: 'label', text });
  if (!normalise(query)) return [label(blockText('Type a word: wait, turn, colour, motor, if…'))];
  const found = matchEntries(query, entries).slice(0, MAX_RESULTS);
  if (found.length === 0) {
    return [
      label(blockText('No block matches “{query}”. Try another word.', { query: query.trim() })),
    ];
  }
  const out: FlyoutItem[] = [];
  let category: string | null = null;
  // Group by category, keeping the order of the first match in each.
  const order = [...new Set(found.map((entry) => entry.category))];
  for (const name of order) {
    for (const entry of found) {
      if (entry.category !== name) continue;
      if (category !== name) {
        out.push(label(name));
        category = name;
      }
      out.push(entry.item);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// The blocks the toolbox offers now, and their words
// ---------------------------------------------------------------------------------------------

type ToolboxNode = {
  kind: string;
  name?: string;
  contents?: readonly ToolboxNode[];
  custom?: string;
};

const words = new Map<string, string>();
let scratch: Blockly.Workspace | null = null;

/**
 * A block's words as it shows them ("wait 1 seconds"), in the language shown, made once per block
 * and language in a hidden workspace.
 */
export function blockWords(item: FlyoutItem): string {
  const key = `${blockLocale()} ${JSON.stringify(item)}`;
  const known = words.get(key);
  if (known !== undefined) return known;
  let text = String(item.type ?? '');
  scratch ??= new Blockly.Workspace();
  const enabled = Blockly.Events.isEnabled();
  if (enabled) Blockly.Events.disable();
  try {
    const { kind: _kind, ...state } = item;
    void _kind;
    const block = Blockly.serialization.blocks.append(
      state as unknown as Blockly.serialization.blocks.State,
      scratch,
    );
    // Every block of a stack ("stop moving", then "wait 1 seconds").
    const parts: string[] = [];
    for (let each: Blockly.Block | null = block; each; each = each.getNextBlock()) {
      parts.push(each.toString());
    }
    text = parts.join(' ');
    block.dispose(false);
  } catch {
    // A block that needs its workspace (a variable, a function call): its type is enough.
  } finally {
    if (enabled) Blockly.Events.enable();
  }
  words.set(key, text);
  return text;
}

/** Every block in the toolbox's categories, each category's flyout made as it would open now. */
export function toolboxEntries(workspace: Blockly.WorkspaceSvg): SearchEntry[] {
  const out: SearchEntry[] = [];
  const walk = (nodes: readonly ToolboxNode[]) => {
    for (const node of nodes) {
      if (node.kind !== 'category' || !node.name) continue;
      let contents: readonly unknown[] = node.contents ?? [];
      if (node.custom) {
        const callback = workspace.getToolboxCategoryCallback(node.custom);
        try {
          contents = callback ? (callback(workspace) as unknown as readonly unknown[]) : [];
        } catch {
          contents = [];
        }
      }
      const blocks = contents.filter(
        (item): item is FlyoutItem => (item as FlyoutItem).kind === 'block',
      );
      const category = blockText(node.name);
      const english = category === node.name ? {} : { englishCategory: node.name };
      for (const item of blocks) {
        out.push({ category, ...english, item, text: blockWords(item) });
      }
      walk(contents.filter((item) => (item as ToolboxNode).kind === 'category') as ToolboxNode[]);
    }
  };
  walk(TOOLBOX.contents as readonly ToolboxNode[]);
  return out;
}

// ---------------------------------------------------------------------------------------------
// The search box in the toolbox
// ---------------------------------------------------------------------------------------------

/**
 * A toolbox category whose row is a text box. Typing selects it and fills its flyout with the
 * matches; Escape clears it. Keys typed in it stay in it (Blockly's own shortcuts do not see them).
 */
class SearchCategory extends Blockly.ToolboxCategory {
  #input: HTMLInputElement | null = null;
  #selected = false;

  protected override createDom_(): HTMLDivElement {
    const dom = super.createDom_();
    const input = document.createElement('input');
    input.type = 'search';
    input.placeholder = blockText('Search');
    input.className = 'mp-toolbox-search';
    input.setAttribute('aria-label', blockText('Search the blocks'));
    input.setAttribute('data-testid', 'block-search');
    input.addEventListener('input', () => this.#show());
    input.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        input.value = '';
        this.parentToolbox_.clearSelection();
      }
      // Down goes on to the categories, as in the rest of the toolbox: the box keeps its other keys,
      // so without this a keyboard never reached them (accessibility review 2026-12).
      if (event.key === 'ArrowDown' && !event.altKey && this.#toCategoryBelow()) {
        event.preventDefault();
      }
    });
    // A click in the box while the results are open must not close them.
    input.addEventListener('click', (event) => {
      if (this.#selected) event.stopPropagation();
    });
    this.rowContents_?.replaceChildren(input);
    // The row fits the box, and is never coloured as a selected category.
    this.rowDiv_?.classList.add('mp-toolbox-search-row');
    this.#input = input;
    return dom;
  }

  /** Selects and focuses the first category below the box; false when there is none. */
  #toCategoryBelow(): boolean {
    const toolbox = this.parentToolbox_ as unknown as Blockly.Toolbox;
    const items = toolbox.getToolboxItems().filter((item) => item.isSelectable());
    const next = items[items.indexOf(this) + 1];
    if (!next) return false;
    toolbox.setSelectedItem(next);
    Blockly.getFocusManager().focusNode(next as unknown as Blockly.IFocusableNode);
    return true;
  }

  /** No colour strip: the box is not a category of blocks. */
  protected override addColourBorder_(): void {}

  override getClickTarget(): Element {
    return this.#input ?? super.getClickTarget();
  }

  /**
   * Blockly 13 moves keyboard focus to the toolbox item a click selects. For this item that must be
   * the text box, or what a child types goes to the toolbox instead (seen 2026-11-08 on a Mac).
   */
  override getFocusableElement(): HTMLElement | SVGElement {
    return this.#input ?? super.getFocusableElement();
  }

  override setSelected(selected: boolean): void {
    super.setSelected(selected);
    if (this.rowDiv_) this.rowDiv_.style.backgroundColor = '';
    this.#selected = selected;
    if (!this.#input) return;
    if (selected) {
      this.#input.focus();
      this.#show(false);
    } else {
      this.#input.value = '';
    }
  }

  #show(refresh = true): void {
    const query = this.#input?.value ?? '';
    // The Python names, once: then the search runs again with them.
    if (pythonNames === null && !loadingNames) {
      loadingNames = import('./from-python/vocabulary')
        .then(({ wordsAfter }) => {
          pythonNames = pythonNamesOf((path) => wordsAfter(path));
          if (this.#selected && this.#input?.value) this.#show();
        })
        .catch(() => undefined);
    }
    const toolbox = this.parentToolbox_ as unknown as Blockly.Toolbox;
    const entries = normalise(query) ? toolboxEntries(this.workspace_) : [];
    this.updateFlyoutContents(
      searchFlyout(query, entries) as Blockly.utils.toolbox.FlyoutDefinition,
    );
    if (!this.#selected) toolbox.setSelectedItem(this);
    else if (refresh) toolbox.refreshSelection();
  }
}

let registered = false;
let loadingNames: Promise<void> | null = null;

export function registerSearchCategory(): void {
  if (registered) return;
  registered = true;
  Blockly.registry.register(Blockly.registry.Type.TOOLBOX_ITEM, SEARCH_KIND, SearchCategory, true);
}
