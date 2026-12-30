/**
 * The small drawings of MatPilot on paper (ADR 0053): what the cards say in pictures, the things
 * that lie on the floor, and the children who play. They are lines on white with a light tint, so
 * they cost little ink, and nothing is told by its colour alone: blue has lines lying down, green
 * has slanting ones, and each card's picture and edge say what kind it is. Drawn for MatPilot.
 */
import type { ReactNode } from 'react';
import { CATEGORY_COLOURS } from '@/lib/blocks/colours';
import { CATEGORY_PICTURES } from '@/lib/blocks/category-pictures';
import type { CardColour, Way } from '@/lib/paper/cards';
import type { Facing } from '@/lib/paper/floor';

/** The ink of every outline. */
export const INK = '#1b1f24';
/** Where to cut. */
export const CUT = '#4a525b';

/** The two colours a card can have: on a black and white print the lines tell them apart. */
export const PAPER_COLOURS: Readonly<Record<CardColour, { ink: string; tint: string }>> = {
  blue: { ink: '#1557c0', tint: '#e3edfb' },
  green: { ink: '#1f7a35', tint: '#e4f3e6' },
};

const line = {
  fill: 'none',
  stroke: '#fff',
  strokeWidth: 2.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** The arrow of "move", pointing up. */
export const FORWARD_ARROW = 'M12 20V4.5M5.5 11 12 4.5l6.5 6.5';
/** The arrow of "turn right": up, then to the right. */
export const RIGHT_ARROW = 'M7 20.5V13a4.5 4.5 0 0 1 4.5-4.5H19M14 3.5l5.2 5-5.2 5';

/** A picture in a box of its block's colour, `size` wide, its upper left corner at (x, y). */
export function Tile({
  x,
  y,
  size,
  colour,
  mirrored = false,
  children,
}: {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly colour: string;
  readonly mirrored?: boolean;
  readonly children: ReactNode;
}) {
  const scale = size / 24;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect width="24" height="24" rx="5" fill={colour} />
      <g transform={mirrored ? 'translate(24 0) scale(-1 1)' : undefined} {...line}>
        {children}
      </g>
    </g>
  );
}

type Glyph = 'forward' | Way | 'repeat' | 'if' | 'start' | 'beep' | 'wait' | 'robot';

export const GLYPH_COLOURS: Readonly<Record<Glyph, string>> = {
  forward: CATEGORY_COLOURS.movement,
  left: CATEGORY_COLOURS.movement,
  right: CATEGORY_COLOURS.movement,
  robot: CATEGORY_COLOURS.movement,
  repeat: CATEGORY_COLOURS.flow,
  if: CATEGORY_COLOURS.flow,
  start: CATEGORY_COLOURS.flow,
  wait: CATEGORY_COLOURS.flow,
  beep: CATEGORY_COLOURS.sound,
};

export function GlyphTile({
  name,
  x,
  y,
  size,
}: {
  readonly name: Glyph;
  readonly x: number;
  readonly y: number;
  readonly size: number;
}) {
  return (
    <Tile x={x} y={y} size={size} colour={GLYPH_COLOURS[name]} mirrored={name === 'left'}>
      {name === 'forward' && <path d={FORWARD_ARROW} />}
      {(name === 'left' || name === 'right') && <path d={RIGHT_ARROW} />}
      {name === 'repeat' && <path d={CATEGORY_PICTURES.control.lines} />}
      {name === 'if' && <path d={CATEGORY_PICTURES.conditions.lines} />}
      {name === 'start' && <path d="M8 5.5v13l10.5-6.5z" fill="#fff" />}
      {name === 'wait' && <path d="M12 4a8 8 0 1 1 0 16a8 8 0 0 1 0-16zM12 7.8V12l3 2" />}
      {name === 'beep' && (
        <>
          <path d={CATEGORY_PICTURES.sound.fill} fill="#fff" strokeWidth="1" />
          <path d={CATEGORY_PICTURES.sound.lines} />
        </>
      )}
      {name === 'robot' && (
        // The first picture of every movement block on the screen: the robot from above.
        <path d="M9.5 4h5A2.5 2.5 0 0 1 17 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 7 17.5v-11A2.5 2.5 0 0 1 9.5 4zM3.6 8v8M20.4 8v8M10 9.5l2-2 2 2" />
      )}
    </Tile>
  );
}

/** A round spot of one of the two colours, with its lines. */
export function Spot({
  colour,
  x,
  y,
  r,
}: {
  readonly colour: CardColour;
  readonly x: number;
  readonly y: number;
  readonly r: number;
}) {
  const { ink, tint } = PAPER_COLOURS[colour];
  return (
    <g stroke={ink} strokeWidth={r * 0.17}>
      <circle cx={x} cy={y} r={r} fill={tint} />
      {[-0.55, 0, 0.55].map((at) => {
        const half = Math.sqrt(1 - at * at) * r;
        return (
          <path
            key={at}
            d={`M${x - half} ${y + at * r}h${2 * half}`}
            transform={colour === 'green' ? `rotate(-45 ${x} ${y})` : undefined}
          />
        );
      })}
    </g>
  );
}

/** The lines of a colour over a box, `width` by `height`, its upper left corner at (x, y). */
export function Lines({
  colour,
  x,
  y,
  width,
  height,
  gap = 4,
}: {
  readonly colour: CardColour;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly gap?: number;
}) {
  const { ink } = PAPER_COLOURS[colour];
  const paths: string[] = [];
  if (colour === 'blue') {
    for (let down = gap; down < height - 0.01; down += gap) {
      paths.push(`M${x} ${y + down}h${width}`);
    }
  } else {
    const slant = gap * Math.SQRT2;
    for (let sum = slant; sum < width + height - 0.01; sum += slant) {
      const [x1, y1] = sum <= height ? [0, sum] : [sum - height, height];
      const [x2, y2] = sum <= width ? [sum, 0] : [width, sum - width];
      paths.push(`M${x + x1} ${y + y1}L${x + x2} ${y + y2}`);
    }
  }
  return <path d={paths.join('')} stroke={ink} strokeWidth="0.9" fill="none" />;
}

/* The things on the floor: each in a square of 42, its middle at (0, 0). */

/** A house, its roof in its colour. */
export function House({ colour }: { readonly colour: CardColour }) {
  const { ink, tint } = PAPER_COLOURS[colour];
  return (
    <g stroke={INK} strokeWidth="1.1" strokeLinejoin="round" fill="#fff">
      <path d="M-12-1V14.5H12V-1" />
      <path d="M-17 0L0-16.5 17 0z" fill={tint} stroke={ink} strokeWidth="1.5" />
      <path
        d={
          colour === 'blue'
            ? 'M-3.8-12.8H3.8M-7.6-9.1H7.6M-11.4-5.4H11.4M-15.2-1.7H15.2'
            : 'M-12 0L2.3-14.3M-7 0L4.8-11.8M-2 0L7.4-9.4M3 0L9.9-6.9M8 0L12.4-4.4'
        }
        fill="none"
        stroke={ink}
        strokeWidth="0.9"
      />
      <path d="M-3.5 14.5V5.5a3.5 3.5 0 0 1 7 0v9" />
      <path d="M-9.3 3.5h3.6v3.6h-3.6zM5.7 3.5h3.6v3.6H5.7z" />
      <circle cx="1.9" cy="9.8" r="0.5" fill={INK} stroke="none" />
    </g>
  );
}

/** One flower with its stem, `size` across. */
function Flower({ x, y, size }: { readonly x: number; readonly y: number; readonly size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 10})`} strokeLinecap="round">
      <path d="M0 3v8M0 8.5c2.5 0 3.5-1.5 4-3M0 9.5c-2.5 0-3.5-1.5-4-3" stroke="#1f7a35" />
      {[0, 72, 144, 216, 288].map((turned) => (
        <ellipse
          key={turned}
          cx="0"
          cy="-3.1"
          rx="1.9"
          ry="2.3"
          transform={`rotate(${turned})`}
          fill="#fde8ef"
        />
      ))}
      <circle r="1.6" fill="#fff3c4" />
    </g>
  );
}

/** A bed of flowers over one square, or over two, one above the other. */
export function Flowers({ squares = 1 }: { readonly squares?: 1 | 2 }) {
  const half = squares === 2 ? 40.5 : 18;
  const rows = squares === 2 ? [-28, -10, 8, 26] : [-7, 9];
  return (
    <g stroke={INK} strokeWidth="1" fill="none">
      <rect
        x="-18"
        y={-half}
        width="36"
        height={half * 2}
        rx="4"
        fill="#fff"
        strokeWidth="1.4"
        strokeDasharray="4 2.2"
      />
      {rows.flatMap((y, row) =>
        (row % 2 === 0 ? [-9, 9] : [-11, 0, 11]).map((x) => (
          <Flower key={`${x} ${y}`} x={x} y={y - 1} size={9} />
        )),
      )}
    </g>
  );
}

export function Flag() {
  return (
    <g stroke={INK} strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="-6" cy="15" rx="7" ry="2.2" fill="#fff" />
      <path d="M-6 15V-16" strokeWidth="2" />
      <path d="M-5-15.5L13-9.5-5-3z" fill="#fff3c4" />
    </g>
  );
}

/** The back of a colour card: nobody knows. */
export function Unknown() {
  return (
    <g>
      <rect
        x="-15"
        y="-15"
        width="30"
        height="30"
        rx="3"
        fill="#fff"
        stroke={INK}
        strokeWidth="1.3"
      />
      <path
        d="M-5-4.5a5 5 0 1 1 7.3 4.4C.6 1 0 2 0 4"
        fill="none"
        stroke={INK}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="0" cy="8.6" r="1.7" fill={INK} />
    </g>
  );
}

/** A colour card's face. */
export function ColourCard({ colour }: { readonly colour: CardColour }) {
  const { ink, tint } = PAPER_COLOURS[colour];
  return (
    <g>
      <rect x="-15" y="-15" width="30" height="30" rx="3" fill={tint} />
      <Lines colour={colour} x={-15} y={-15} width={30} height={30} gap={5} />
      <rect
        x="-15"
        y="-15"
        width="30"
        height="30"
        rx="3"
        fill="none"
        stroke={ink}
        strokeWidth="1.8"
      />
    </g>
  );
}

/** A cat asleep in the way. */
export function Cat() {
  return (
    <g stroke={INK} strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round" fill="#fff">
      <path d="M-15 8.5C-15-2-6-8 4-6.5 13-5 16.5 1.5 15.5 7 14.7 11.5 10 12.5 5 12.5H-10c-3 0-5-1.5-5-4z" />
      <path d="M14.5 9.5c2 5-6 6.5-13 5.5" fill="none" strokeWidth="2.6" />
      <path d="M-16.5 2.5l-1-8 6 3.2a9 9 0 0 1 3 0l6-3.2-1 8a7 6.8 0 1 1-13 0z" />
      <path d="M-14 4.5q1.3 1.3 2.6 0M-8.6 4.5q1.3 1.3 2.6 0M-11 7.6l1 0.9 1-0.9" fill="none" />
      <path d="M6-12.5h4l-4 4.5h4M12-18h5l-5 5.5h5" fill="none" strokeWidth="1.1" />
    </g>
  );
}

export function Tree() {
  return (
    <g stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
      <path d="M-2.5 4v12h5V4" fill="#fff" />
      <path
        d="M-12-1a7 7 0 0 1 2-11.5 10 10 0 0 1 19.5 0A7 7 0 0 1 12-1 7 7 0 0 1 4 5.5a6 6 0 0 1-8 0A7 7 0 0 1-12-1z"
        fill="#e4f3e6"
      />
      <circle cx="-5" cy="-4" r="1.5" fill="#fff" />
      <circle cx="4" cy="-9" r="1.5" fill="#fff" />
      <circle cx="5.5" cy="-1" r="1.5" fill="#fff" />
    </g>
  );
}

/** A pencil: draw or write here. */
export function Pencil({
  x,
  y,
  size,
}: {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${size / 24})`}
      d="M4 20l1.2-5L16 4.2a2.1 2.1 0 0 1 3 0l.8.8a2.1 2.1 0 0 1 0 3L9 18.8zM14 6.3l3.7 3.7"
      fill="none"
      stroke={INK}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  );
}

export function Scissors({
  x,
  y,
  size,
}: {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${size / 24})`}
      fill="none"
      stroke={INK}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="6" cy="6.5" r="2.8" />
      <circle cx="6" cy="17.5" r="2.8" />
      <path d="M8.3 8.2L21 17.5M8.3 15.8L21 6.5" />
    </g>
  );
}

const FACING_DEG: Readonly<Record<Facing, number>> = { up: 0, right: 90, down: 180, left: 270 };

/** The robot from above, in a square of 42: the wheels, and which way it looks. */
export function RobotAbove({ facing }: { readonly facing: Facing }) {
  return (
    <g transform={`rotate(${FACING_DEG[facing]})`} stroke={INK} strokeLinejoin="round">
      <rect x="-15.5" y="-6" width="5" height="14" rx="2" fill={INK} />
      <rect x="10.5" y="-6" width="5" height="14" rx="2" fill={INK} />
      <rect x="-10.5" y="-13.5" width="21" height="27" rx="5" fill="#fff" strokeWidth="1.6" />
      <path d="M0-10.5L7.5-1.5H3V8.5H-3V-1.5H-7.5z" fill={INK} stroke="none" />
    </g>
  );
}

/** The robot standing, as the home page's: its face, or its back. 34 wide, its foot at y = 0. */
export function RobotStanding({ back = false }: { readonly back?: boolean }) {
  return (
    <g stroke={INK} strokeWidth="1.3" strokeLinejoin="round" fill="#fff">
      <path d="M0-28.5V-33" strokeWidth="1.8" />
      <circle cx="0" cy="-34.5" r="2.2" fill="#fff3c4" />
      <circle cx="-10" cy="-5.2" r="5" />
      <circle cx="10" cy="-5.2" r="5" />
      <circle cx="-10" cy="-5.2" r="1.7" fill={INK} />
      <circle cx="10" cy="-5.2" r="1.7" fill={INK} />
      <rect x="-14" y="-28.5" width="28" height="22" rx="5" />
      {back ? (
        <>
          <rect x="-7.5" y="-24" width="15" height="11" rx="2" />
          <path d="M-4.5-21h9M-4.5-18.5h9M-4.5-16h9" />
        </>
      ) : (
        <>
          <rect x="-10" y="-25.5" width="20" height="12" rx="3.5" fill="#e8eef5" />
          <circle cx="-4.5" cy="-20.5" r="1.7" fill={INK} stroke="none" />
          <circle cx="4.5" cy="-20.5" r="1.7" fill={INK} stroke="none" />
          <path d="M-3-17q3 2.4 6 0" fill="none" strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

/** A child, head and shoulders, about 18 wide, the middle of the head at (0, 0). */
export function Child({ hair }: { readonly hair: 'short' | 'long' | 'curly' }) {
  return (
    <g stroke={INK} strokeWidth="1" strokeLinejoin="round" strokeLinecap="round" fill="#fff">
      {hair === 'long' && <path d="M-6.5-1C-8 6-7 9-6 10H6C7 9 8 6 6.5-1z" fill="#d9dde2" />}
      <path d="M-9 17c0-6 4-8.5 9-8.5S9 11 9 17z" />
      <circle r="6" />
      {hair === 'short' && (
        <path d="M-6-.5C-7-6-3-8 0-8s7 2 6 7.5C4-1 3-3.5 2-4.5-1-3-4-3-6-.5z" fill="#d9dde2" />
      )}
      {hair === 'long' && (
        <path d="M-6.3 0C-7.5-6-3-8 0-8s7.5 2 6.3 8C5-1 3-3 0-4.5-3-3-5-1-6.3 0z" fill="#d9dde2" />
      )}
      {hair === 'curly' && (
        <path
          d="M-6.2-1a2.7 2.7 0 0 1 .3-4.2A3 3 0 0 1-2-7.7a3.2 3.2 0 0 1 5 .2 3 3 0 0 1 3.2 3A2.7 2.7 0 0 1 6.2-1C4-2-3.5-2-6.2-1z"
          fill="#d9dde2"
        />
      )}
      <circle cx="-2.2" cy="1" r="0.7" fill={INK} stroke="none" />
      <circle cx="2.2" cy="1" r="0.7" fill={INK} stroke="none" />
      <path d="M-1.8 3.2q1.8 1.5 3.6 0" fill="none" strokeWidth="0.8" />
    </g>
  );
}
