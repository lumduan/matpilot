/**
 * The six sheets of MatPilot on paper (ADR 0053), each 186 by 255 mm: they fit an A4 and a US
 * Letter sheet with room for the printer's edge. Four are one set for three children: two of cards,
 * the floor, and the things to put on it. Two explain the games in pictures. The page shows them as
 * they print; `words` are the page's words, `cards` the blocks' (src/lib/i18n/block-words.ts).
 */
import type { ReactNode } from 'react';
import type { Words } from '@/lib/i18n/words';
import { CARD_SHEETS } from '@/lib/paper/cards';
import { FLOOR_COLUMNS, FLOOR_ROWS } from '@/lib/paper/floor';
import { GAMES, GAME_IDS, type GameId } from '@/lib/paper/games';
import { COLUMN_MM, HAT_MM } from '@/lib/paper/shapes';
import { PAPER_ADDRESS, SHEET_HEIGHT, SHEET_WIDTH, type SheetId } from '@/lib/paper/sheets';
import { CardColumn, MiniProgram } from './cards';
import { Squares } from './FloorMap';
import { FRAME_HEIGHT, FRAME_WIDTH, frameOf } from './frames';
import {
  CUT,
  Cat,
  Child,
  ColourCard,
  Flag,
  Flowers,
  House,
  INK,
  PAPER_COLOURS,
  Pencil,
  RobotStanding,
  Scissors,
  Tree,
  Unknown,
} from './glyphs';

export interface SheetWords {
  readonly words: Words;
  readonly cards: Words;
}

/** Words on a sheet: each line break begins a new line. */
export function Text({
  x,
  y,
  size,
  weight = 600,
  anchor = 'start',
  fill = INK,
  children,
}: {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly weight?: number;
  readonly anchor?: 'start' | 'middle' | 'end';
  readonly fill?: string;
  readonly children: string;
}) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} textAnchor={anchor} fill={fill}>
      {children.split('\n').map((part, index) => (
        <tspan key={index} x={x} dy={index === 0 ? 0 : size * 1.4}>
          {part}
        </tspan>
      ))}
    </text>
  );
}

/** The line at the foot of each sheet: what it is, and where it comes from. */
function Foot({
  id,
  words,
  cut = false,
}: {
  readonly id: SheetId;
  readonly words: Words;
  readonly cut?: boolean;
}) {
  return (
    <g>
      {cut && <Scissors x={1} y={248.5} size={6} />}
      <Text x={cut ? 9 : 1} y={253} size={3.6} weight={700}>
        {words(`paper.sheet.${id}`)}
      </Text>
      <Text x={185} y={253} size={3.4} anchor="end" fill="#59636e">
        {`MatPilot · ${PAPER_ADDRESS}`}
      </Text>
    </g>
  );
}

function Cards({ page, cards }: { readonly page: 0 | 1; readonly cards: Words }) {
  const [left, right] = CARD_SHEETS[page]!;
  return (
    <>
      <CardColumn cards={left} x={1} y={HAT_MM + 1} words={cards} />
      <CardColumn cards={right} x={1 + COLUMN_MM} y={HAT_MM + 1} words={cards} />
    </>
  );
}

/** A square of the floor, mm. */
export const SQUARE_MM = 45;

/** The floor lies along the sheet: turned, it is five squares wide and four high. */
function FloorSheet({ words }: { readonly words: Words }) {
  const width = FLOOR_ROWS * SQUARE_MM;
  return (
    <>
      <g transform={`translate(${(SHEET_WIDTH + width) / 2} 2) rotate(90)`}>
        <Squares size={SQUARE_MM} width={0.7} />
      </g>
      {/* A bigger floor: the same squares on the ground. */}
      <g transform={`translate(${(SHEET_WIDTH - width) / 2} 0)`}>
        <Text x={0} y={FLOOR_COLUMNS * SQUARE_MM + 11} size={4.4} weight={700}>
          {words('paper.floor.bigger')}
        </Text>
      </g>
    </>
  );
}

/** A thing's piece of paper, a little smaller than a square of the floor. */
const PIECE = 42;
/** The robot's strip: its back, its face, and the foot it stands on. */
const ROBOT = { width: 42, figure: 42, foot: 36 } as const;

/** Fold here. */
const FoldLine = ({ y, width }: { readonly y: number; readonly width: number }) => (
  <path d={`M0 ${y}H${width}`} stroke={INK} strokeWidth="0.6" strokeDasharray="3 2" fill="none" />
);

function RobotStrip({ words }: { readonly words: Words }) {
  const { width, figure, foot } = ROBOT;
  return (
    <g>
      <rect width={width} height={2 * figure + foot} fill="#fff" stroke={CUT} strokeWidth="0.35" />
      <g transform={`translate(${width / 2} 2) rotate(180)`}>
        <RobotStanding back />
      </g>
      <FoldLine y={figure} width={width} />
      <g transform={`translate(${width / 2} ${2 * figure - 2})`}>
        <RobotStanding />
      </g>
      <FoldLine y={2 * figure} width={width} />
      {/* The foot, seen from above: the arrow is the way the robot looks. */}
      <g transform={`translate(${width / 2} ${2 * figure})`}>
        <path d="M0 33L-9 22.5H-4.5V6H4.5V22.5H9z" fill={INK} />
        <Text x={-13.5} y={16} size={4.6} weight={700} anchor="middle">
          {words('paper.robot.right')}
        </Text>
        <Text x={13.5} y={16} size={4.6} weight={700} anchor="middle">
          {words('paper.robot.left')}
        </Text>
      </g>
    </g>
  );
}

/** How the strip is folded, in three small pictures. */
function Folding() {
  return (
    <g fill="none" stroke={INK} strokeWidth="1" strokeLinejoin="round" strokeLinecap="round">
      <path d="M3 4h10v36H3z" fill="#fff" />
      <path d="M3 17h10M3 29h10" strokeWidth="0.7" strokeDasharray="1.6 1.4" />
      <path d="M15.5 10c4 1 5 7 1.5 11M20 18.5L16.7 21.5 15.8 17" />
      <path d="M24 22h3M25.6 20.4L27.2 22l-1.6 1.6" />
      <path d="M31 36.5h9.5L38 40H28.5zM31 36.5V20h.8v16.5" fill="#fff" />
      <path d="M31 36.5V20h9.5v16.5" fill="#fff" />
      <g transform="translate(35.8 36) scale(0.34)">
        <RobotStanding />
      </g>
    </g>
  );
}

/** One thing's piece of paper; `below` is a second square under it, to fold behind the first. */
function Piece({
  column,
  row,
  columns = 1,
  name,
  colour,
  below,
  children,
}: {
  readonly column: number;
  readonly row: number;
  readonly columns?: 1 | 2;
  readonly name?: string;
  readonly colour?: string;
  readonly below?: ReactNode;
  readonly children: ReactNode;
}) {
  const width = columns * PIECE;
  return (
    <g transform={`translate(${column * PIECE} ${row * PIECE})`}>
      <rect
        width={width}
        height={below ? 2 * PIECE : PIECE}
        fill="#fff"
        stroke={CUT}
        strokeWidth="0.35"
      />
      <g transform={`translate(${width / 2} ${name ? 18.5 : PIECE / 2})`}>{children}</g>
      {name && (
        <Text x={width / 2} y={39} size={4.4} weight={700} anchor="middle" fill={colour}>
          {name}
        </Text>
      )}
      {below && (
        <>
          <FoldLine y={PIECE} width={width} />
          <g transform={`translate(${width / 2} ${PIECE * 1.5})`}>{below}</g>
        </>
      )}
    </g>
  );
}

const Yours = () => (
  <>
    <rect
      x="-16"
      y="-16"
      width="32"
      height="32"
      rx="4"
      fill="none"
      stroke="#8b949e"
      strokeWidth="0.6"
      strokeDasharray="2 2"
    />
    <Pencil x={-6} y={-6} size={12} />
  </>
);

function Things({ words, cards }: SheetWords) {
  const named = (colour: 'blue' | 'green') => ({
    name: cards(`paper.card.${colour}`),
    colour: PAPER_COLOURS[colour].ink,
  });
  return (
    <g transform="translate(6 3)">
      <RobotStrip words={cards} />
      <g transform="translate(0 126)">
        <Folding />
      </g>
      <g transform={`translate(${ROBOT.width + 6} 0)`}>
        <Piece column={0} row={0} {...named('blue')}>
          <House colour="blue" />
        </Piece>
        <Piece column={1} row={0} {...named('green')}>
          <House colour="green" />
        </Piece>
        <Piece column={2} row={0}>
          <Flag />
        </Piece>
        <Piece column={0} row={1} columns={2}>
          <g transform="rotate(90)">
            <Flowers squares={2} />
          </g>
        </Piece>
        <Piece column={2} row={1}>
          <Flag />
        </Piece>
        <Piece column={0} row={2} {...named('blue')} below={<Unknown />}>
          <ColourCard colour="blue" />
        </Piece>
        <Piece column={1} row={2} {...named('green')} below={<Unknown />}>
          <ColourCard colour="green" />
        </Piece>
        <Piece column={2} row={2}>
          <Flag />
        </Piece>
        <Piece column={2} row={3}>
          <Cat />
        </Piece>
        <Piece column={0} row={4}>
          <Tree />
        </Piece>
        <Piece column={1} row={4}>
          <Flowers />
        </Piece>
        <Piece column={2} row={4}>
          <Yours />
        </Piece>
      </g>
      <Text x={0} y={174} size={4} weight={700}>
        {words('paper.things.fold')}
      </Text>
    </g>
  );
}

/** Three children, and about how long. */
function ThreeFor({
  x,
  minutes,
  words,
}: {
  readonly x: number;
  readonly minutes: number;
  readonly words: Words;
}) {
  return (
    <g transform={`translate(${x} 0)`}>
      {(['long', 'short', 'curly'] as const).map((hair, index) => (
        <g key={hair} transform={`translate(${index * 9.5} 4.5) scale(0.5)`}>
          <Child hair={hair} />
        </g>
      ))}
      <g
        transform="translate(33 7)"
        fill="none"
        stroke={INK}
        strokeWidth="0.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle r="4" fill="#fff" />
        <path d="M0-2.2V0l1.6 1.2" />
      </g>
      <Text x={39} y={8.6} size={4.6} weight={700}>
        {words('paper.minutes', { minutes })}
      </Text>
    </g>
  );
}

/** The answers, upside down as in a puzzle book, their right edge at x. */
function Answers({ id, x }: { readonly id: GameId; readonly x: number }) {
  const { puzzles } = GAMES[id];
  const size = puzzles.length > 1 ? 0.4 : 0.52;
  const programs = puzzles.flatMap(({ answer, shorter }) =>
    shorter ? [answer, shorter] : [answer],
  );
  return (
    <g transform={`translate(${x} 117) rotate(180) scale(${size})`}>
      {programs.map((program, index) => {
        const before = programs.slice(0, index);
        const from = before.reduce((sum, { length }) => sum + length * 26 + 7, 0);
        // Cards beside each other; "repeat" and "if" keep what is in them inside.
        return program.map((card, at) => (
          <MiniProgram key={`${index} ${at}`} cards={[card]} x={from + at * 26} y={0} />
        ));
      })}
    </g>
  );
}

/** One game, half a sheet: its three pictures with a few words, and where it goes on. */
export function GamePanel({ id, words }: { readonly id: GameId; readonly words: Words }) {
  const game = GAMES[id];
  const gap = (SHEET_WIDTH - 2 - 3 * FRAME_WIDTH) / 2;
  return (
    <g transform="translate(1 0)">
      <circle cx="7" cy="7" r="6.5" fill={INK} />
      <Text x={7} y={9.8} size={8} weight={800} anchor="middle" fill="#fff">
        {String(GAME_IDS.indexOf(id) + 1)}
      </Text>
      <Text x={17} y={9.7} size={7.6} weight={800}>
        {words(`paper.game.${id}`)}
      </Text>
      <ThreeFor x={128} minutes={game.minutes} words={words} />
      {[0, 1, 2].map((index) => (
        <g key={index} transform={`translate(${index * (FRAME_WIDTH + gap)} 18)`}>
          <rect
            width={FRAME_WIDTH}
            height={FRAME_HEIGHT}
            rx="4"
            fill="#fff"
            stroke={INK}
            strokeWidth="0.8"
          />
          {frameOf(id, index)}
          <Text x={FRAME_WIDTH / 2} y={FRAME_HEIGHT + 7} size={4.4} weight={600} anchor="middle">
            {words(`paper.game.${id}.${(index + 1) as 1 | 2 | 3}`)}
          </Text>
        </g>
      ))}
      <Text x={0} y={92} size={4.4} weight={700}>
        {words(`paper.game.${id}.then`)}
      </Text>
      {/* The same puzzle on a screen. */}
      <g
        transform="translate(0 98)"
        fill="none"
        stroke={INK}
        strokeWidth="1"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <rect x="0.5" y="0.5" width="13" height="8.5" rx="1.2" fill="#fff" />
        <path d="M4 12h6M7 9v3" />
      </g>
      <Text x={17} y={104} size={4.2} weight={600}>
        {game.puzzles.map(({ twin }) => `matpilot.org/learn/${twin.id}`).join('\n')}
      </Text>
      <Answers id={id} x={183} />
    </g>
  );
}

function Games({ ids, words }: { readonly ids: readonly [GameId, GameId]; readonly words: Words }) {
  return (
    <>
      <GamePanel id={ids[0]} words={words} />
      <path d="M1 122.5H185" stroke="#8b949e" strokeWidth="0.5" strokeDasharray="1 2" />
      <g transform="translate(0 127)">
        <GamePanel id={ids[1]} words={words} />
      </g>
    </>
  );
}

/** One sheet, as it prints. */
export function Sheet({ id, words, cards }: { readonly id: SheetId } & SheetWords) {
  return (
    <svg
      className="paper-sheet"
      viewBox={`0 0 ${SHEET_WIDTH} ${SHEET_HEIGHT}`}
      role="img"
      aria-label={words(`paper.sheet.${id}`)}
      data-sheet={id}
    >
      <rect width={SHEET_WIDTH} height={SHEET_HEIGHT} fill="#fff" />
      {id === 'cards1' && <Cards page={0} cards={cards} />}
      {id === 'cards2' && <Cards page={1} cards={cards} />}
      {id === 'floor' && <FloorSheet words={words} />}
      {id === 'things' && <Things words={words} cards={cards} />}
      {id === 'games1' && <Games ids={['robot', 'mistake']} words={words} />}
      {id === 'games2' && <Games ids={['fewest', 'colour']} words={words} />}
      <Foot id={id} words={words} cut={id === 'cards1' || id === 'cards2' || id === 'things'} />
    </svg>
  );
}
