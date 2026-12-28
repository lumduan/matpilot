/**
 * The name a child gives a block of their own, or one of its inputs: any text, in any language
 * (docs/adr/0046-names-in-any-language.md). It is what the blocks show and what a saved program
 * keeps. The Python has a name of its own for it, worked out when the Python is made
 * (./function-names.ts), so a name here is never code.
 *
 * It imports nothing: the Learn maker uses it too, without the block editor.
 */

/** Marks that show as nothing, or turn the text around them, but for the two that join letters. */
const UNSEEN = /(?![\u200c\u200d])\p{Cf}|\p{Cs}/gu;
/** Those two and the marks that choose how a letter looks: by themselves they are no name. */
const NOTHING = /^[\s\u200c\u200d\ufe00-\ufe0f]*$/;

/**
 * `text` as a name: one line, single spaces, nothing that cannot be seen, and at most `maxLength`
 * letters. '' when nothing is left.
 */
export function cleanOwnName(text: string, maxLength: number): string {
  const line = text
    .normalize('NFC')
    .replace(UNSEEN, '')
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim();
  if (NOTHING.test(line)) return '';
  const letters = [...line];
  return letters.length > maxLength ? letters.slice(0, maxLength).join('').trim() : line;
}

/** Whether `text` is a name as it stands. */
export const isOwnName = (text: string, maxLength: number): boolean =>
  text !== '' && text === cleanOwnName(text, maxLength);
