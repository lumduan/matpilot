/**
 * The three pictures that explain each game of MatPilot on paper (ADR 0053), each 58 by 50: the
 * same drawing on the printed sheet and on the page. No words in them.
 */
import type { ReactNode } from 'react';
import { rowsOfAll, type PaperCard } from '@/lib/paper/cards';
import { GAMES, type GameId } from '@/lib/paper/games';
import { MINI_ROW, MiniProgram } from './cards';
import { FloorMap } from './FloorMap';
import {
  Child,
  ColourCard,
  GLYPH_COLOURS,
  GlyphTile,
  House,
  INK,
  RobotAbove,
  Spot,
} from './glyphs';

export const FRAME_WIDTH = 58;
export const FRAME_HEIGHT = 50;

/** Step cards are drawn narrow here, so that the floor beside them can be bigger. */
const STEP_WIDTH = 17.5;

/** Step cards in the middle of the frame's height, their left edge at x. */
function Program({ cards, x }: { readonly cards: readonly PaperCard[]; readonly x: number }) {
  const rows = rowsOfAll(cards);
  const scale = Math.min(1, (FRAME_HEIGHT - 5) / (rows * MINI_ROW));
  return (
    <g
      transform={`translate(${x} ${(FRAME_HEIGHT - rows * MINI_ROW * scale) / 2}) scale(${scale})`}
    >
      <MiniProgram cards={cards} x={0} y={0} right={STEP_WIDTH} />
    </g>
  );
}

const Tick = ({ x, y }: { readonly x: number; readonly y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r="6" fill="#e4f3e6" stroke="#1f7a35" strokeWidth="1.2" />
    <path
      d="M-2.8 0.3L-0.8 2.6 3-2.4"
      fill="none"
      stroke="#1f7a35"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </g>
);

const Arrow = ({ d }: { readonly d: string }) => (
  <path
    d={d}
    fill="none"
    stroke={INK}
    strokeWidth="1.3"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);

/** One child reads a card aloud, another moves the robot on. */
const reading = (
  <>
    <g transform="translate(12 17)">
      <Child hair="long" />
    </g>
    {/* What is said: the card in her hand. */}
    <path
      d="M23 4.5h31a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H30l-6 4.5 1.5-4.5H23a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2z"
      fill="#fff"
      stroke={INK}
      strokeWidth="1"
      strokeLinejoin="round"
    />
    <GlyphTile name="forward" x={25.5} y={7} size={10} />
    <text x="45" y="15.5" fontSize="10" fontWeight="700" textAnchor="middle" fill={INK}>
      2
    </text>
    <g fill="none" stroke="#8b949e" strokeWidth="0.5">
      <path d="M3 36.5h34.5v11H3zM14.5 36.5v11M26 36.5v11" />
    </g>
    <g transform="translate(8.8 42) scale(0.24)">
      <RobotAbove facing="right" />
    </g>
    <Arrow d="M15.5 42H31M28.2 39.4L31 42l-2.8 2.6" />
    <g transform="translate(47 31)">
      <Child hair="short" />
    </g>
  </>
);

/** A program nobody has read yet: joined cards with nothing on them. */
const Blank = ({
  x,
  y,
  rows,
  width = 18,
  high = 6,
}: Record<'x' | 'y' | 'rows', number> & { readonly width?: number; readonly high?: number }) => (
  <path
    d={`M${x} ${y}h${width}v${rows * high}h${-width}z${Array.from({ length: rows - 1 }, (_, k) => `M${x} ${y + (k + 1) * high}h${width}`).join('')}`}
    fill="#fff"
    stroke={INK}
    strokeWidth="0.9"
    strokeLinejoin="round"
  />
);

const Sign = ({
  x,
  y,
  size = 9,
  children,
}: {
  readonly x: number;
  readonly y: number;
  readonly size?: number;
  readonly children: string;
}) => (
  <text x={x} y={y + size * 0.35} fontSize={size} fontWeight="700" textAnchor="middle" fill={INK}>
    {children}
  </text>
);

/** "repeat" or "if" with nothing inside yet: `mouths` are its empty places, in rows of 9. */
const Empty = ({
  x,
  y,
  width = 27,
  name,
  mouths,
}: {
  readonly x: number;
  readonly y: number;
  readonly width?: number;
  readonly name: 'repeat' | 'if';
  readonly mouths: readonly number[];
}) => {
  const parts = mouths.map((rows, index) => {
    const above = mouths.slice(0, index).reduce((sum, mouth) => sum + 1 + mouth, 1);
    return `V${above * MINI_ROW}H4V${(above + rows) * MINI_ROW}H${width}`;
  });
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d={`M0 0H${width}${parts.join('')}v${MINI_ROW}H0z`}
        fill="#fff"
        stroke={GLYPH_COLOURS[name]}
        strokeWidth="1"
        strokeDasharray="2.2 1.2"
        strokeLinejoin="round"
      />
      <GlyphTile name={name} x={2} y={1.4} size={6.2} />
    </g>
  );
};

const FRAMES: Readonly<Record<GameId, readonly [ReactNode, ReactNode, ReactNode]>> = {
  robot: [
    <g key="lay">
      <FloorMap floor={GAMES.robot.puzzles[0].floor} x={1.5} y={10.4} size={7.3} />
      <Program cards={GAMES.robot.puzzles[0].given!} x={39} />
    </g>,
    <g key="read">{reading}</g>,
    <g key="home">
      <g transform="translate(24 26)">
        <House colour="green" />
      </g>
      <g transform="translate(24 40.5) scale(0.45)">
        <RobotAbove facing="up" />
      </g>
      <Tick x={48} y={13} />
    </g>,
  ],
  mistake: [
    <g key="lay">
      <FloorMap floor={GAMES.mistake.puzzles[0].floor} x={1.5} y={10.4} size={7.3} />
      <Program cards={GAMES.mistake.puzzles[0].given!} x={39} />
    </g>,
    <g key="read">{reading}</g>,
    <g key="change">
      <Blank x={7} y={13} rows={4} />
      {/* A magnifying glass goes over the cards. */}
      <g fill="none" stroke={INK} strokeLinecap="round">
        <circle cx="19" cy="22" r="8" strokeWidth="1.8" fill="#fff" fillOpacity="0.85" />
        <path d="M25 28l7 7" strokeWidth="3.2" />
      </g>
      <Sign x={19} y={22} size={10}>
        ?
      </Sign>
      <Arrow d="M34 13c4-5 9-5 12-1M46.5 7.5V12.5H41.5M48 37c-3 5-8 5-12 2M35.5 43.5V38.5H40.5" />
      <Blank x={38} y={21} rows={1} high={8} width={15} />
    </g>,
  ],
  fewest: [
    <FloorMap key="map" floor={GAMES.fewest.puzzles[0].floor} x={4} y={5} size={10} />,
    <g key="count">
      <Blank x={5} y={3} rows={9} high={3.6} width={16} />
      <Arrow d="M25 20H33M30 17L33 20l-3 3" />
      <Blank x={37} y={3} rows={6} high={3.6} width={16} />
      <Sign x={13} y={42.5}>
        9
      </Sign>
      <Sign x={45} y={42.5}>
        ?
      </Sign>
    </g>,
    <g key="again">
      <FloorMap floor={GAMES.fewest.puzzles[1]!.floor} x={1.5} y={11.8} size={6.6} />
      <Empty x={36.5} y={7} width={20} name="repeat" mouths={[2]} />
      <Sign x={50.5} y={11.6} size={6}>
        ?
      </Sign>
    </g>,
  ],
  colour: [
    <FloorMap key="map" floor={GAMES.colour.puzzles[0].floor} x={4} y={5} size={10} />,
    <g key="colours">
      {(['blue', 'green'] as const).map((colour, index) => (
        <g key={colour} transform={`translate(0 ${index * 24})`}>
          <g transform="translate(14 13) scale(0.6)">
            <ColourCard colour={colour} />
          </g>
          <Arrow d="M25.5 13H33M30.2 10.4L33 13l-2.8 2.6" />
          <g transform="translate(46.5 13.5) scale(0.58)">
            <House colour={colour} />
          </g>
        </g>
      ))}
    </g>,
    <g key="one">
      <g transform="translate(13 31.5)">
        <Child hair="curly" />
      </g>
      <Sign x={13} y={16}>
        ?
      </Sign>
      <Empty x={27.5} y={2.5} name="if" mouths={[1, 1]} />
      <Spot colour="blue" x={41} y={7} r={2.6} />
      <Sign x={48} y={7} size={6}>
        ?
      </Sign>
    </g>,
  ],
};

export const frameOf = (id: GameId, index: number): ReactNode => FRAMES[id][index];
