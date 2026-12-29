/**
 * A sentence to press for a child who saw that something went wrong and has no words for it (after
 * the maintainer's ask of 2026-12-28), in Ask your own AI's "You first" box on every level, with the
 * thinking helper or without. Each only says what can be seen on the mat, never why; the page
 * cannot tell whether it is so, and does not say so. The words are `askAi.saw.*`.
 */
import { MAX_THOUGHT_LENGTH } from './prompt';

export const SAW = ['short', 'past', 'wrongWay', 'nothing', 'lost'] as const;
export type Saw = (typeof SAW)[number];

/** The sentence is in the learner's thinking: its button is pressed in. */
export const saysIt = (thought: string, sentence: string): boolean => thought.includes(sentence);

/**
 * The learner's thinking with the sentence in it, before what they wrote themselves was finished
 * or after; without it when it was there already. Their own words are never touched, and a
 * sentence that has no room changes nothing.
 */
export function sayIt(thought: string, sentence: string): string {
  if (saysIt(thought, sentence)) {
    return thought
      .replace(sentence, '')
      .replace(/\n{2,}/g, '\n')
      .replace(/^\n|\n$/g, '');
  }
  const next = thought.trim() === '' ? sentence : `${thought.trimEnd()}\n${sentence}`;
  return next.length > MAX_THOUGHT_LENGTH ? thought : next;
}
