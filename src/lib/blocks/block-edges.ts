/**
 * Making the copy of a program that says which lines of its Python each block made (ADR 0045):
 * the generator runs once more with a comment line put before and after the Python of every
 * statement block that makes any, `#<n` and `#>n`, which ./block-lines.ts reads and takes out.
 * ./generator.ts makes the copy (`blockLinesOf`); it is never shown, saved, run or sent to a hub.
 *
 * Why not the marked copy of Step by step (./step-marks.ts, ADR 0028)? It says where a block's
 * code starts, for a run to stop there, not where it ends: after the last block of a "when …"
 * come the hat's own lines at the same indent, a block's comment stands before its marker, and
 * "break" carries its loop's marker too. Here both ends are put where Blockly joins a block's
 * Python to the next one's, so nothing has to be worked out from the text.
 *
 * Blockly's generator, cited at blockly 13.5.0 (`core/generator.ts`,
 * `generators/python/python_generator.ts`): `blockToCode` gives every block's code to `scrub_`,
 * which puts the block's comment before it and the next block's code after it. ./generator.ts has
 * its own `scrub_`; while the copy is made, this module's stands in its place, and is taken away
 * in `finally` (`pythonGenerator` is one shared object). The lines carry a number from a table
 * kept here, never a block's id, which a crafted file chooses.
 */
import type * as Blockly from 'blockly/core';
import { pythonGenerator } from 'blockly/python';
import { blockKey, closeLine, openLine, type BlockPlace } from './block-lines';
import type { ProgramTab } from './tabs';

interface Copying {
  readonly tabs: readonly ProgramTab[];
  readonly numbers: Map<string, number>;
  readonly places: BlockPlace[];
  readonly values: Map<string, string>;
}

let copying: Copying | null = null;

const placeOf = (state: Copying, block: Blockly.Block): BlockPlace => ({
  tabId: state.tabs.find((tab) => tab.workspace === block.workspace)?.id ?? '',
  blockId: block.id,
});

function numberOf(state: Copying, place: BlockPlace): number {
  const key = blockKey(place);
  let n = state.numbers.get(key);
  if (n === undefined) {
    n = state.places.length;
    state.numbers.set(key, n);
    state.places.push(place);
  }
  return n;
}

/**
 * `lines` with the comment lines of these blocks around them, the outermost first, where
 * ./generator.ts writes a block's lines itself: the hats, Config and Setup. Just `lines` when no
 * such copy is being made, or a block is not there.
 */
export function madeBy(
  blocks: readonly (Blockly.Block | null | undefined)[],
  lines: readonly string[],
): readonly string[] {
  const state = copying;
  if (!state || lines.length === 0) return lines;
  return blocks.reduceRight<readonly string[]>((inside, block) => {
    if (!block) return inside;
    const n = numberOf(state, placeOf(state, block));
    return [openLine(n), ...inside, closeLine(n)];
  }, lines);
}

type Scrub = (
  this: typeof pythonGenerator,
  block: Blockly.Block,
  code: string,
  thisOnly?: boolean,
) => string;

/** Runs `make` (a whole generation) with the comment lines on; gives what they stand for. */
export function withBlockEdges<T>(
  tabs: readonly ProgramTab[],
  make: () => T,
): {
  readonly made: T;
  readonly places: readonly BlockPlace[];
  readonly values: ReadonlyMap<string, string>;
} {
  const g = pythonGenerator as unknown as { scrub_: Scrub };
  const saved = Object.getOwnPropertyDescriptor(g, 'scrub_');
  const scrub = g.scrub_;
  const state: Copying = { tabs, numbers: new Map(), places: [], values: new Map() };
  copying = state;
  const edged: Scrub = function (block, code, thisOnly = false) {
    if (block.outputConnection) {
      state.values.set(blockKey(placeOf(state, block)), code);
      return scrub.call(this, block, code, thisOnly);
    }
    // The block's own Python with its comment, then the next block's, as `scrub_` joins them.
    const own = scrub.call(this, block, code, true);
    const next = thisOnly ? null : (block.nextConnection?.targetBlock() ?? null);
    const rest = next ? (this.blockToCode(next) as string) : '';
    if (own === '') return rest;
    const n = numberOf(state, placeOf(state, block));
    return `${openLine(n)}\n${own}${closeLine(n)}\n${rest}`;
  };
  try {
    g.scrub_ = edged;
    return { made: make(), places: state.places, values: state.values };
  } finally {
    copying = null;
    if (saved) Object.defineProperty(g, 'scrub_', saved);
    else Reflect.deleteProperty(g, 'scrub_');
  }
}
