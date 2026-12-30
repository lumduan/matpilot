import type { CSSProperties, ReactNode } from 'react';
import { Robot } from '@/components/home/pictures';
import { inkOn, type PictureColour } from '@/lib/mats/area-colour';
import type { AreaKind } from '@/lib/mats/mat';
import type { NewItemKind, PathItem } from '@/lib/mats/path';

/**
 * The little pictures of the Mats page's side panel (the maintainer's ask of 2026-12-30: "pictures a
 * child understands at a look, with colours"). Each is one drawing of lines on a 24 × 24 square, in
 * the colour it is drawn with; what belongs together has shades of one colour, and what does not has
 * another. Decoration only: the word beside or under it is the button's name.
 */
export type PanelPictureName =
  | 'mat'
  | 'path'
  | 'play'
  | 'stop'
  | 'move'
  | 'ruler'
  | 'area'
  | AreaKind
  | 'forward'
  | 'backward'
  | 'point'
  | 'turnRight'
  | 'turnLeft'
  | 'wait'
  | 'speed'
  | 'follow'
  | 'toLine'
  | 'lineUp'
  | 'wall'
  | 'robot'
  | 'blocks'
  | 'file'
  | 'plus'
  | 'undo'
  | 'bin'
  | 'pencil'
  | 'cup'
  | 'bump'
  | 'wobble'
  | 'place'
  | 'sure'
  | 'tick'
  | 'toPoint'
  | 'backToPoint'
  | 'down'
  // The Robots page's (src/components/robots/).
  | 'up'
  | 'left'
  | 'right'
  | 'floor'
  | 'sky'
  | 'copy'
  | 'body'
  | 'wheel'
  | 'motor'
  | 'motorLarge'
  | 'motorSmall'
  | 'claw'
  | 'sensor'
  | 'distance'
  | 'touch'
  | 'hub'
  | 'mirrored'
  | 'wrongWay'
  | 'model'
  | 'floorTest'
  | 'size'
  | 'turnRoom'
  | 'oneTurn'
  | 'more';

const SOLID = { fill: 'currentColor' } as const;

const PICTURES: Readonly<Record<PanelPictureName, ReactNode>> = {
  mat: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M6 15.5c4 0 2-7 6-7h5" />
    </>
  ),
  path: (
    <>
      <circle cx="5" cy="19" r="2" />
      <circle cx="19" cy="5" r="2" />
      <path d="M7 19h6a4 4 0 0 0 0-8h-2a3 3 0 0 1 0-6h6" />
    </>
  ),
  play: <path d="M7 4l13 8-13 8z" {...SOLID} />,
  stop: <rect x="5" y="5" width="14" height="14" rx="2" {...SOLID} />,
  move: <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />,
  ruler: <path d="M3 15.5L15.5 3 21 8.5 8.5 21zM7 11.5l2.2 2.2M10 8.5l3 3M13 5.5l2.2 2.2" />,
  area: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1.5" strokeDasharray="3.5 3" />
      <path d="M12 9v6M9 12h6" />
    </>
  ),
  start: <path d="M6 21V4h12l-3.5 4 3.5 4H6" />,
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.8" {...SOLID} />
    </>
  ),
  avoid: (
    <>
      <circle cx="12" cy="12" r="10.5" {...SOLID} />
      <path d="M7 12h10" stroke="#fff" strokeWidth="4" />
    </>
  ),
  object: <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />,
  other: (
    <>
      <path d="M4 4h8l8.5 8.5-8 8L4 12z" />
      <circle cx="8.3" cy="8.3" r="1.2" {...SOLID} />
    </>
  ),
  forward: (
    <>
      <rect x="7.5" y="12" width="9" height="8.5" rx="2" {...SOLID} />
      <path d="M5 14v4.5M19 14v4.5M12 9V2.5M8.8 5.5L12 2.5l3.2 3" />
    </>
  ),
  backward: (
    <>
      <rect x="7.5" y="3.5" width="9" height="8.5" rx="2" {...SOLID} />
      <path d="M5 5.5V10M19 5.5V10M12 15v6.5M8.8 18.5l3.2 3 3.2-3" />
    </>
  ),
  point: (
    <>
      <path d="M12 21.5S5 15.3 5 10a7 7 0 0 1 14 0c0 5.3-7 11.5-7 11.5z" />
      <circle cx="12" cy="10" r="2.2" {...SOLID} />
    </>
  ),
  turnRight: <path d="M19 13a7.5 7.5 0 1 1-3-7M14.5 2.5l1.8 3.7-3.8 1.5" />,
  turnLeft: <path d="M5 13a7.5 7.5 0 1 0 3-7M9.5 2.5L7.7 6.2l3.8 1.5" />,
  wait: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5.2l3.5 2" />
    </>
  ),
  speed: (
    <>
      <path d="M4 18a9.3 9.3 0 1 1 16 0M12 15l4.5-5.5" />
      <circle cx="12" cy="15" r="1.2" {...SOLID} />
    </>
  ),
  follow: <path d="M3 20c6 0 4-8 9-8s3-8 9-8" strokeWidth="3.4" />,
  toLine: (
    <>
      <path d="M2.5 12H14M10 8l4 4-4 4" />
      <path d="M19.5 3.5v17" strokeWidth="3.8" />
    </>
  ),
  lineUp: (
    <>
      <rect x="6.5" y="4" width="11" height="9" rx="2" {...SOLID} />
      <path d="M8.5 13v3M15.5 13v3" />
      <path d="M2.5 19.5h19" strokeWidth="3.8" />
    </>
  ),
  wall: <path d="M3 5.5h18v13H3zM3 12h18M9.5 5.5V12M15 12v6.5" />,
  robot: (
    <>
      <rect x="4" y="9" width="16" height="10.5" rx="3" />
      <path d="M12 9V5M9 13.5V15M15 13.5V15" />
      <circle cx="12" cy="4" r="1.2" {...SOLID} />
    </>
  ),
  blocks: <path d="M3 4h5v2h3V4h10v6H3zM3 13h5v2h3v-2h7v6H3z" {...SOLID} strokeWidth="1" />,
  file: <path d="M3 19V5h6l2 2.5h9V11M3 19l3-8h15.5l-3 8z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  undo: <path d="M8 4L4 8l4 4M4 8h10a6 6 0 0 1 0 12H9" />,
  bin: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5.5M14 11v5.5" />,
  pencil: <path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5" />,
  cup: (
    <path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H3.5c0 3 1.5 4.5 4 4.5M17 6h3.5c0 3-1.5 4.5-4 4.5M12 14v4M8 20h8" />
  ),
  bump: (
    <>
      <rect x="13" y="7" width="8" height="10" rx="1.5" {...SOLID} />
      <path d="M2.5 12h7M6.5 8.5L10 12l-3.5 3.5" />
    </>
  ),
  wobble: (
    <>
      <path d="M12 21V3" strokeDasharray="2 3.5" />
      <path d="M12 21c0-6 5-9 6.5-17M15.5 6l3-2.5 2 3.2" />
    </>
  ),
  // A place in numbers: the mat's corner, and a point measured from it.
  place: (
    <>
      <path d="M4 3v17h17" />
      <path d="M4 10h9M13 10v10" strokeDasharray="1.5 3" />
      <circle cx="13" cy="10" r="2" {...SOLID} />
    </>
  ),
  // How sure: the circle the robot ends in.
  sure: (
    <>
      <circle cx="12" cy="12" r="9" strokeDasharray="3 3.3" />
      <path d="M8 12.3l2.8 2.8L16 9.5" />
    </>
  ),
  tick: <path d="M5 12.5l4.8 4.8L19 7.5" strokeWidth="3.6" />,
  // A tap on the mat: the place, and the robot going there forward or backing up to it.
  toPoint: (
    <>
      <path d="M8 20S2.5 14.8 2.5 10a5.5 5.5 0 0 1 11 0C13.5 14.8 8 20 8 20z" />
      <circle cx="8" cy="10" r="1.4" {...SOLID} />
      <path d="M19 20V5M16 8.2l3-3.2 3 3.2" />
    </>
  ),
  backToPoint: (
    <>
      <path d="M8 20S2.5 14.8 2.5 10a5.5 5.5 0 0 1 11 0C13.5 14.8 8 20 8 20z" />
      <circle cx="8" cy="10" r="1.4" {...SOLID} />
      <path d="M19 4v15M16 15.8l3 3.2 3-3.2" />
    </>
  ),
  down: <path d="M6 9.5l6 6 6-6" />,
  up: <path d="M12 20V4M6.5 9.5L12 4l5.5 5.5" />,
  left: <path d="M20 12H4M9.5 6.5L4 12l5.5 5.5" />,
  right: <path d="M4 12h16M14.5 6.5L20 12l-5.5 5.5" />,
  // Looking down at the floor, and up.
  floor: <path d="M12 3v11.5M7.5 10L12 14.5l4.5-4.5M4 20h16" />,
  sky: <path d="M12 21V9.5M7.5 14L12 9.5l4.5 4.5M4 4h16" />,
  copy: (
    <>
      <rect x="8" y="8" width="12.5" height="12.5" rx="2.5" />
      <path d="M16 4.5H6A2.5 2.5 0 0 0 3.5 7v9" />
    </>
  ),
  // The robot's box, with its width and its height marked off.
  body: (
    <>
      <rect x="8" y="3" width="13" height="12.5" rx="2" />
      <path d="M8 20.5h13M8 18.7v3.6M21 18.7v3.6M3.5 3v12.5M1.7 3h3.6M1.7 15.5h3.6" />
    </>
  ),
  wheel: (
    <>
      <circle cx="12" cy="12" r="9.3" strokeWidth="3" />
      <circle cx="12" cy="12" r="2.2" {...SOLID} />
      <path d="M12 5.5v3M12 15.5v3M5.5 12h3M15.5 12h3" />
    </>
  ),
  motor: (
    <>
      <rect x="3" y="7" width="12" height="10" rx="2.5" />
      <path d="M15 12h5M20 8.5v7M6.5 10.5v3M9.5 10.5v3" />
    </>
  ),
  motorLarge: (
    <>
      <rect x="1.5" y="4" width="15.5" height="16" rx="3" />
      <path d="M17 12h4.5M21.5 7v10M5.5 9v6M9 9v6M12.5 9v6" />
    </>
  ),
  motorSmall: (
    <>
      <rect x="6" y="9" width="8" height="6.5" rx="1.8" />
      <path d="M14 12.2h3.5M17.5 9.7v5" />
    </>
  ),
  claw: (
    <>
      <path d="M12 21v-7M12 14L5.5 9.5V4l4 2.5M12 14l6.5-4.5V4l-4 2.5" />
      <circle cx="12" cy="14" r="1.6" {...SOLID} />
    </>
  ),
  // A colour sensor: its lens, and the light it throws on the floor.
  sensor: (
    <>
      <rect x="5" y="2.5" width="14" height="9" rx="2.5" />
      <circle cx="12" cy="7" r="1.7" {...SOLID} />
      <path d="M9 14.5L6.5 21M12 14.5V21M15 14.5l2.5 6.5" />
    </>
  ),
  distance: (
    <>
      <rect x="2" y="6" width="10" height="12" rx="2.5" />
      <circle cx="7" cy="10" r="1.3" {...SOLID} />
      <circle cx="7" cy="14.2" r="1.3" {...SOLID} />
      <path d="M15.5 9a5 5 0 0 1 0 6M18.5 6.5a9 9 0 0 1 0 11" />
    </>
  ),
  touch: (
    <>
      <rect x="2" y="7" width="11" height="10" rx="2.5" />
      <path d="M13 10h3.5v4H13M22 6.5v11" />
    </>
  ),
  hub: (
    <>
      <rect x="4.5" y="2.5" width="15" height="19" rx="3" />
      <path d="M8.5 6.5h7M8.5 10h7M8.5 13.5h7" strokeDasharray="0.1 3.45" strokeWidth="2.6" />
      <circle cx="12" cy="18" r="1.2" {...SOLID} />
    </>
  ),
  // Two motors that face away from each other.
  mirrored: (
    <>
      <rect x="6.5" y="4" width="11" height="6" rx="1.5" />
      <path d="M6.5 17.5a3 3 0 1 0-1 2.2M7.5 14.5l-.6 3.2-3-1" />
      <path d="M17.5 17.5a3 3 0 1 1 1 2.2M16.5 14.5l.6 3.2 3-1" />
    </>
  ),
  wrongWay: (
    <>
      <rect x="7.5" y="8" width="9" height="8" rx="2" {...SOLID} />
      <path d="M12 6V1.8M9.5 4L12 1.5 14.5 4" strokeOpacity="0.55" />
      <path d="M12 18v4.2M9.5 20l2.5 2.5 2.5-2.5" />
    </>
  ),
  model: (
    <path d="M3 9.5l9-4.5 9 4.5v8L12 22l-9-4.5zM3 9.5l9 4.5 9-4.5M12 14v8M8 7V4.2l4-2 4 2V7" />
  ),
  // Driven on the floor, and measured there.
  floorTest: (
    <>
      <rect x="3" y="5" width="8" height="8" rx="2" {...SOLID} />
      <path d="M14 9h7M18 6l3 3-3 3M3 19h18M3 17v4M21 17v4M9 17.7v2.6M15 17.7v2.6" />
    </>
  ),
  size: (
    <>
      <rect x="7" y="3" width="14" height="14" rx="2" strokeDasharray="3 2.6" />
      <path d="M7 21h14M3 3v14" />
    </>
  ),
  turnRoom: (
    <>
      <circle cx="12" cy="12" r="9.8" strokeDasharray="3 2.7" />
      <rect x="7.5" y="6.5" width="9" height="11" rx="2" {...SOLID} />
    </>
  ),
  oneTurn: (
    <>
      <circle cx="8.5" cy="11" r="3" {...SOLID} />
      <path d="M13.5 6.2A7 7 0 1 0 15.5 11M15.8 3.5l-2 3 3.3 1.3M3 21h18M18 18.3l3 2.7" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1.6" {...SOLID} />
      <circle cx="12" cy="12" r="1.6" {...SOLID} />
      <circle cx="19" cy="12" r="1.6" {...SOLID} />
    </>
  ),
};

/** The line drawing alone, in the colour of the words round it. */
export function PanelLines({ name }: { name: PanelPictureName }) {
  return (
    <svg className="panel-lines" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {PICTURES[name]}
    </svg>
  );
}

const BLUE = '#1f6fd0';
const DEEP_BLUE = '#14509c';
/**
 * The colours of the panel: the tabs, the tools, the moves by group (driving blue, turning purple,
 * the moves on a line teal, the wall brick, the speed yellow, waiting orange) and the rest.
 * panel-pictures.test.ts keeps what is drawn on each at 3:1 or more.
 */
export const PANEL_COLOURS = {
  mat: '#1677a8',
  path: '#a21caf',
  run: '#1a7f52',
  stop: '#c0342b',
  move: '#1677a8',
  ruler: '#b45309',
  area: '#8b3ddb',
  forward: BLUE,
  backward: DEEP_BLUE,
  turn: '#a21caf',
  follow: '#0e7490',
  toLine: '#0b8a86',
  lineUp: '#0a6b7a',
  wall: '#a4432c',
  speed: '#f5b301',
  wait: '#b45309',
  robot: '#d9541a',
  blocks: '#8b3ddb',
  physics: '#b45309',
  real: '#0e7490',
  rules: '#8a6d00',
  sure: '#1a7f52',
} as const satisfies Record<string, string>;

/** A picture on a square of its colour. `size` in pixels at the usual text size. */
export function PanelPicture({
  name,
  colour,
  size = 44,
}: {
  name: PanelPictureName;
  colour: string | PictureColour;
  size?: number;
}) {
  const { fill, ink } = typeof colour === 'string' ? { fill: colour, ink: inkOn(colour) } : colour;
  return (
    <span
      className="panel-picture"
      style={{ '--picture': fill, '--ink': ink, '--size': `${size / 16}rem` } as CSSProperties}
      aria-hidden="true"
    >
      <PanelLines name={name} />
    </span>
  );
}

/** What a new move is drawn with, on its button. */
export const MOVE_PICTURES: Readonly<
  Record<NewItemKind, { readonly name: PanelPictureName; readonly colour: string }>
> = {
  forward: { name: 'forward', colour: PANEL_COLOURS.forward },
  backward: { name: 'backward', colour: PANEL_COLOURS.backward },
  // The button adds a quarter turn to the right.
  turn: { name: 'turnRight', colour: PANEL_COLOURS.turn },
  follow: { name: 'follow', colour: PANEL_COLOURS.follow },
  followBetween: { name: 'follow', colour: PANEL_COLOURS.follow },
  toLine: { name: 'toLine', colour: PANEL_COLOURS.toLine },
  lineUp: { name: 'lineUp', colour: PANEL_COLOURS.lineUp },
  wall: { name: 'wall', colour: PANEL_COLOURS.wall },
  speed: { name: 'speed', colour: PANEL_COLOURS.speed },
  wait: { name: 'wait', colour: PANEL_COLOURS.wait },
};

/** What a move in the list is drawn with. */
export function pictureOfMove(item: PathItem): (typeof MOVE_PICTURES)[NewItemKind] {
  switch (item.kind) {
    case 'point':
      return {
        name: 'point',
        colour: item.backward ? PANEL_COLOURS.backward : PANEL_COLOURS.forward,
      };
    case 'straight':
      return item.mm < 0 ? MOVE_PICTURES.backward : MOVE_PICTURES.forward;
    case 'turn':
      return {
        name: item.degrees < 0 ? 'turnLeft' : 'turnRight',
        colour: PANEL_COLOURS.turn,
      };
    default:
      return MOVE_PICTURES[item.kind];
  }
}

/**
 * How a tool is used, as a small moving picture: the robot dragged over the mat, a line drawn from
 * one point to another, a rectangle opened. Still where the device asks for less motion.
 */
export function ToolPicture({ tool }: { tool: 'move' | 'ruler' | 'area' }) {
  const cursor = (x: number, y: number) => (
    <path
      d={`M${x} ${y}v15l4-4h6z`}
      fill="#fff"
      stroke="#1b1f24"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  );
  return (
    <svg className="tool-picture" viewBox="0 0 112 60" aria-hidden="true" focusable="false">
      <rect width="112" height="60" rx="8" fill="#7cc36a" />
      {tool === 'move' && (
        <g className="tool-robot">
          <Robot x={20} y={21} size={0.27} />
          {cursor(33, 25)}
        </g>
      )}
      {tool === 'ruler' && (
        <>
          <path className="tool-grow" d="M22 14l66 28" stroke="#f5b301" strokeWidth="4" />
          <circle cx="22" cy="14" r="4" fill="#f5b301" />
          <g className="tool-drag">{cursor(88, 42)}</g>
        </>
      )}
      {tool === 'area' && (
        <>
          <rect
            className="tool-grow"
            x="22"
            y="14"
            width="66"
            height="28"
            fill={PANEL_COLOURS.area}
            fillOpacity="0.35"
            stroke={PANEL_COLOURS.area}
            strokeWidth="2.5"
            strokeDasharray="5 4"
          />
          <g className="tool-drag">{cursor(88, 42)}</g>
        </>
      )}
    </svg>
  );
}
