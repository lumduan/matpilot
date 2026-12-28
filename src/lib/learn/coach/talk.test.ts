import { describe, expect, it } from 'vitest';
import { EN } from '../../i18n/en';
import { TH } from '../../i18n/th';
import { slotsOf, wordsFor } from '../../i18n/words';
import type { LookAnswer } from './look';
import { IDEAS, type Place } from './search';
import {
  ANSWERS,
  LINES,
  choicesOf,
  fill,
  openTalk,
  talk,
  type Line,
  type Talk,
  type TalkEvent,
} from './talk';
import { leaksIn } from './test-coach';

const place = (blockId: string, idea: Place['idea'] = 'turn'): Place => ({
  blockId,
  idea,
  moment: { timeMs: 100, when: 'before' },
});
const two = { kind: 'two', block: 'b' } as const;
const go = (events: readonly TalkEvent[], from: Talk = openTalk(['a', 'b', 'c'], two)) =>
  events.reduce(talk, from);
const keys = (now: Talk) => now.lines.map((line) => line.key);
const answer = (block: string | null): TalkEvent => ({ do: 'answer', block });
const found = (...at: Place[]): TalkEvent[] => at.map((each) => ({ do: 'found', place: each }));
const searched: TalkEvent = { do: 'searched' };
const look = (said: LookAnswer, ...fair: LookAnswer[]): TalkEvent => ({
  do: 'look',
  answer: said,
  fair,
});

describe('what the thinking helper can say (ADR 0039)', () => {
  const said = (table: object) =>
    Object.keys(table)
      .filter((key) => key.startsWith('coach.say.'))
      .map((key) => key.slice('coach.say.'.length))
      .sort();

  it('is one fixed list, in both languages', () => {
    expect(said(EN)).toEqual([...LINES].sort());
    expect(said(TH)).toEqual([...LINES].sort());
    for (const idea of IDEAS) {
      expect(LINES).toContain(`idea.${idea}`);
      expect(LINES).toContain(`like.${idea}`);
    }
  });

  it('has room for a block’s number and words, and for nothing else', () => {
    for (const [name, table] of [
      ['en', EN],
      ['th', TH],
    ] as const) {
      for (const key of LINES) {
        const text = table[`coach.say.${key}`];
        for (const slot of slotsOf(text)) expect(['n', 'block'], `${name} ${key}`).toContain(slot);
        // A number in the sentence itself could be read as the one to type.
        expect(text, `${name} ${key}`).not.toMatch(/[0-9๐-๙]/);
      }
      for (const key of ANSWERS) {
        const text = table[`coach.answer.${key}`];
        expect(slotsOf(text), `${name} ${key}`).toEqual(key === 'block' ? ['n', 'block'] : []);
      }
    }
  });

  it('would fail the leak test with a slot of another kind, a found value or a changed block', () => {
    const blocks = [{ id: 'a', words: 'turn right 90°', depth: 0 }];
    const secret = { numbers: [-45], words: ['turn left 45°'] };
    const line: Line = { by: 'helper', key: 'other', block: 'a' };
    const leaks = (text: string, each: Line = line) => leaksIn(each, text, blocks, secret);
    expect(leaks('Look at block 1 first.')).toEqual([]);
    expect(leaks('Block 1: turn right 90°')).toEqual([]);
    expect(leaks('Look at block 1 first.', { ...line, value: 45 } as Line)).toEqual([
      'it has a part of another kind: value',
    ]);
    expect(leaks('Look at block 1 first.', { ...line, block: 'x' })).not.toEqual([]);
    expect(leaks('Try 45 in block 1.')).toContain('it holds the number -45, which passes');
    expect(leaks('Block 1: turn left 45°')).toContain('it holds the changed block: turn left 45°');
    expect(leaks('Look at block {n}.')).toEqual(['it has an empty slot']);
  });

  it('names a block by its place in the program and its words now', () => {
    const blocks = [
      { id: 'a', words: 'turn right 90°', depth: 0 },
      { id: 'b', words: 'move forward for 100 mm', depth: 0 },
    ];
    const line: Line = { by: 'child', key: 'block', block: 'b' };
    expect(fill(line, wordsFor('en', true), blocks)).toBe('Block 2: move forward for 100 mm');
    expect(fill(line, wordsFor('th', true), blocks)).toBe('บล็อกที่ 2: move forward for 100 mm');
  });
});

describe('the conversation', () => {
  it('asks first, and points at nothing until the child has answered', () => {
    const asked = go([...found(place('b')), searched]);
    expect(keys(asked)).toEqual(['first']);
    expect(asked.place).toBeNull();
    expect(choicesOf(asked)).toEqual({ blocks: true, look: [], on: [] });
    // Nothing else can be pressed yet, and there is no way past the question.
    for (const way of ['more', 'differ', 'got'] as const)
      expect(talk(asked, { do: way })).toBe(asked);
  });

  it('goes four steps, and there is no fifth', () => {
    let now = go([...found(place('b')), searched, answer('b')]);
    expect(keys(now)).toEqual(['first', 'block', 'same', 'sideBefore']);
    expect(now.lines.at(-1)).toEqual({ by: 'helper', key: 'sideBefore', block: 'b' });
    now = go([look('left', 'left')], now);
    expect(keys(now).slice(-2)).toEqual(['left', 'yes']);
    now = go([{ do: 'more' }], now);
    expect(keys(now).slice(-2)).toEqual(['more', 'idea.turn']);
    now = go([{ do: 'more' }], now);
    expect(keys(now).slice(-3)).toEqual(['more', 'like.turn', 'end']);
    expect(choicesOf(now).on).toEqual(['differ']);
    expect(talk(now, { do: 'more' })).toBe(now);
    expect(talk(now, look('left', 'left'))).toBe(now);
  });

  it('looks again when the child saw something else, and lets them go on', () => {
    let now = go([...found(place('b')), searched, answer('b')]);
    // Not before the child has looked.
    expect(choicesOf(now).on).toEqual(['differ']);
    expect(talk(now, { do: 'more' })).toBe(now);
    now = go([look('right', 'left')], now);
    expect(keys(now).at(-1)).toBe('lookSide');
    expect(choicesOf(now)).toMatchObject({ on: ['more', 'differ'] });
    expect(choicesOf(now).look).toContain('left');
    expect(keys(go([{ do: 'more' }], now)).at(-1)).toBe('idea.turn');
    const done = { ...place('b', 'distance'), moment: { timeMs: 9, when: 'after' as const } };
    const far = go([...found(done), searched, answer('b')]);
    expect(keys(far).at(-1)).toBe('reach');
    expect(keys(go([look('past', 'short')], far)).at(-1)).toBe('lookReach');
  });

  it('lets the child see it differently at every step after the first', () => {
    let now = go([...found(place('b')), searched, answer(null)]);
    for (const event of [look('left', 'left'), { do: 'more' }, { do: 'more' }] as TalkEvent[]) {
      expect(choicesOf(now).on).toContain('differ');
      const apart = talk(now, { do: 'differ' });
      expect(keys(apart).slice(-2)).toEqual(['differ', 'free']);
      expect(apart.stage).toBe('over');
      now = talk(now, event);
    }
    expect(choicesOf(now).on).toContain('differ');
  });

  describe('points at (the ADR’s table)', () => {
    const at = (...events: TalkEvent[]) => {
      const now = go(events);
      return [now.place?.blockId ?? null, keys(now)[2]];
    };
    it('the one place there is', () => {
      expect(at(answer('c'), ...found(place('b')), searched)[0]).toBe('b');
      expect(at(...found(place('b')), searched, answer('c'))).toEqual(['b', 'other']);
    });
    it('the child’s, when it is one of several', () => {
      expect(at(...found(place('a'), place('c')), searched, answer('c'))).toEqual(['c', 'same']);
      // At once, without waiting for the rest of the search.
      expect(at(...found(place('a'), place('c')), answer('c'))).toEqual(['c', 'same']);
    });
    it('the first in the program, when the child’s is not among them', () => {
      expect(at(...found(place('c'), place('a')), searched, answer('b'))).toEqual(['a', 'other']);
      expect(at(...found(place('c'), place('a')), searched, answer(null))).toEqual([
        'a',
        'together',
      ]);
    });
    it('nothing, when it found nothing: it says so, with a smaller piece to look at', () => {
      const some = go([answer('b'), searched]);
      expect(keys(some).at(-1)).toBe('lostTwo');
      expect(some).toMatchObject({ stage: 'over', place: null, piece: 'b' });
      const one = go([searched, answer(null)], openTalk(['a', 'b'], { kind: 'one', block: 'a' }));
      expect(keys(one).at(-1)).toBe('lostOne');
      expect(one.piece).toBe('a');
      const loop = go([searched, answer(null)], openTalk(['a'], { kind: 'round', block: 'a' }));
      expect(loop.lines.at(-1)).toEqual({ by: 'helper', key: 'lostRound', block: 'a' });
      expect(loop.piece).toBe('a');
      const none = go([searched, answer(null)], openTalk(['a'], null));
      expect(keys(none).at(-1)).toBe('lost');
      expect(none.piece).toBeNull();
    });
  });

  it('says that it is still trying, when the child is faster than the search', () => {
    const now = go([answer('b'), ...found(place('a'))]);
    expect(keys(now)).toEqual(['first', 'block', 'trying']);
    expect(now.stage).toBe('wait');
    expect(keys(talk(now, searched)).slice(-2)).toEqual(['other', 'sideBefore']);
  });

  it('asks from after the block when that is the moment to look at', () => {
    const after = { ...place('b', 'missing'), moment: { timeMs: 5, when: 'after' as const } };
    expect(keys(go([...found(after), searched, answer('b')])).at(-1)).toBe('sideAfter');
    const loop = { ...after, idea: 'times' as const };
    expect(keys(go([...found(loop), searched, answer('b')])).at(-1)).toBe('sideAfter');
  });

  it('says that the block was still going, when the run ended first', () => {
    const still = { ...place('b', 'sees'), moment: { timeMs: 5, when: 'during' as const } };
    const now = go([...found(still), searched, answer('b')]);
    expect(keys(now).at(-1)).toBe('reachStill');
    expect(choicesOf(now).look).toEqual(['short', 'level', 'past']);
  });

  it('stops when the child changes the program or knows what to do', () => {
    const now = go([...found(place('b')), searched, answer('b'), look('left', 'left')]);
    expect(keys(talk(now, { do: 'got' })).slice(-2)).toEqual(['got', 'yours']);
    expect(keys(talk(now, { do: 'changed' })).at(-1)).toBe('changed');
    expect(talk(openTalk(['a'], null), { do: 'changed' }).stage).toBe('over');
    // At the end it has said all of it already.
    const end = go([{ do: 'more' }, { do: 'more' }], now);
    expect(talk(end, { do: 'changed' })).toEqual({ ...end, stage: 'over' });
    const over = talk(now, { do: 'got' });
    for (const event of [searched, answer('a'), { do: 'more' }, { do: 'changed' }] as TalkEvent[]) {
      expect(talk(over, event)).toBe(over);
    }
  });
});
