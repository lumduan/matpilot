/**
 * The letters the hub's 5×5 lights can show, said on the blocks that write on them: "write" and
 * "hub display text", both `hub.display.text()`.
 *
 * The firmware has a picture for the characters 32 to 126 only: English letters, digits, the
 * usual signs and the space. Any other stops the program with "ValueError: Invalid argument", and
 * only when its turn comes: the letters before it are shown first (cited in ./pybricks.ts). So a
 * child who writes Thai sees the robot stop in the middle of the program. The letters typed into
 * the block are known before the run, so the block says it then.
 *
 * It is a warning and does not stop Run (ADR 0025, D3): the block may be in a place the program
 * never comes to, and a run on the mat shows the same stop at the same moment (../sim/pybricks.ts).
 * What a variable, a sensor or a message will hold is not known beforehand: that is the run's.
 */
import type * as Blockly from 'blockly/core';
import { blockWarning } from './generator-context';
import { blockText } from './language';

/** Only characters the lights can show: 32 (a space) to 126 (~). */
const SHOWN = /^[ -~]*$/;

/** Nothing to see: a space of another kind, or a character that only steers the text. */
const HIDDEN = /^[\p{C}\p{Z}]*$/u;

/** At most this many letters are named in the warning. */
const MOST_NAMED = 3;

/** The letters as a reader counts them: a Thai vowel or tone mark goes with its letter. */
const lettersOf = (text: string): string[] =>
  'Segmenter' in Intl
    ? Array.from(
        new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text),
        (each) => each.segment,
      )
    : Array.from(text);

/** The letters of a text that the hub's lights cannot show, each once, in the text's order. */
export function lettersNotShown(text: string): string[] {
  if (SHOWN.test(text)) return [];
  return [...new Set(lettersOf(text).filter((letter) => !SHOWN.test(letter)))];
}

/** The texts typed into a value, also in the parts of "create text with". */
function typedTexts(value: Blockly.Block | null | undefined): string[] {
  if (!value?.isEnabled()) return [];
  if (value.type === 'text') return [String(value.getFieldValue('TEXT') ?? '')];
  if (value.type !== 'text_join') return [];
  return value.inputList.flatMap((input) => typedTexts(input.connection?.targetBlock()));
}

/** Says on a block that writes its TEXT on the hub's lights which typed letters they cannot show. */
export function warnOfLetters(block: Blockly.Block): void {
  const typed = typedTexts(block.getInputTargetBlock('TEXT'));
  const letters = [...new Set(typed.flatMap(lettersNotShown))];
  if (letters.length === 0) return;
  const seen = letters.filter((letter) => !HIDDEN.test(letter));
  const named = seen.slice(0, MOST_NAMED).map((letter) => `“${letter}”`);
  if (seen.length > MOST_NAMED) named.push('…');
  blockWarning(
    block,
    blockText(
      'The hub’s lights can’t show {letters}, so the program would stop here. Use A to Z, 0 to 9 or signs such as ! and ?, or show a picture.',
      { letters: named.join(' ') || blockText('a hidden letter') },
    ),
  );
}
