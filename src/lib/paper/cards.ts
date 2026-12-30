/**
 * The cards of MatPilot on paper (ADR 0053): the blocks a child cuts out, and which of them are on
 * the two sheets of one set. A card looks like its block, with one difference: the paper robot goes
 * by squares of the floor, not by millimetres.
 *
 * On a sheet the cards are printed joined, as the blocks are on the screen, so that one cut is the
 * lower edge of a card and the upper edge of the next, and the cards that lie inside "repeat" and
 * "if" are cards of their own.
 */

export type Way = 'left' | 'right';
/** The colours of the two colour cards. */
export type CardColour = 'blue' | 'green';

export interface RepeatCard {
  readonly kind: 'repeat';
  /** Null: an empty box, for a number written with a pencil. */
  readonly times: number | null;
  readonly body: readonly PaperCard[];
}

/** "if it sees blue … else …": the question is printed on the card. */
export interface IfCard {
  readonly kind: 'if';
  readonly colour: CardColour;
  readonly yes: readonly PaperCard[];
  readonly no: readonly PaperCard[];
}

/** A card that holds no others. */
export type StepCard =
  | { readonly kind: 'move'; readonly squares: number }
  | { readonly kind: 'turn'; readonly way: Way }
  | { readonly kind: 'wait'; readonly seconds: number }
  | { readonly kind: 'beep' };

export type PaperCard = StepCard | RepeatCard | IfCard;

/** What a column of a sheet holds, from the top; the start card is in the set once. */
export type SheetCard = PaperCard | { readonly kind: 'start' };

export const move = (squares: number): StepCard => ({ kind: 'move', squares });
export const turn = (way: Way): StepCard => ({ kind: 'turn', way });
export const repeat = (times: number | null, body: readonly PaperCard[]): RepeatCard => ({
  kind: 'repeat',
  times,
  body,
});
export const ifSees = (
  colour: CardColour,
  yes: readonly PaperCard[],
  no: readonly PaperCard[],
): IfCard => ({ kind: 'if', colour, yes, no });

const LEFT = turn('left');
const RIGHT = turn('right');

/** The two sheets of cards, each of two columns, each column nine rows high (`rowsOf`). */
export const CARD_SHEETS: readonly (readonly [readonly SheetCard[], readonly SheetCard[]])[] = [
  [
    [{ kind: 'start' }, repeat(4, [move(1), move(1), move(1), move(1)]), move(1), move(1)],
    [ifSees('blue', [move(2), move(2)], [move(2), move(2)]), move(4), move(3)],
  ],
  [
    [repeat(null, [LEFT, RIGHT, LEFT, RIGHT]), LEFT, RIGHT, LEFT],
    [
      move(1),
      move(1),
      move(2),
      move(2),
      RIGHT,
      LEFT,
      RIGHT,
      { kind: 'wait', seconds: 3 },
      { kind: 'beep' },
    ],
  ],
];

/** The rows of a sheet each card takes: "repeat" and "if" are as high as what is inside them. */
export function rowsOf(card: SheetCard): number {
  switch (card.kind) {
    case 'repeat':
      return 2 + rowsOfAll(card.body);
    case 'if':
      return 3 + rowsOfAll(card.yes) + rowsOfAll(card.no);
    default:
      return 1;
  }
}
/** The rows of a column of cards. */
export const rowsOfAll = (cards: readonly SheetCard[]): number =>
  cards.reduce((sum, card) => sum + rowsOf(card), 0);

/** A card's name, the same for cards a child can put in each other's place. */
export function cardName(card: SheetCard): string {
  switch (card.kind) {
    case 'move':
      return `move ${card.squares}`;
    case 'turn':
      return `turn ${card.way}`;
    case 'wait':
      return `wait ${card.seconds}`;
    default:
      return card.kind;
  }
}

/** Every card in a pile, those inside others too. */
export function everyCard(cards: readonly SheetCard[]): SheetCard[] {
  return cards.flatMap((card) => {
    if (card.kind === 'repeat') return [card, ...everyCard(card.body)];
    if (card.kind === 'if') return [card, ...everyCard(card.yes), ...everyCard(card.no)];
    return [card];
  });
}

/** How many of each card there are, by its name. */
export function countByName(cards: readonly SheetCard[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const card of everyCard(cards)) {
    counts.set(cardName(card), (counts.get(cardName(card)) ?? 0) + 1);
  }
  return counts;
}

/** One set's cards, as cut out. */
export const CARDS_IN_A_SET = countByName(CARD_SHEETS.flat(2));

/** True when a program can be laid with one set. */
export function inOneSet(program: readonly PaperCard[]): boolean {
  return [...countByName(program)].every(
    ([name, count]) => (CARDS_IN_A_SET.get(name) ?? 0) >= count,
  );
}

/** A program's cards as the games count them: every card but the start card. */
export const cardCount = (program: readonly PaperCard[]): number => everyCard(program).length;
