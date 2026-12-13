/**
 * Drawings for the Docs' Lines and walls page: why the Mats page's moves that find the robot's
 * place again work (ADR 0021). Each is a row of small steps, drawn here in millimetres, seen from
 * above, so they need no image files. The mat stays light in both themes, as a real mat is; the
 * colours are the `--dg-*` tokens in globals.css. The words under each step say the same thing,
 * for a screen reader and for the Docs search.
 *
 * The robot is the Docs pictures' Rover (scripts/docs-pictures/docs_pictures.py): 160 × 200 mm,
 * its axle 70 mm from the back, its colour sensors 110 mm ahead of the axle.
 */
import type { ReactNode } from 'react';
import { WALL_APPROACH_MM } from '@/lib/mats/path';
import { WALL_SECONDS_DEFAULT } from '@/lib/robots/wall-program';

/**
 * A drawing's words in another language (ADR 0029; the Thai is ./th/PlaceDiagramsTh.tsx): its
 * caption, and each step's description for a screen reader (`label`) and the words under it, in
 * order. `mm` is the unit written on a drawing. Without it, a drawing says its words in English.
 */
export interface DiagramText {
  readonly caption: ReactNode;
  readonly steps: readonly { readonly label: string; readonly words: ReactNode }[];
  readonly mm?: string;
}

/** Step `index`'s words, for a `<Step>`. */
const stepText = (text: DiagramText, index: number) =>
  text.steps[index] ?? { label: '', words: null };

type Point = readonly [number, number];

/** What a colour sensor sees: the line, the mat beside it, or half of each (its edge). */
type Sees = 'line' | 'mat' | 'edge';

interface SensorSpot {
  /** Across the robot, mm: negative is its left. */
  readonly x: number;
  readonly sees: Sees;
  readonly label?: string;
  /** Which side of the sensor its label goes; the outer side by default. */
  readonly side?: 'left' | 'right';
}

/** An arrow from `from` to `to`, curved through `via` when given. */
function Arrow({
  from,
  to,
  via,
  kind = 'go',
}: {
  from: Point;
  to: Point;
  via?: Point;
  kind?: 'go' | 'wrong' | 'move';
}) {
  const [tx, ty] = to;
  const [bx, by] = via ?? from;
  const length = Math.hypot(tx - bx, ty - by) || 1;
  const ux = (tx - bx) / length;
  const uy = (ty - by) / length;
  const head = 16;
  const half = 9;
  const base: Point = [tx - ux * head, ty - uy * head];
  const d = via
    ? `M${from[0]} ${from[1]} Q${via[0]} ${via[1]} ${base[0]} ${base[1]}`
    : `M${from[0]} ${from[1]} L${base[0]} ${base[1]}`;
  return (
    <g className={`dg-arrow dg-arrow-${kind}`}>
      {/* A light edge under it, so it shows over the line too. */}
      <path className="dg-casing" d={d} />
      <path d={d} />
      <polygon
        points={`${tx},${ty} ${base[0] - uy * half},${base[1] + ux * half} ${base[0] + uy * half},${base[1] - ux * half}`}
      />
    </g>
  );
}

/** A wheel's arrow (it drives) or its pause sign (it waits), beside the wheel, in the robot's frame. */
function WheelSign({ side, sign }: { side: -1 | 1; sign: 'go' | 'wait' }) {
  const x = side * 100;
  return sign === 'go' ? (
    <Arrow from={[x, 30]} to={[x, -46]} />
  ) : (
    <g className="dg-wait">
      <rect x={x - 9} y={-16} width={6} height={30} rx={2} />
      <rect x={x + 3} y={-16} width={6} height={30} rx={2} />
    </g>
  );
}

/**
 * The robot seen from above, its axle at (x, y) mm, turned `turn` degrees clockwise from facing
 * up, with its colour sensors (dark: it sees the line; white: the mat; grey: the line's edge).
 */
function Robot({
  x,
  y,
  turn = 0,
  sensors = [],
  wheels,
}: {
  x: number;
  y: number;
  turn?: number;
  sensors?: readonly SensorSpot[];
  wheels?: { readonly left?: 'go' | 'wait'; readonly right?: 'go' | 'wait' };
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <rect className="dg-robot" x={-80} y={-130} width={160} height={200} rx={14} />
      <rect className="dg-wheel" x={-63} y={-28} width={14} height={56} rx={4} />
      <rect className="dg-wheel" x={49} y={-28} width={14} height={56} rx={4} />
      <path className="dg-nose" d="M-18 -66 L0 -84 L18 -66" />
      {sensors.map((sensor) => {
        const right = (sensor.side ?? (sensor.x < 0 ? 'left' : 'right')) === 'right';
        return (
          <g key={sensor.x}>
            <circle className={`dg-sensor dg-sees-${sensor.sees}`} cx={sensor.x} cy={-110} r={7} />
            {sensor.label && (
              <text
                className="dg-label"
                x={sensor.x + (right ? 13 : -13)}
                y={-102}
                textAnchor={right ? 'start' : 'end'}
              >
                {sensor.label}
              </text>
            )}
          </g>
        );
      })}
      {wheels?.left && <WheelSign side={-1} sign={wheels.left} />}
      {wheels?.right && <WheelSign side={1} sign={wheels.right} />}
    </g>
  );
}

/** One step of a drawing: the picture, in mm, and what it shows. */
function Step({
  number,
  view,
  label,
  children,
  words,
}: {
  number: number;
  /** The viewBox, mm: x, y, width, height. */
  view: readonly [number, number, number, number];
  /** What the picture shows, for a screen reader. */
  label: string;
  children: ReactNode;
  words: ReactNode;
}) {
  const [x, y, width, height] = view;
  return (
    <div className="doc-diagram-step">
      <svg viewBox={`${x} ${y} ${width} ${height}`} role="img" aria-label={label} focusable="false">
        <rect className="dg-mat" x={x} y={y} width={width} height={height} />
        {children}
      </svg>
      <p>
        <span className="doc-diagram-number">{number}</span> {words}
      </p>
    </div>
  );
}

function Diagram({ caption, children }: { caption: ReactNode; children: ReactNode }) {
  return (
    <figure className="doc-diagram">
      <div className="doc-diagram-steps">{children}</div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** A line 20 mm wide running up the picture, x = -10 to 10 mm. */
const UpLine = ({ y, height }: { y: number; height: number }) => (
  <rect className="dg-line" x={-10} y={y} width={20} height={height} />
);

/** Following one edge of the line with one colour sensor: which edge is which. */
export function EdgeDiagram({ text }: { text?: DiagramText }) {
  const view = [-110, -215, 220, 235] as const;
  const t: DiagramText = text ?? {
    caption:
      'One sensor on an edge sees half line and half mat. When it reads lighter, the robot steers towards the line; when it reads darker, away from it. So the sensor stays on the edge.',
    steps: [
      {
        label:
          'The robot follows the line’s left edge: its sensor is on the left edge, with the line on the sensor’s right.',
        words: (
          <>
            <strong>On its left edge</strong>: the line is on the sensor’s right, seen the way the
            robot drives.
          </>
        ),
      },
      {
        label:
          'The robot follows the line’s right edge: its sensor is on the right edge, with the line on the sensor’s left.',
        words: (
          <>
            <strong>On its right edge</strong>: the other way round, the line is on the sensor’s
            left.
          </>
        ),
      },
    ],
  };
  return (
    <Diagram caption={t.caption}>
      <Step number={1} view={view} {...stepText(t, 0)}>
        <UpLine y={-215} height={235} />
        <Robot x={-10} y={0} sensors={[{ x: 0, sees: 'edge', label: 'D', side: 'left' }]} />
      </Step>
      <Step number={2} view={view} {...stepText(t, 1)}>
        <UpLine y={-215} height={235} />
        <Robot x={10} y={0} sensors={[{ x: 0, sees: 'edge', label: 'D', side: 'right' }]} />
      </Step>
    </Diagram>
  );
}

/** Following with two sensors: the one that sees the line steers the robot towards it. */
export function BetweenDiagram({ text }: { text?: DiagramText }) {
  const view = [-110, -215, 220, 235] as const;
  const t: DiagramText = text ?? {
    caption:
      'The robot steers so both sensors read the same, which keeps the line in the middle, between them. Here C is on the left and D on the right, about one and a half times the line’s width apart.',
    steps: [
      {
        label:
          'The robot has drifted left: sensor D, on its right, is over the line and reads darker than C. An arrow shows the robot steering right.',
        words: (
          <>
            <strong>Too far left</strong>: D sees the line and reads darker than C, so the robot
            steers right, towards D.
          </>
        ),
      },
      {
        label:
          'The robot is in the middle: sensors C and D both see the mat beside the line and read the same. An arrow points straight on.',
        words: (
          <>
            <strong>In the middle</strong>: C and D both see the mat beside the line and read the
            same, so it drives straight on.
          </>
        ),
      },
      {
        label:
          'The robot has drifted right: sensor C, on its left, is over the line. An arrow shows the robot steering left.',
        words: (
          <>
            <strong>Too far right</strong>: C sees the line, so the robot steers left, towards C.
          </>
        ),
      },
    ],
  };
  const robot = (offset: number, left: Sees, right: Sees) => (
    <Robot
      x={offset}
      y={0}
      sensors={[
        { x: -16, sees: left, label: 'C' },
        { x: 16, sees: right, label: 'D' },
      ]}
    />
  );
  return (
    <Diagram caption={t.caption}>
      <Step number={1} view={view} {...stepText(t, 0)}>
        <UpLine y={-215} height={235} />
        {robot(-12, 'mat', 'line')}
        <Arrow from={[-12, -150]} via={[-12, -195]} to={[40, -205]} />
      </Step>
      <Step number={2} view={view} {...stepText(t, 1)}>
        <UpLine y={-215} height={235} />
        {robot(0, 'mat', 'mat')}
        <Arrow from={[0, -150]} to={[0, -208]} />
      </Step>
      <Step number={3} view={view} {...stepText(t, 2)}>
        <UpLine y={-215} height={235} />
        {robot(12, 'line', 'mat')}
        <Arrow from={[12, -150]} via={[12, -195]} to={[-40, -205]} />
      </Step>
    </Diagram>
  );
}

/** A junction where a branch leaves the line to the right: why a follower takes the branch. */
export function JunctionDiagram({ text }: { text?: DiagramText }) {
  const close = [-110, -215, 220, 235] as const;
  const far = [-220, -470, 440, 520] as const;
  // The branch leaves the line's right side and curves away up to the right.
  const branchNear = 'M0 -20 Q0 -130 110 -230';
  const branchFar = 'M0 -170 Q0 -300 230 -480';
  const t: DiagramText = text ?? {
    caption:
      'At a junction where the lines split ahead: stop, then drive through. This works the same way with one sensor on an edge: a sensor on the right edge follows a branch to the right.',
    steps: [
      {
        label:
          'Close up at a junction: a branch leaves the line to the right. Sensor D is over the branch and reads darker than C, so the robot steers right, towards the branch.',
        words: (
          <>
            Where a branch leaves the line, D sees the branch, so the robot steers towards it, just
            as it would on a curve.
          </>
        ),
      },
      {
        label:
          'The same junction from further away. The robot follows on into it, and its path, drawn in orange, curves away along the branch.',
        words: <>So a robot that follows on into the junction takes the branch.</>,
      },
      {
        label:
          'The same junction. The robot follows the line up to the junction and stops there, drives straight through it, then follows on along the straight line, drawn in green.',
        words: (
          <>
            Instead, stop at the junction (“until both see a crossing line”), drive through it with
            a short <strong>Forward</strong>, then follow on.
          </>
        ),
      },
    ],
  };
  return (
    <Diagram caption={t.caption}>
      <Step number={1} view={close} {...stepText(t, 0)}>
        <UpLine y={-215} height={235} />
        <path className="dg-line-path" d={branchNear} />
        <Robot
          x={0}
          y={0}
          sensors={[
            { x: -16, sees: 'mat', label: 'C' },
            { x: 16, sees: 'line', label: 'D' },
          ]}
        />
        <Arrow from={[0, -150]} via={[0, -195]} to={[52, -205]} />
      </Step>
      <Step number={2} view={far} {...stepText(t, 1)}>
        <UpLine y={-470} height={520} />
        <path className="dg-line-path" d={branchFar} />
        <Robot x={0} y={-20} />
        <Arrow from={[0, -150]} via={[0, -300]} to={[195, -452]} kind="wrong" />
      </Step>
      <Step number={3} view={far} {...stepText(t, 2)}>
        <UpLine y={-470} height={520} />
        <path className="dg-line-path" d={branchFar} />
        <Robot x={0} y={-20} />
        <Arrow from={[0, -150]} to={[0, -200]} />
        <rect className="dg-stop" x={-34} y={-206} width={68} height={10} rx={4} />
        <Arrow from={[0, -212]} to={[0, -300]} kind="move" />
        <Arrow from={[0, -310]} to={[0, -455]} />
      </Step>
    </Diagram>
  );
}

/** Line up: each wheel creeps to the line under its own side's sensor. */
export function LineUpDiagram({ text }: { text?: DiagramText }) {
  const view = [-150, -215, 300, 300] as const;
  // The line across the top: its lower edge, where the sensors stop, is at y = -160.
  const line = <rect className="dg-line" x={-150} y={-180} width={300} height={20} />;
  const sensors = (left: Sees, right: Sees): readonly SensorSpot[] => [
    { x: -40, sees: left, label: 'C' },
    { x: 40, sees: right, label: 'D' },
  ];
  const t: DiagramText = text ?? {
    caption:
      'Each wheel creeps to the line under its own side’s sensor, so the robot ends square to the line. It needs two colour sensors looking down, one on each side.',
    steps: [
      {
        label:
          'The robot is close to the line, turned a little to the right, so its left sensor C is nearer the line. Both wheels creep forward.',
        words: <>Close to the line and roughly facing it, both wheels creep forward.</>,
      },
      {
        label:
          'Sensor C is on the line’s edge, so the left wheel waits. The right wheel creeps on, turning the robot towards square.',
        words: (
          <>
            C is on the line’s edge, so its wheel waits there. The other wheel creeps on. (A wheel
            backs up a little if its sensor goes over the edge.)
          </>
        ),
      },
      {
        label: 'Both sensors are on the line’s edge and the robot is square to the line.',
        words: <>Both sensors are on the edge: the robot is square to the line.</>,
      },
    ],
  };
  return (
    <Diagram caption={t.caption}>
      <Step number={1} view={view} {...stepText(t, 0)}>
        {line}
        <Robot
          x={0}
          y={-18}
          turn={15}
          sensors={sensors('mat', 'mat')}
          wheels={{ left: 'go', right: 'go' }}
        />
      </Step>
      <Step number={2} view={view} {...stepText(t, 1)}>
        {line}
        <Robot
          x={0}
          y={-46}
          turn={7}
          sensors={sensors('edge', 'mat')}
          wheels={{ left: 'wait', right: 'go' }}
        />
      </Step>
      <Step number={3} view={view} {...stepText(t, 2)}>
        {line}
        <Robot
          x={0}
          y={-50}
          sensors={sensors('edge', 'edge')}
          wheels={{ left: 'wait', right: 'wait' }}
        />
      </Step>
    </Diagram>
  );
}

/** Wall: driving close, then pushing until the robot lies flat against the wall. */
export function WallDiagram({ text }: { text?: DiagramText }) {
  const view = [-150, -230, 300, 300] as const;
  // The wall along the bottom; the mat ends at y = 40.
  const wall = <rect className="dg-wall" x={-150} y={40} width={300} height={30} />;
  // Wall stops this far short of the wall (path.ts), then pushes for this long (wall-program.ts).
  const gap = WALL_APPROACH_MM;
  const push = WALL_SECONDS_DEFAULT === 1 ? 'a second' : `${WALL_SECONDS_DEFAULT} seconds`;
  // Turned 10°, the robot's back right corner is this far behind its axle, mm.
  const corner = 80 * Math.sin(Math.PI / 18) + 70 * Math.cos(Math.PI / 18);
  const t: DiagramText = text ?? {
    caption:
      'Squaring up on the wall: pushing turns the robot until its back lies flat against the wall. How flat depends on the robot: a flat back or a bumper helps.',
    steps: [
      {
        label: `The robot, turned a little, has backed up towards the wall and stopped with its nearest corner ${gap} millimetres from it.`,
        words: <>It backs up towards the wall and stops {gap} mm short of it.</>,
      },
      {
        label:
          'Both wheels push the robot backward. Its back right corner touches the wall first, and the robot turns about that corner.',
        words: (
          <>
            Both wheels push for {push}. One corner meets the wall first, and the robot turns about
            it.
          </>
        ),
      },
      {
        label:
          'The robot’s back lies flat against the wall. It faces straight away from the wall, at a known distance from it.',
        words: (
          <>
            Flat against the wall: it faces straight away from it, a known distance away. Every move
            after it starts from there.
          </>
        ),
      },
    ],
  };
  return (
    <Diagram caption={t.caption}>
      <Step number={1} view={view} {...stepText(t, 0)}>
        {wall}
        <Robot x={0} y={40 - gap - corner} turn={10} />
        <g className="dg-measure">
          <path d={`M67 ${40 - gap} V40 M55 ${40 - gap} H79 M55 40 H79`} />
          <text className="dg-label" x={52} y={34} textAnchor="end">
            {t.mm ? `${gap} ${t.mm}` : <>{gap} mm</>}
          </text>
        </g>
      </Step>
      <Step number={2} view={view} {...stepText(t, 1)}>
        {wall}
        <Robot x={-7} y={-37} turn={5} />
        <circle className="dg-touch" cx={67} cy={40} r={9} />
        <Arrow from={[-122, -25]} via={[-136, 10]} to={[-112, 36]} kind="move" />
      </Step>
      <Step number={3} view={view} {...stepText(t, 2)}>
        {wall}
        <Robot x={-13} y={-30} />
      </Step>
    </Diagram>
  );
}
