/**
 * A card of MatPilot on paper (ADR 0053), as its block looks on the screen: the picture, the words
 * and the white boxes for what can change, in the block's shape. Light, with a thick edge in the
 * block's colour, so that a black and white printer does well too; the thin line round it is where
 * to cut. In millimetres; `words` are the blocks' words, English or Thai (src/lib/i18n/block-words.ts).
 */
import { Fragment, type ReactNode } from 'react';
import { CATEGORY_COLOURS } from '@/lib/blocks/colours';
import type { Words } from '@/lib/i18n/words';
import { rowsOf, rowsOfAll, type SheetCard } from '@/lib/paper/cards';
import {
  COLUMN_MM,
  ROW_MM,
  SPINE_MM,
  ifShape,
  inset,
  outline,
  repeatShapes,
  rounded,
  startBlock,
  startShape,
  stepShape,
  type Point,
} from '@/lib/paper/shapes';
import { CUT, GlyphTile, INK, PAPER_COLOURS, Pencil, Spot } from './glyphs';

/** From the cut to the block's coloured edge, and the edge's width. */
const EDGE_IN = 2.1;
const EDGE = 1.3;
/** The middle of a card's words, under the notch. */
const MIDDLE = 15;
/** Where the words begin, after the picture. */
const TEXT = 17.5;

/** The edge of each kind of card: whole, or broken, so that it is told apart without its colour. */
const EDGES = {
  movement: { colour: CATEGORY_COLOURS.movement, dash: undefined },
  flow: { colour: CATEGORY_COLOURS.flow, dash: '5 2.6' },
  sound: { colour: CATEGORY_COLOURS.sound, dash: '0.1 2.6' },
} as const;
type Kind = keyof typeof EDGES;

const kindOf = (card: SheetCard): Kind =>
  card.kind === 'move' || card.kind === 'turn'
    ? 'movement'
    : card.kind === 'beep'
      ? 'sound'
      : 'flow';

/** One piece of paper: where to cut, and the block's edge and light ground inside it. */
function Piece({
  kind,
  cut,
  block = cut,
}: {
  readonly kind: Kind;
  readonly cut: readonly Point[];
  readonly block?: readonly Point[];
}) {
  const { colour, dash } = EDGES[kind];
  return (
    <>
      <path d={outline(cut)} fill="#fff" stroke={CUT} strokeWidth="0.35" />
      <path
        d={rounded(inset(block, EDGE_IN), 2)}
        fill={colour}
        fillOpacity="0.07"
        stroke={colour}
        strokeWidth={EDGE}
        strokeDasharray={dash}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

/** Words on a card, their middle at `y`. */
function Said({
  x,
  y,
  size = 5.4,
  anchor = 'start',
  children,
}: {
  readonly x: number;
  readonly y: number;
  readonly size?: number;
  readonly anchor?: 'start' | 'middle';
  readonly children: ReactNode;
}) {
  return (
    <text x={x} y={y + size * 0.35} fontSize={size} fontWeight="700" textAnchor={anchor} fill={INK}>
      {children}
    </text>
  );
}

/** A white box with what can be changed in it. */
function Box({
  x,
  y,
  width,
  colour,
  children,
}: {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly colour: string;
  readonly children?: ReactNode;
}) {
  return (
    <>
      <rect
        x={x}
        y={y - 5.5}
        width={width}
        height="11"
        rx="4"
        fill="#fff"
        stroke={colour}
        strokeWidth="0.7"
      />
      {children !== undefined && (
        <Said x={x + width / 2} y={y} size={6} anchor="middle">
          {children}
        </Said>
      )}
    </>
  );
}

/** The card, its row's upper left corner at (x, y), and `right` its right edge. */
function Face({
  card,
  x,
  y,
  right,
  words,
}: {
  readonly card: SheetCard;
  readonly x: number;
  readonly y: number;
  readonly right: number;
  readonly words: Words;
}) {
  const at = y + MIDDLE;
  const { colour } = EDGES[kindOf(card)];
  const glyph = (name: Parameters<typeof GlyphTile>[0]['name'], from = 4, size = 11.5) => (
    <GlyphTile name={name} x={x + from} y={at - size / 2} size={size} />
  );
  switch (card.kind) {
    case 'start':
      return (
        <>
          <Piece kind="flow" cut={startShape(x, y)} block={startBlock(x, y)} />
          {glyph('start')}
          <Said x={x + TEXT} y={at} size={5.2}>
            {words('paper.card.start')}
          </Said>
        </>
      );
    case 'move':
      return (
        <>
          <Piece kind="movement" cut={stepShape(x, y, right)} />
          {glyph('robot')}
          <Said x={x + TEXT} y={at}>
            {words('paper.card.move')}
          </Said>
          {glyph('forward', 37.5, 10)}
          <Box x={x + 49} y={at} width={8.8} colour={colour}>
            {card.squares}
          </Box>
          <Said x={x + 59.2} y={at} size={4.2}>
            {words(card.squares === 1 ? 'paper.card.square' : 'paper.card.squares')}
          </Said>
        </>
      );
    case 'turn':
      return (
        <>
          <Piece kind="movement" cut={stepShape(x, y, right)} />
          {glyph('robot')}
          <Said x={x + TEXT} y={at}>
            {words('paper.card.turn')}
          </Said>
          {glyph(card.way, 34, 11.5)}
          <Box x={x + 47.5} y={at} width={28} colour={colour}>
            <tspan fontSize="5.2">
              {words(card.way === 'left' ? 'paper.card.left' : 'paper.card.right')}
            </tspan>
          </Box>
        </>
      );
    case 'wait':
      return (
        <>
          <Piece kind="flow" cut={stepShape(x, y, right)} />
          {glyph('wait')}
          <Said x={x + TEXT} y={at}>
            {words('paper.card.wait')}
          </Said>
          <Box x={x + 34} y={at} width={9.5} colour={colour}>
            {card.seconds}
          </Box>
          <Said x={x + 45.5} y={at} size={5}>
            {words('paper.card.seconds')}
          </Said>
        </>
      );
    case 'beep':
      return (
        <>
          <Piece kind="sound" cut={stepShape(x, y, right)} />
          {glyph('beep')}
          <Said x={x + TEXT} y={at}>
            {words('paper.card.beep')}
          </Said>
        </>
      );
    case 'repeat': {
      const inside = rowsOfAll(card.body);
      const [arm, foot] = repeatShapes(x, y, inside);
      const last = y + (1 + inside) * ROW_MM;
      return (
        <>
          <Piece kind="flow" cut={arm} />
          <Piece kind="flow" cut={foot} />
          {glyph('repeat')}
          <Said x={x + TEXT} y={at}>
            {words('paper.card.repeat')}
          </Said>
          <Box x={x + 40} y={at} width={13} colour={colour}>
            {card.times ?? undefined}
          </Box>
          {card.times === null && <Pencil x={x + 47.2} y={at - 4.6} size={5} />}
          <Said x={x + 56} y={at}>
            {words('paper.card.times')}
          </Said>
          <Said x={x + SPINE_MM / 2 + 0.2} y={y + ROW_MM + 5} size={4.2} anchor="middle">
            {words('paper.card.do')}
          </Said>
          {/* Up again: what a loop does at its end. */}
          <path
            d={`M${x + 40} ${last + MIDDLE - 1}H${x + SPINE_MM / 2 + 3}a3 3 0 0 1-3-3V${last - 6}m-2.6 3l2.6-3.2 2.6 3.2`}
            fill="none"
            stroke={colour}
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    }
    case 'if': {
      const yes = rowsOfAll(card.yes);
      const no = rowsOfAll(card.no);
      const middle = y + (1 + yes) * ROW_MM;
      const spine = x + SPINE_MM / 2 + 0.2;
      const ask = x + 32;
      return (
        <>
          <Piece kind="flow" cut={ifShape(x, y, yes, no)} />
          {glyph('if')}
          <Said x={x + TEXT} y={at}>
            {words('paper.card.if')}
          </Said>
          {/* The question, pointed at both ends as every question is on the screen. */}
          <path
            d={`M${ask} ${at}l4.5-5.5h47l4.5 5.5-4.5 5.5h-47z`}
            fill="#fff"
            stroke={colour}
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <Said x={ask + 5.5} y={at} size={4.7}>
            {words('paper.card.sees')}
          </Said>
          <Spot colour={card.colour} x={ask + 24.5} y={at} r={3.8} />
          <text
            x={ask + 30.5}
            y={at + 1.7}
            fontSize="4.7"
            fontWeight="700"
            fill={PAPER_COLOURS[card.colour].ink}
          >
            {words(`paper.card.${card.colour}`)}
          </text>
          <Said x={spine} y={y + ROW_MM + 5} size={4.2} anchor="middle">
            {words('paper.card.do')}
          </Said>
          <Said x={x + TEXT} y={middle + MIDDLE}>
            {words('paper.card.else')}
          </Said>
        </>
      );
    }
  }
}

/** A column of joined cards from the top, those inside "repeat" and "if" too. */
export function CardColumn({
  cards,
  x,
  y,
  right = x + COLUMN_MM,
  words,
}: {
  readonly cards: readonly SheetCard[];
  readonly x: number;
  readonly y: number;
  readonly right?: number;
  readonly words: Words;
}) {
  return (
    <>
      {cards.map((card, index) => {
        const top = y + rowsOfAll(cards.slice(0, index)) * ROW_MM;
        const inside = { x: x + SPINE_MM, right, words };
        return (
          <Fragment key={index}>
            <Face card={card} x={x} y={top} right={right} words={words} />
            {card.kind === 'repeat' && (
              <CardColumn cards={card.body} y={top + ROW_MM} {...inside} />
            )}
            {card.kind === 'if' && (
              <>
                <CardColumn cards={card.yes} y={top + ROW_MM} {...inside} />
                <CardColumn
                  cards={card.no}
                  y={top + (2 + rowsOfAll(card.yes)) * ROW_MM}
                  {...inside}
                />
              </>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

/** What a card says in one picture and a number, for a program drawn small. */
export const MINI_ROW = 9;
const MINI_WIDTH = 25;
const MINI_SPINE = 4;

/** A program drawn small, joined as its blocks are; its height is `miniRows` times `MINI_ROW`. */
export function MiniProgram({
  cards,
  x,
  y,
  right = x + MINI_WIDTH,
}: {
  readonly cards: readonly SheetCard[];
  readonly x: number;
  readonly y: number;
  readonly right?: number;
}) {
  return (
    <>
      {cards.map((card, index) => {
        const top = y + rowsOfAll(cards.slice(0, index)) * MINI_ROW;
        const high = rowsOf(card);
        const { colour, dash } = EDGES[kindOf(card)];
        const holds = card.kind === 'repeat' || card.kind === 'if';
        const yes = card.kind === 'if' ? rowsOfAll(card.yes) : 0;
        const side = x + MINI_SPINE;
        const mouth = (from: number, rows: number) =>
          `V${top + from * MINI_ROW}H${side}V${top + (from + rows) * MINI_ROW}H${right}`;
        const edge =
          card.kind === 'repeat'
            ? `M${x} ${top}H${right}${mouth(1, high - 2)}V${top + high * MINI_ROW}H${x}Z`
            : card.kind === 'if'
              ? `M${x} ${top}H${right}${mouth(1, yes)}${mouth(2 + yes, high - 3 - yes)}V${top + high * MINI_ROW}H${x}Z`
              : `M${x} ${top}H${right}V${top + MINI_ROW}H${x}Z`;
        const glyph =
          card.kind === 'move' ? 'forward' : card.kind === 'turn' ? card.way : card.kind;
        const number =
          card.kind === 'move' ? card.squares : card.kind === 'repeat' ? card.times : null;
        return (
          <Fragment key={index}>
            <path
              d={edge}
              fill="#fff"
              stroke={colour}
              strokeWidth="0.8"
              strokeDasharray={dash && '2.2 1.2'}
              strokeLinejoin="round"
            />
            <GlyphTile name={glyph} x={x + 2} y={top + 1.4} size={6.2} />
            {number !== null && (
              <Said x={x + 14} y={top + MINI_ROW / 2} size={5.4} anchor="middle">
                {number}
              </Said>
            )}
            {card.kind === 'repeat' && card.times === null && (
              <Said x={x + 14} y={top + MINI_ROW / 2} size={5.4} anchor="middle">
                ?
              </Said>
            )}
            {card.kind === 'if' && (
              <>
                <Spot colour={card.colour} x={x + 13.5} y={top + MINI_ROW / 2} r={2.6} />
                <Said x={x + 20} y={top + MINI_ROW / 2} size={5.4} anchor="middle">
                  ?
                </Said>
              </>
            )}
            {holds && (
              <MiniProgram
                cards={card.kind === 'repeat' ? card.body : card.yes}
                x={side}
                y={top + MINI_ROW}
                right={right}
              />
            )}
            {card.kind === 'if' && (
              <MiniProgram cards={card.no} x={side} y={top + (2 + yes) * MINI_ROW} right={right} />
            )}
          </Fragment>
        );
      })}
    </>
  );
}
