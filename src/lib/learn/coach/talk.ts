/**
 * What the thinking helper says (ADR 0039): four steps, each a sentence from one fixed list, and
 * nothing after them. The words are in the site's tables (src/lib/i18n/en.ts, th.ts: `coach.*`).
 *
 * **A sentence can hold a block, and nothing else.** A line is a key of the list and at most one
 * block's id, from which `fill` makes that block's number and the words it shows now. There is no
 * way to hand it a number that the search found, or any other text (talk.test.ts).
 *
 * It is a plain function of what happened (`talk`), so a test can walk every way through it.
 */
import type { Words } from '../../i18n/words';
import type { Smaller } from './blocks';
import { REACHES, SIDES, questionOf, type LookAnswer } from './look';
import type { Idea, Place } from './search';

/** Everything it can say. Each is `coach.say.<key>` in both tables. */
export const LINES = [
  // 1. Ask first.
  'first',
  'trying',
  // 2. Point: what it makes of the child's answer, then a question about that moment.
  'same',
  'other',
  'together',
  'sideBefore',
  'sideAfter',
  'reach',
  'reachStill',
  'yes',
  'lookSide',
  'lookReach',
  // 3. One idea, in general words.
  'idea.turn',
  'idea.angle',
  'idea.direction',
  'idea.distance',
  'idea.order',
  'idea.choice',
  'idea.extra',
  'idea.missing',
  'idea.times',
  'idea.inside',
  'idea.sees',
  'idea.limit',
  'idea.ways',
  'idea.value',
  'idea.time',
  'idea.speed',
  'idea.place',
  // 4. The same idea somewhere else in life, and the end.
  'like.turn',
  'like.angle',
  'like.direction',
  'like.distance',
  'like.order',
  'like.choice',
  'like.extra',
  'like.missing',
  'like.times',
  'like.inside',
  'like.sees',
  'like.limit',
  'like.ways',
  'like.value',
  'like.time',
  'like.speed',
  'like.place',
  'end',
  // It does not know: a smaller piece to look at.
  'lost',
  'lostTwo',
  'lostOne',
  'lostRound',
  // The child goes on alone.
  'free',
  'yours',
  'changed',
] as const;
export type LineKey = (typeof LINES)[number];

/** What a child's answer reads as, in the conversation. Each is `coach.answer.<key>`. */
export const ANSWERS = [
  'block',
  'unsure',
  'ahead',
  'left',
  'right',
  'behind',
  'here',
  'short',
  'level',
  'past',
  'more',
  'differ',
  'got',
] as const;
export type AnswerKey = (typeof ANSWERS)[number];

/** One line of the conversation; `block` is the only thing it can be about. */
export type Line =
  | { readonly by: 'helper'; readonly key: LineKey; readonly block?: string }
  | { readonly by: 'child'; readonly key: AnswerKey; readonly block?: string };

/**
 * `ask`: which block, the child thinks. `wait`: the child has answered, the search has not.
 * `look`: the question about the moment. `seen`: the child has looked. `idea`: the idea is named.
 * `end`: the example is given, and there is no step after it. `over`: nothing more is said.
 */
export type Stage = 'ask' | 'wait' | 'look' | 'seen' | 'idea' | 'end' | 'over';

export interface Talk {
  readonly stage: Stage;
  readonly lines: readonly Line[];
  /** The program's blocks, from the top: a block's number is its place here. */
  readonly order: readonly string[];
  /** The block the child named, `null` for not sure; `undefined` before an answer. */
  readonly answer?: string | null;
  /** What the search has found so far, and whether it has ended. */
  readonly found: readonly Place[];
  readonly searched: boolean;
  /** The place being looked at, and whether the child has said what is there. */
  readonly place: Place | null;
  readonly looked: boolean;
  /** The smaller piece to look at when it finds nothing (./blocks.ts), known from the start. */
  readonly smaller: Smaller | null;
  /** It found nothing: that piece's block, to look at once the robot has done it. */
  readonly piece: string | null;
}

export type TalkEvent =
  | { readonly do: 'answer'; readonly block: string | null }
  | { readonly do: 'found'; readonly place: Place }
  | { readonly do: 'searched' }
  | { readonly do: 'look'; readonly answer: LookAnswer; readonly fair: readonly LookAnswer[] }
  | { readonly do: 'more' | 'differ' | 'got' | 'changed' };

/** Step 1: it asks first. `order` is the program's blocks, from the top (./blocks.ts). */
export const openTalk = (order: readonly string[], smaller: Smaller | null = null): Talk => ({
  stage: 'ask',
  lines: [{ by: 'helper', key: 'first' }],
  order,
  found: [],
  searched: false,
  place: null,
  looked: false,
  smaller,
  piece: null,
});

const helper = (key: LineKey, block?: string): Line => ({
  by: 'helper',
  key,
  ...(block === undefined ? {} : { block }),
});
const child = (key: AnswerKey, block?: string): Line => ({
  by: 'child',
  key,
  ...(block === undefined ? {} : { block }),
});
const add = (was: Talk, change: Partial<Talk>, ...lines: Line[]): Talk => ({
  ...was,
  ...change,
  lines: [...was.lines, ...lines],
});

/** The question about a place, as its sentence. */
const questionLine = (place: Place): LineKey =>
  questionOf(place) === 'reach'
    ? place.moment.when === 'during'
      ? 'reachStill'
      : 'reach'
    : place.moment.when === 'before'
      ? 'sideBefore'
      : 'sideAfter';

/**
 * Which place to point at (the ADR's table): the child's own when a change there passes, else the
 * first one in the program; `undefined` while the search may still find the child's.
 */
export function choosePlace(was: Talk): Place | null | undefined {
  if (was.answer === undefined) return undefined;
  const mine = was.found.find((place) => place.blockId === was.answer);
  if (mine) return mine;
  if (!was.searched) return undefined;
  const at = (place: Place) => was.order.indexOf(place.blockId);
  return [...was.found].sort((a, b) => at(a) - at(b))[0] ?? null;
}

/** Points at a place when there is one to point at, or says that it does not know. */
function pointed(was: Talk): Talk {
  const place = choosePlace(was);
  if (place === undefined) return was;
  if (place === null) {
    const { smaller } = was;
    return add(
      was,
      { stage: 'over', piece: smaller?.block ?? null },
      smaller?.kind === 'round'
        ? helper('lostRound', smaller.block)
        : helper(smaller ? (smaller.kind === 'two' ? 'lostTwo' : 'lostOne') : 'lost'),
    );
  }
  const { blockId } = place;
  return add(
    was,
    { stage: 'look', place },
    was.answer === null
      ? helper('together')
      : was.answer === blockId
        ? helper('same')
        : helper('other', blockId),
    helper(questionLine(place), blockId),
  );
}

/** The conversation after something happened. What makes no sense at a stage changes nothing. */
export function talk(was: Talk, event: TalkEvent): Talk {
  if (was.stage === 'over') return was;
  switch (event.do) {
    case 'answer': {
      if (was.stage !== 'ask') return was;
      const said = event.block === null ? child('unsure') : child('block', event.block);
      const asked = add(was, { stage: 'wait', answer: event.block }, said);
      const next = pointed(asked);
      return next === asked ? add(asked, {}, helper('trying')) : next;
    }
    case 'found': {
      if (was.stage !== 'ask' && was.stage !== 'wait') return was;
      const next = { ...was, found: [...was.found, event.place] };
      return was.stage === 'wait' ? pointed(next) : next;
    }
    case 'searched': {
      if (was.stage !== 'ask' && was.stage !== 'wait') return was;
      const next = { ...was, searched: true };
      return was.stage === 'wait' ? pointed(next) : next;
    }
    case 'look': {
      if (was.stage !== 'look' || !was.place) return was;
      const said = child(event.answer);
      if (event.fair.includes(event.answer)) {
        return add(was, { stage: 'seen', looked: true }, said, helper('yes', was.place.blockId));
      }
      return add(
        was,
        { looked: true },
        said,
        helper(questionOf(was.place) === 'reach' ? 'lookReach' : 'lookSide'),
      );
    }
    case 'more': {
      const idea: Idea | undefined = was.place?.idea;
      if (!idea || !was.looked) return was;
      if (was.stage === 'look' || was.stage === 'seen') {
        return add(was, { stage: 'idea' }, child('more'), helper(`idea.${idea}`));
      }
      if (was.stage === 'idea') {
        return add(was, { stage: 'end' }, child('more'), helper(`like.${idea}`), helper('end'));
      }
      return was;
    }
    case 'differ':
      if (was.stage === 'ask' || was.stage === 'wait') return was;
      return add(was, { stage: 'over' }, child('differ'), helper('free'));
    case 'got':
      if (was.stage !== 'seen' && was.stage !== 'idea') return was;
      return add(was, { stage: 'over' }, child('got'), helper('yours'));
    case 'changed':
      // At the end it has said what comes next already.
      return was.stage === 'end'
        ? { ...was, stage: 'over' }
        : add(was, { stage: 'over' }, helper('changed'));
  }
}

/** What the child can press at a stage: an answer to step 1, to step 2, or a way on. */
export interface Choices {
  /** Which block: the program's, and not sure. */
  readonly blocks: boolean;
  readonly look: readonly LookAnswer[];
  readonly on: readonly ('more' | 'got' | 'differ')[];
}

/** The child's choices now. After the first step it can always see it differently. */
export function choicesOf({ stage, place, looked }: Talk): Choices {
  const blocks = stage === 'ask';
  if (stage === 'look' && place) {
    return {
      blocks,
      look: questionOf(place) === 'reach' ? REACHES : SIDES,
      on: looked ? ['more', 'differ'] : ['differ'],
    };
  }
  if (stage === 'seen' || stage === 'idea') {
    return { blocks, look: [], on: ['more', 'got', 'differ'] };
  }
  return { blocks, look: [], on: stage === 'end' ? ['differ'] : [] };
}

/** A block of the program as a sentence can name it. */
export interface NamedBlock {
  readonly id: string;
  /** The words of its own line now, without the blocks inside it, in the language of the blocks. */
  readonly words: string;
  /** How far in it stands: 1 inside a loop. For a list of the blocks to read like the program. */
  readonly depth?: number;
}

/** A line in the language shown. Its only slots are the block's number and the block's words. */
export function fill(line: Line, words: Words, blocks: readonly NamedBlock[]): string {
  const at = blocks.findIndex((block) => block.id === line.block);
  const slots = at < 0 ? undefined : { n: at + 1, block: blocks[at]!.words };
  return line.by === 'helper'
    ? words(`coach.say.${line.key}`, slots)
    : words(`coach.answer.${line.key}`, slots);
}
