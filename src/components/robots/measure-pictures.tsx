import type { CSSProperties, ReactNode } from 'react';
import type { Measure } from '@/lib/robots/measures';
import type { SensorType } from '@/lib/robots/profile';
import {
  ROBOT_ABOVE,
  ROBOT_SIDE,
  ROBOT_WHEEL,
  type RobotPicture,
} from '@/lib/robots/robot-picture';
import { ROBOT_PARTS, SENSOR_PICTURES, WHEEL_PICTURES } from './part-pictures';

/**
 * How to measure, as small moving pictures (the maintainer's ask of 2026-12-30: "less text, icons
 * and moving pictures instead"). They do what the page's clip shows: two books and a ruler, a book
 * lying on top, a caliper that closes on the wheel. Drawn for MatPilot, with no words. The robot, its
 * wheel and its sensors are as they are (the maintainer's ask of 2027-01-01), from their 3D models.
 *
 * A picture is whole while it is still. Its parts with an `m-…` class come from where they are put
 * down (globals.css): first the books or the caliper, then the ruler, then the arrow grows; all in
 * one round that begins and ends at rest (src/hooks/useMeasureMoves.ts).
 */

const INK = '#22304a';
const PINK = '#e6007a';

/**
 * A picture's stage, and the round its parts move in. In a card wider than the picture its colour
 * fills the sides, and what lies beyond the edges (the table, the caliper's beam) goes on there.
 */
function Scene({ tint, children }: { tint: string; children: ReactNode }) {
  return (
    <svg
      className="measure-scene"
      viewBox="0 0 200 120"
      style={{ background: tint }}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** The length being measured: an arrow with two heads, level or upright, that grows from its start. */
function Span({ from, to }: { from: readonly [number, number]; to: readonly [number, number] }) {
  const upright = from[0] === to[0];
  const way = Math.sign(upright ? to[1] - from[1] : to[0] - from[0]) * 7;
  const [head, tail] = upright
    ? [`m-5 ${-way}l5 ${way} 5 ${-way}`, `m-5 ${way}l5 ${-way} 5 ${way}`]
    : [`m${-way} -5l${way} 5 ${-way} 5`, `m${way} -5l${-way} 5 ${way} 5`];
  const line = `M${from.join(' ')}L${to.join(' ')}${head}M${from.join(' ')}${tail}`;
  const start = upright ? (way > 0 ? '50% 0' : '50% 100%') : way > 0 ? '0 50%' : '100% 50%';
  return (
    <g
      className={upright ? 'm-tall' : 'm-wide'}
      style={{ transformOrigin: start } as CSSProperties}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={line} stroke="#fff" strokeWidth="8" />
      <path d={line} stroke={PINK} strokeWidth="3.6" />
    </g>
  );
}

/** A wooden ruler, its zero at (x, y); standing up, it is measured from its foot. */
function Ruler({
  x,
  y,
  length,
  up = false,
}: {
  x: number;
  y: number;
  length: number;
  up?: boolean;
}) {
  const ticks = Array.from({ length: Math.floor((length - 4) / 6) }, (_, i) => i * 6);
  return (
    <g transform={`translate(${x} ${y})${up ? ' rotate(-90)' : ''}`}>
      <rect width={length} height="17" rx="2.5" fill="#ffe08a" stroke="#d9a93a" />
      <path
        d={ticks.map((tick, i) => `M${tick + 1} 1v${i % 5 === 0 ? 9 : 5}`).join('')}
        stroke="#7a4b00"
        strokeWidth="1.4"
      />
    </g>
  );
}

/** A book standing on its edge, or lying flat: white pages in a coloured cover. */
function Book({
  x,
  y,
  width,
  height,
  fill,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
}) {
  return (
    <>
      <rect x={x} y={y} width={width} height={height} rx="1.5" fill={fill} />
      {width < height ? (
        <rect x={x + 2.4} y={y + 2.4} width={width - 4.8} height={height - 2.4} fill="#fff" />
      ) : (
        <rect x={x + 2.4} y={y + 2.4} width={width - 2.4} height={height - 4.8} fill="#fff" />
      )}
    </>
  );
}

/** The robot, its sizes in mm round the point between its wheels, on the floor. */
function Robot({ picture, opacity }: { picture: RobotPicture; opacity?: number }) {
  return (
    <image
      href={picture.src}
      x={picture.left}
      y={-picture.top}
      width={picture.right - picture.left}
      height={picture.top - picture.bottom}
      opacity={opacity}
    />
  );
}

/** How far forward and back of their axle the wheels are shown. */
const ROUND_WHEEL = ROBOT_WHEEL.radiusMm + 2;

/**
 * The robot from above, its front up: the point between its wheels is at (x, y), and `scale` is how
 * long 1 mm of it is.
 */
function RobotAbove({
  x = 0,
  y = 0,
  scale,
  turned = 0,
  pale = false,
  wheels = 'both',
}: {
  x?: number;
  y?: number;
  scale: number;
  turned?: number;
  /** Only its wheels matter: the rest is pale. */
  pale?: boolean;
  /** The wheel that matters; the other one is pale too. */
  wheels?: 'both' | 'left' | 'right';
}) {
  const clear =
    wheels === 'both' ? (pale ? (['left', 'right'] as const) : []) : ([wheels] as const);
  return (
    <g transform={`translate(${x} ${y}) rotate(${turned}) scale(${scale})`}>
      <Robot picture={ROBOT_ABOVE} {...(clear.length > 0 ? { opacity: 0.5 } : {})} />
      {clear.map((side) => {
        const from = side === 'left' ? ROBOT_ABOVE.left : ROBOT_ABOVE.right - ROBOT_WHEEL.widthMm;
        return (
          <svg
            key={side}
            x={from}
            y={-ROUND_WHEEL}
            width={ROBOT_WHEEL.widthMm}
            height={2 * ROUND_WHEEL}
            viewBox={`${from} ${-ROUND_WHEEL} ${ROBOT_WHEEL.widthMm} ${2 * ROUND_WHEEL}`}
          >
            <Robot picture={ROBOT_ABOVE} />
          </svg>
        );
      })}
    </g>
  );
}

/** The robot from the side, its front on the right, standing at (x, y): the wheel's middle is at x. */
function RobotSide({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <Robot picture={ROBOT_SIDE} />
    </g>
  );
}

/** From a wheel's edge down to the ruler. */
function Drop({ x, from, to }: { x: number; from: number; to: number }) {
  return (
    <g className="m-show">
      <path d={`M${x} ${from}V${to}`} stroke="#fff" strokeWidth="5" />
      <path d={`M${x} ${from}V${to}`} stroke={PINK} strokeWidth="2.2" strokeDasharray="4 3" />
      <circle cx={x} cy={from} r="4" fill={PINK} stroke="#fff" strokeWidth="1.5" />
    </g>
  );
}

const TABLE = <path d="M-200 98h600v80H-200z" fill="#000" fillOpacity="0.1" />;
const BODY = '#ffd9c2';
const WHEEL = '#cfe2f8';
const SENSOR = '#c4ece6';
const MORE = '#fff0bd';

/** A caliper over the wheel, its jaws on the wheel's two sides at `left` and `right`. */
function Caliper({ left, right }: { left: number; right: number }) {
  return (
    <>
      <path
        d={`M${left - 14} 8H400v13H${left}v52l-14-14z`}
        fill="#b4bec9"
        stroke="#7c8996"
        strokeLinejoin="round"
      />
      <g className="m-right">
        <path
          d={`M${right} 16h14v43l-14 14z`}
          fill="#95a2af"
          stroke="#7c8996"
          strokeLinejoin="round"
        />
        <rect x={right - 3} y="3" width="50" height="23" rx="4" fill={INK} />
        <rect x={right + 4} y="8" width="36" height="13" rx="2" fill="#cfeec4" />
        <path d={`M${right + 11} 14.5h7m4 0h7`} stroke={INK} strokeWidth="3" />
      </g>
    </>
  );
}

/** The left or the right wheel, and the sensor's place, are drawn as the numbers say. */
export interface PictureChange {
  /** The number is under zero: behind, or on the right. */
  readonly other?: boolean;
  /** Which sensor it is. */
  readonly sensor?: SensorType;
}

/**
 * Where a sensor is: the sensor itself, what it looks or feels with at (x, y). `SENSOR_EYES` is where that
 * is in its picture, from its left and top, in parts of the picture's width.
 */
const SENSOR_EYES: Readonly<Record<SensorType, readonly [number, number]>> = {
  color: [0.63, 0.6],
  distance: [0.59, 0.39],
  force: [0.99, 0.49],
};

function SensorAt({ x, y, type }: { x: number; y: number; type: SensorType }) {
  const size = 36;
  const eye = SENSOR_EYES[type];
  return (
    <image
      href={ROBOT_PARTS[SENSOR_PICTURES[type]]}
      x={x - eye[0] * size}
      y={y - eye[1] * size}
      width={size}
      height={size}
      preserveAspectRatio="xMinYMin meet"
    />
  );
}

const PICTURES: Readonly<Record<Measure, (change: PictureChange) => ReactNode>> = {
  width: () => (
    <Scene tint={BODY}>
      <RobotAbove x={100} y={50} scale={0.51} />
      <g className="m-left">
        <Book x={56.6} y={4} width={11} height={106} fill="#ef5350" />
      </g>
      <g className="m-right">
        <Book x={132.4} y={4} width={11} height={106} fill="#3cae6c" />
      </g>
      <g className="m-up">
        <Ruler x={67.6} y={100} length={118} />
      </g>
      <Span from={[70.6, 84]} to={[129.4, 84]} />
    </Scene>
  ),
  length: () => (
    <Scene tint={BODY}>
      <RobotAbove x={101.3} y={42} scale={0.57} turned={90} />
      <g className="m-left">
        <Book x={37.6} y={4} width={11} height={108} fill="#ef5350" />
      </g>
      <g className="m-right">
        <Book x={151.4} y={4} width={11} height={108} fill="#3cae6c" />
      </g>
      <g className="m-up">
        <Ruler x={48.6} y={100} length={136} />
      </g>
      <Span from={[51.6, 89]} to={[148.4, 89]} />
    </Scene>
  ),
  height: () => (
    <Scene tint={BODY}>
      {TABLE}
      <RobotSide x={91} y={104} scale={0.61} />
      <g className="m-down">
        <Book x={32} y={29.3} width={126} height={11} fill="#8b5cf6" />
      </g>
      <g className="m-right">
        <Ruler x={161} y={104} length={96} up />
      </g>
      <Span from={[152, 101]} to={[152, 43.5]} />
    </Scene>
  ),
  axle: () => (
    <Scene tint={BODY}>
      {TABLE}
      <RobotSide x={106} y={90} scale={0.61} />
      <g className="m-left">
        <Book x={38.6} y={14} width={11} height={101} fill="#ef5350" />
      </g>
      <g className="m-up">
        <Ruler x={49.6} y={100} length={130} />
      </g>
      <Drop x={106} from={73} to={101} />
      <Span from={[52.6, 73]} to={[101, 73]} />
    </Scene>
  ),
  diameter: () => (
    <Scene tint={WHEEL}>
      <image href={WHEEL_PICTURES.front} x="42" y="30" width="80" height="80" />
      <Caliper left={42} right={122} />
      <Span from={[46, 70]} to={[118, 70]} />
    </Scene>
  ),
  // Nearer than the whole wheel, so that how wide it is can be seen: its lower end is out of sight.
  wheelWidth: () => (
    <Scene tint={WHEEL}>
      <image href={WHEEL_PICTURES.edge} x="68" y="30" width="36" height="144" />
      <Caliper left={68} right={104} />
      <Span from={[72, 78]} to={[100, 78]} />
    </Scene>
  ),
  track: () => (
    <Scene tint={WHEEL}>
      <RobotAbove x={100} y={49} scale={0.53} pale />
      <g className="m-up">
        <Ruler x={66.3} y={99} length={118} />
      </g>
      <Drop x={66.3} from={49} to={100} />
      <Drop x={126.2} from={49} to={100} />
      <Span from={[70.5, 86]} to={[122, 86]} />
    </Scene>
  ),
  ahead: ({ other = false, sensor = 'color' }) => (
    <Scene tint={SENSOR}>
      <RobotAbove x={100} y={60} scale={0.6} pale />
      <path d="M52 60h96" stroke={INK} strokeWidth="2" strokeDasharray="4 4" />
      <SensorAt x={100} y={other ? 96 : 24} type={sensor} />
      <Span from={[125, other ? 64 : 56]} to={[125, other ? 96 : 24]} />
      <circle cx="100" cy="60" r="5" fill={PINK} stroke="#fff" strokeWidth="2" />
    </Scene>
  ),
  left: ({ other = false, sensor = 'color' }) => (
    <Scene tint={SENSOR}>
      <RobotAbove x={100} y={64} scale={0.6} pale />
      <path d="M100 4v112" stroke={INK} strokeWidth="2" strokeDasharray="4 4" />
      <SensorAt x={other ? 138 : 62} y={24} type={sensor} />
      <Span from={[other ? 104 : 96, 48]} to={[other ? 138 : 62, 48]} />
      <circle cx="100" cy="64" r="5" fill={PINK} stroke="#fff" strokeWidth="2" />
    </Scene>
  ),
};

/** How to measure one length. */
export function MeasureScene({ measure, ...change }: { measure: Measure } & PictureChange) {
  return PICTURES[measure](change);
}

/** The robot on a kitchen scale. */
export function WeighScene() {
  return (
    <Scene tint={MORE}>
      <path d="M58 104l8-18h68l8 18z" fill="#5d6b80" />
      <rect x="48" y="79" width="104" height="8" rx="4" fill={INK} />
      <circle cx="100" cy="97" r="13" fill="#fff" stroke={INK} strokeWidth="2.5" />
      <g className="m-needle" style={{ transformOrigin: '100px 97px' }}>
        <path d="M100 97l6.5-7" stroke={PINK} strokeWidth="3" strokeLinecap="round" />
      </g>
      <g className="m-down">
        <RobotSide x={101} y={79} scale={0.62} />
      </g>
    </Scene>
  );
}

/** One metre straight ahead: the robot ends a little beside the line. */
export function DriftScene() {
  return (
    <Scene tint={MORE}>
      <path d="M14 44h184" stroke={INK} strokeWidth="2.5" strokeDasharray="7 6" />
      <path d="M30 34v20M160 34v20" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M30 44C80 44 120 52 160 82" fill="none" stroke="#fff" strokeWidth="3" />
      <g className="m-drive">
        <RobotAbove x={160} y={82} scale={0.25} turned={106} />
      </g>
      <Span from={[191, 47]} to={[191, 80]} />
    </Scene>
  );
}

/** A quarter turn: the robot ends a little past it. */
export function TurnScene() {
  return (
    <Scene tint={MORE}>
      <path d="M76 58V4M76 58h104" stroke={INK} strokeWidth="2.5" strokeDasharray="7 6" />
      <path d="M76 58L176 88" stroke={PINK} strokeWidth="2.5" strokeDasharray="4 3" />
      <g className="m-turn" style={{ transformOrigin: '76px 58px' }}>
        <RobotAbove x={76} y={58} scale={0.46} turned={107} />
      </g>
      <g className="m-show" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M164 60q1 11-3 21m-6-5l5.5 6.5 6.5-5" stroke="#fff" strokeWidth="8" />
        <path d="M164 60q1 11-3 21m-6-5l5.5 6.5 6.5-5" stroke={PINK} strokeWidth="3.6" />
      </g>
    </Scene>
  );
}

/** Which motor turns this wheel: its cable goes to the port with the letter. */
export function WheelPortScene({ side, port }: { side: 'left' | 'right'; port: string }) {
  const left = side === 'left';
  const x = left ? 34 : 166;
  const cable = left ? 'M65 72C50 77 34 74 34 52' : 'M135 72C150 77 166 74 166 52';
  return (
    <Scene tint="#ffd3e1">
      <RobotAbove x={100} y={60} scale={0.6} wheels={side} />
      <path d={cable} fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path
        className="m-cable"
        d={cable}
        fill="none"
        stroke="#ffc531"
        strokeWidth="2.5"
        strokeDasharray="5 7"
      />
      <PortLetter x={x} y={32} port={port} />
    </Scene>
  );
}

/** A port of the hub, with its letter. */
function PortLetter({ x, y, port }: { x: number; y: number; port: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x="-21"
        y="-21"
        width="42"
        height="42"
        rx="9"
        fill={INK}
        stroke="#fff"
        strokeWidth="2.5"
      />
      <text y="10" fill="#fff" fontSize="28" fontWeight="800" textAnchor="middle">
        {port}
      </text>
    </g>
  );
}
