import type { CSSProperties, ReactNode } from 'react';
import type { Measure } from '@/lib/robots/measures';

/**
 * How to measure, as small moving pictures (the maintainer's ask of 2026-12-30: "less text, icons
 * and moving pictures instead"). They do what the page's clip shows: two books and a ruler, a book
 * lying on top, a caliper that closes on the wheel. Drawn for MatPilot, with no words and no LEGO®
 * element.
 *
 * A picture is whole while it is still. Its parts with an `m-…` class come from where they are put
 * down (globals.css): first the books or the caliper, then the ruler, then the arrow grows; all in
 * one round that begins and ends at rest (src/hooks/useMeasureMoves.ts).
 */

const INK = '#22304a';
const TYRE = '#57bfd0';
const TREAD = '#2b8fa1';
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

/** The robot from above, its front up: the point between its wheels is at (x, y). */
export function RobotAbove({
  x = 0,
  y = 0,
  size = 1,
  turned = 0,
  pale = false,
  claw = true,
  face = true,
  wheels = 'both',
}: {
  x?: number;
  y?: number;
  size?: number;
  turned?: number;
  /** Only its wheels matter: the rest is pale. */
  pale?: boolean;
  claw?: boolean;
  /** None where an arrow would go over it. */
  face?: boolean;
  /** The wheel that is lit up; the other one is grey. */
  wheels?: 'both' | 'left' | 'right';
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turned}) scale(${size})`}>
      <g opacity={pale ? 0.45 : 1}>
        {claw && (
          <path
            d="M0-26v-8M-10-46v8l5 4h10l5-4v-8"
            fill="none"
            stroke={INK}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        <rect x="-24" y="-28" width="48" height="62" rx="9" fill="#fff" stroke="#b9c4d0" />
        <rect x="-24" y="-28" width="48" height="11" rx="5.5" fill="#ffc531" />
        <rect x="-16" y="-10" width="32" height="24" rx="6" fill={INK} />
        {face && (
          <>
            <circle cx="-7" cy="-2" r="3" fill="#7ff0ff" />
            <circle cx="7" cy="-2" r="3" fill="#7ff0ff" />
            <path d="M-4.5 5q4.5 3.6 9 0" fill="none" stroke="#7ff0ff" strokeWidth="2" />
          </>
        )}
      </g>
      {([-1, 1] as const).map((side) => {
        const lit = wheels === 'both' || (wheels === 'left') === side < 0;
        return (
          <g key={side} transform={`translate(${side * 30.5} 0)`}>
            <rect x="-5.5" y="-15" width="11" height="30" rx="4" fill={lit ? TYRE : '#aeb8c2'} />
            <path
              d="M-5-8.5h10M-5-3h10M-5 3h10M-5 8.5h10"
              stroke={lit ? TREAD : '#8a96a3'}
              strokeWidth="1.6"
            />
          </g>
        );
      })}
    </g>
  );
}

/** The robot from the side, its front on the right, standing at (x, y): the wheel's middle is at x. */
function RobotSide({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M34-38h12v28h13"
        fill="none"
        stroke={INK}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="-33" cy="-6.5" r="6.5" fill="#8a96a3" />
      <rect x="-44" y="-50" width="80" height="35" rx="7" fill="#fff" stroke="#b9c4d0" />
      <rect x="-44" y="-26" width="80" height="11" rx="5.5" fill="#ffc531" />
      <rect x="-36" y="-64" width="46" height="18" rx="5" fill={INK} />
      <circle cx="-2" cy="-55" r="2.8" fill="#7ff0ff" />
      <circle cx="-13" cy="-55" r="2.8" fill="#7ff0ff" />
      <circle cx="0" cy="-17" r="17" fill={TYRE} />
      <circle cx="0" cy="-17" r="10.5" fill={INK} />
      <circle cx="0" cy="-17" r="3" fill="#fff" />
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
}

const PICTURES: Readonly<Record<Measure, (change: PictureChange) => ReactNode>> = {
  width: () => (
    <Scene tint={BODY}>
      <RobotAbove x={100} y={49} size={0.95} />
      <g className="m-left">
        <Book x={55} y={12} width={11} height={98} fill="#ef5350" />
      </g>
      <g className="m-right">
        <Book x={134} y={12} width={11} height={98} fill="#3cae6c" />
      </g>
      <g className="m-up">
        <Ruler x={66} y={99} length={118} />
      </g>
      <Span from={[69, 90]} to={[131, 90]} />
    </Scene>
  ),
  length: () => (
    <Scene tint={BODY}>
      <RobotAbove x={93} y={42} size={0.92} turned={90} />
      <g className="m-left">
        <Book x={50} y={6} width={11} height={106} fill="#ef5350" />
      </g>
      <g className="m-right">
        <Book x={137} y={6} width={11} height={106} fill="#3cae6c" />
      </g>
      <g className="m-up">
        <Ruler x={61} y={99} length={124} />
      </g>
      <Span from={[64, 88]} to={[134, 88]} />
    </Scene>
  ),
  height: () => (
    <Scene tint={BODY}>
      {TABLE}
      <RobotSide x={82} y={104} />
      <g className="m-down">
        <Book x={42} y={29} width={119} height={11} fill="#8b5cf6" />
      </g>
      <g className="m-right">
        <Ruler x={163} y={104} length={96} up />
      </g>
      <Span from={[152, 103]} to={[152, 43]} />
    </Scene>
  ),
  axle: () => (
    <Scene tint={BODY}>
      {TABLE}
      <RobotSide x={96} y={88} />
      <g className="m-left">
        <Book x={41} y={16} width={11} height={98} fill="#ef5350" />
      </g>
      <g className="m-up">
        <Ruler x={52} y={98} length={130} />
      </g>
      <Drop x={96} from={71} to={99} />
      <Span from={[55, 71]} to={[91, 71]} />
    </Scene>
  ),
  diameter: () => (
    <Scene tint={WHEEL}>
      <circle cx="82" cy="70" r="40" fill={TYRE} />
      <circle cx="82" cy="70" r="33" fill="none" stroke={TREAD} strokeWidth="1.6" />
      <circle cx="82" cy="70" r="26" fill={INK} />
      <path d="M82 48v44M60 70h44" stroke="#5d6b80" strokeWidth="6" />
      <Caliper left={42} right={122} />
      <Span from={[46, 70]} to={[118, 70]} />
    </Scene>
  ),
  wheelWidth: () => (
    <Scene tint={WHEEL}>
      <rect x="70" y="26" width="32" height="88" rx="10" fill={TYRE} />
      <path
        d="M71 38h30M71 48h30M71 58h30M71 82h30M71 92h30M71 102h30"
        stroke={TREAD}
        strokeWidth="2"
      />
      <Caliper left={70} right={102} />
      <Span from={[74, 70]} to={[98, 70]} />
    </Scene>
  ),
  track: () => (
    <Scene tint={WHEEL}>
      <RobotAbove x={100} y={49} size={0.98} pale />
      <g className="m-up">
        <Ruler x={64.7} y={99} length={118} />
      </g>
      <Drop x={64.7} from={49} to={100} />
      <Drop x={124.5} from={49} to={100} />
      <Span from={[69, 86]} to={[120, 86]} />
    </Scene>
  ),
  ahead: ({ other = false }) => (
    <Scene tint={SENSOR}>
      <RobotAbove x={100} y={62} size={1.35} pale claw={false} face={false} />
      <path d="M58 62h84" stroke={INK} strokeWidth="2" strokeDasharray="4 4" />
      <SensorDot x={100} y={other ? 97 : 27} />
      <Span from={[100, other ? 66 : 58]} to={[100, other ? 86 : 38]} />
      <circle cx="100" cy="62" r="5" fill={PINK} stroke="#fff" strokeWidth="2" />
    </Scene>
  ),
  left: ({ other = false }) => (
    <Scene tint={SENSOR}>
      <RobotAbove x={100} y={72} size={1.35} pale claw={false} face={false} />
      <path d="M100 8v104" stroke={INK} strokeWidth="2" strokeDasharray="4 4" />
      <SensorDot x={other ? 132 : 68} y={26} />
      <Span from={[other ? 103 : 97, 26]} to={[other ? 121 : 79, 26]} />
      <circle cx="100" cy="72" r="5" fill={PINK} stroke="#fff" strokeWidth="2" />
    </Scene>
  ),
};

/** Where a sensor is. */
function SensorDot({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x="-10"
        y="-10"
        width="20"
        height="20"
        rx="4"
        fill={INK}
        stroke="#fff"
        strokeWidth="1.5"
      />
      <circle r="4.5" fill="#7ff0ff" />
    </g>
  );
}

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
        <RobotSide x={97} y={79} />
      </g>
    </Scene>
  );
}

/** One metre straight ahead: the robot ends a little beside the line. */
export function DriftScene() {
  return (
    <Scene tint={MORE}>
      <path d="M14 44h172" stroke={INK} strokeWidth="2.5" strokeDasharray="7 6" />
      <path d="M30 34v20M160 34v20" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M30 44C80 44 120 52 160 82" fill="none" stroke="#fff" strokeWidth="3" />
      <g className="m-drive">
        <RobotAbove x={160} y={82} size={0.62} turned={106} claw={false} />
      </g>
      <Span from={[178, 47]} to={[178, 80]} />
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
        <RobotAbove x={76} y={58} size={0.86} turned={107} claw={false} />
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
  const cable = left ? 'M69 82C52 82 34 78 34 52' : 'M131 82C148 82 166 78 166 52';
  return (
    <Scene tint="#ffd3e1">
      <RobotAbove x={100} y={64} size={1.12} wheels={side} />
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
