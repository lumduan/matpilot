import { describe, expect, it } from 'vitest';
import { wordsFor } from '../../i18n/words';
import { MAX_THOUGHT_LENGTH } from '../ask-ai/prompt';
import { REACHES, SIDES, type LookAnswer } from './look';
import { IDEAS, type Place } from './search';
import { openTalk, talk, type NamedBlock, type Talk, type TalkEvent } from './talk';
import { canTell, toldOf } from './tell';

const blocks: readonly NamedBlock[] = [
  { id: 'a', words: 'move ↑ for 300 mm' },
  { id: 'b', words: 'turn right 90°' },
  { id: 'c', words: 'move ↑ for 200 mm' },
];
const place = (blockId: string, idea: Place['idea'], when: 'before' | 'after'): Place => ({
  blockId,
  idea,
  moment: { timeMs: 100, when },
});
const go = (...events: readonly TalkEvent[]): Talk =>
  events.reduce(talk, openTalk(blocks.map((block) => block.id)));
const answer = (block: string | null): TalkEvent => ({ do: 'answer', block });
const more: TalkEvent = { do: 'more' };
const searched: TalkEvent = { do: 'searched' };
const en = wordsFor('en', true);
const locales = ['en', 'th'] as const;

describe('what the child takes to their own AI (ADR 0039, 2026-12-28)', () => {
  it('has nothing to tell before the first answer', () => {
    expect(canTell(go())).toBe(false);
    expect(toldOf(go(), en, blocks)).toBe('');
  });

  it('tells the block, what was there and the thing to think about, as the child', () => {
    const now = go(
      answer('b'),
      { do: 'found', place: place('b', 'turn', 'after') },
      { do: 'look', answer: 'right', fair: ['right'] },
      more,
    );
    const text = toldOf(now, en, blocks);
    expect(text.split('\n').slice(0, 2)).toEqual([
      'I think the robot stops doing what I had in mind from block 2 (turn right 90°).',
      'Just after that block, the next place to reach was on the robot’s right.',
    ]);
    expect(text).toContain(
      'The page’s helper asked me to think about the robot’s own left and right.',
    );
    expect(text.endsWith('Please help me to say it.')).toBe(true);
  });

  it('names the block the two looked at when it is another one', () => {
    const now = go(answer('c'), { do: 'found', place: place('b', 'angle', 'before') }, searched);
    const text = toldOf(now, en, blocks);
    expect(text).toContain('from block 3 (move ↑ for 200 mm)');
    expect(text).toContain('Then I looked at the robot at block 2 (turn right 90°).');
  });

  it('says so when the child is not sure, and when the helper does not know', () => {
    const text = toldOf(go(answer(null), searched), en, blocks);
    expect(text).toContain('I am not sure from which block');
    expect(text).toContain('did not find it');
  });

  it('says so whatever smaller piece the helper named', () => {
    for (const kind of ['two', 'one', 'round'] as const) {
      const open = openTalk(
        blocks.map((block) => block.id),
        { kind, block: 'a' },
      );
      const lost = [answer(null), searched].reduce(talk, open);
      expect(lost.lines.at(-1)?.key).toMatch(/^lost./);
      expect(toldOf(lost, en, blocks)).toContain('did not find it');
    }
  });

  it('does not say the child has no words once they said they know', () => {
    const now = go(
      answer('b'),
      { do: 'found', place: place('b', 'turn', 'after') },
      { do: 'look', answer: 'right', fair: ['right'] },
      { do: 'got' },
    );
    expect(toldOf(now, en, blocks)).not.toContain('cannot put it into words');
  });

  it.each(locales)(
    'has only what was said already, whatever was found and answered: %s',
    (name) => {
      const words = wordsFor(name, true);
      // A thing found that no sentence may hold.
      const secret = '424242';
      let longest = 0;
      for (const idea of IDEAS) {
        for (const when of ['before', 'after'] as const) {
          for (const said of [...SIDES, ...REACHES] as readonly LookAnswer[]) {
            for (const mine of ['a', 'c', null]) {
              const found = { ...place('b', idea, when), found: secret } as Place;
              for (const rest of [[], [more], [more, more], [more, { do: 'differ' }]] as const) {
                const now = go(
                  answer(mine),
                  { do: 'found', place: found },
                  searched,
                  { do: 'look', answer: said, fair: [said] },
                  ...(rest as readonly TalkEvent[]),
                );
                const text = toldOf(now, words, blocks);
                longest = Math.max(longest, text.length);
                expect(text).not.toMatch(/\{[a-z]+\}|undefined|coach\.|424242/);
                // The only numbers are the blocks' own and their places in the program.
                const bare = blocks.reduce((left, block) => left.replaceAll(block.words, ''), text);
                expect(bare.match(/\d+/g)?.every((n) => Number(n) <= blocks.length) ?? true).toBe(
                  true,
                );
                const asked = now.lines.some((line) => line.key === `idea.${idea}`);
                expect(text.includes(words(`coach.tell.idea.${idea}`))).toBe(asked);
              }
            }
          }
        }
      }
      expect(longest).toBeGreaterThan(200);
      expect(longest).toBeLessThanOrEqual(MAX_THOUGHT_LENGTH);
    },
  );

  it.each(locales)('fits the box with the longest idea and the longest blocks: %s', (name) => {
    const words = wordsFor(name, true);
    const long = blocks.map((block) => ({ ...block, words: 'x'.repeat(200) }));
    const idea = [...IDEAS].sort(
      (a, b) => words(`coach.tell.idea.${b}`).length - words(`coach.tell.idea.${a}`).length,
    )[0]!;
    const now = go(
      answer('a'),
      { do: 'found', place: place('b', idea, 'after') },
      searched,
      { do: 'look', answer: 'here', fair: ['here'] },
      more,
      { do: 'differ' },
    );
    expect(toldOf(now, words, long).length).toBeLessThanOrEqual(MAX_THOUGHT_LENGTH);
  });
});
