/**
 * What the child found with the thinking helper, in the child's own voice, for the text they can
 * take to an AI app of their own (../ask-ai/prompt.ts; the maintainer's ask of 2026-12-28: a child
 * often sees where it goes wrong and cannot put it into words).
 *
 * **Nothing new is in it.** It is made from the conversation alone (./talk.ts): the block the child
 * named, the block they looked at and what they said was there, the thing they were asked to think
 * about, and that the helper did not know. So it holds what is on the child's screen already, and a
 * found value cannot be in it, as in the conversation itself (tell.test.ts).
 *
 * The words are the site's (`coach.tell.*`). The page puts them in the box for the child's own
 * thinking, to read and to change until they say what the child means.
 */
import type { WordKey, Words } from '../../i18n/words';
import type { LookAnswer } from './look';
import type { NamedBlock, Talk } from './talk';

/** What the child said is there, as a sentence of their own; a place is a slot of one. */
const SEEN: Readonly<Record<LookAnswer, { readonly key: WordKey } | { readonly where: WordKey }>> =
  {
    ahead: { where: 'coach.tell.where.ahead' },
    left: { where: 'coach.tell.where.left' },
    right: { where: 'coach.tell.where.right' },
    behind: { where: 'coach.tell.where.behind' },
    here: { where: 'coach.tell.where.here' },
    short: { key: 'coach.tell.short' },
    level: { key: 'coach.tell.level' },
    past: { key: 'coach.tell.past' },
  };
const isLook = (key: string): key is LookAnswer => key in SEEN;

/** A block's words, at most: a long question in a block would push the rest out of the box. */
const LONGEST_BLOCK = 60;

/** The child has answered the first question: there is something to tell. */
export const canTell = (now: Talk): boolean => now.answer !== undefined;

/** The conversation as the child would tell it, a sentence a line; '' before the first answer. */
export function toldOf(now: Talk, words: Words, blocks: readonly NamedBlock[]): string {
  if (!canTell(now)) return '';
  const named = (id: string) => {
    const at = blocks.findIndex((block) => block.id === id);
    const block = blocks[at]?.words ?? '';
    return {
      n: at + 1,
      block: block.length > LONGEST_BLOCK ? `${block.slice(0, LONGEST_BLOCK - 1)}…` : block,
    };
  };
  const { answer, place, lines } = now;
  const has = (key: string) => lines.some((line) => line.key === key);
  const seen = lines.findLast((line) => line.by === 'child' && isLook(line.key));
  const heard = place && has(`idea.${place.idea}`);
  const out = [
    answer ? words('coach.tell.mine', named(answer)) : words('coach.tell.unsure'),
    ...(place && place.blockId !== answer
      ? [words('coach.tell.looked', named(place.blockId))]
      : []),
  ];
  if (place && seen && isLook(seen.key)) {
    const said = SEEN[seen.key];
    out.push(
      'key' in said
        ? words(said.key)
        : words(place.moment.when === 'before' ? 'coach.tell.before' : 'coach.tell.after', {
            where: words(said.where),
          }),
    );
  }
  if (heard) out.push(words('coach.tell.heard', { idea: words(`coach.tell.idea.${place.idea}`) }));
  if (['lost', 'lostTwo', 'lostOne', 'lostRound'].some(has)) out.push(words('coach.tell.lost'));
  if (has('differ')) out.push(words('coach.tell.differ'));
  // Not once they said they know: then the words are theirs already.
  if (!has('got')) out.push(words('coach.tell.still'));
  return out.join('\n');
}
