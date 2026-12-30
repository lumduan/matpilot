import type { ReactNode } from 'react';

/**
 * A little picture for each unit and project of Learn (proposed 2026-12-30): what it is about, in one
 * drawing, so a child finds it without reading. A square in one of six colours, the home page's
 * cards' own, with a white drawing on it (dark on yellow, where white is too faint). Drawn here, no words in a picture, decoration only: the
 * unit's number and name stand beside it.
 */
const LINE = {
  fill: 'none',
  stroke: 'var(--ink)',
  strokeWidth: 2.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
const THIN = { ...LINE, strokeWidth: 1.7 } as const;

type Colour = 'purple' | 'orange' | 'blue' | 'yellow' | 'pink' | 'green';

const PICTURES: Readonly<Record<string, readonly [Colour, ReactNode]>> = {
  // A wheel with teeth: building.
  build: [
    'orange',
    <>
      <path
        d="M10.4 3h3.2l.5 2.4 1.7.7 2.1-1.4 2.2 2.3-1.3 2 .7 1.7 2.4.5v3.1l-2.4.5-.7 1.7 1.3 2-2.2 2.3-2.1-1.4-1.7.7-.5 2.4h-3.2l-.5-2.4-1.7-.7-2.1 1.4-2.2-2.3 1.3-2-.7-1.7-2.4-.5v-3.1l2.4-.5.7-1.7-1.3-2 2.2-2.3 2.1 1.4 1.7-.7z"
        fill="var(--ink)"
      />
      <circle cx="12" cy="12.6" r="3.2" fill="var(--unit)" />
    </>,
  ],
  // Forward, then a turn.
  moves: [
    'green',
    <path key="p" d="M4.5 18.5h8a3 3 0 0 0 3-3V6M11.2 9.8 15.5 5.5l4.3 4.3" {...LINE} />,
  ],
  // Round and round.
  loops: ['purple', <path key="p" d="M19 12a7 7 0 1 1-2.3-5.2M17.6 3v4.3h-4.3" {...LINE} />],
  // An eye.
  sensors: [
    'blue',
    <>
      <path d="M2.8 12C5 8 8.2 6 12 6s7 2 9.2 6c-2.2 4-5.4 6-9.2 6s-7-2-9.2-6z" fill="var(--ink)" />
      <circle cx="12" cy="12" r="3.6" fill="var(--unit)" />
      <circle cx="13.2" cy="10.8" r="1.1" fill="var(--ink)" />
    </>,
  ],
  // A road from here to there.
  lines: [
    'yellow',
    <>
      <path d="M5.5 18.5c9.5 0 1.5-13 13-13" {...LINE} strokeWidth={2.8} />
      <circle cx="5.5" cy="18.5" r="2.4" fill="var(--ink)" />
      <circle cx="18.5" cy="5.5" r="2.4" fill="var(--ink)" />
    </>,
  ],
  // A piece of a puzzle.
  functions: [
    'pink',
    <path
      key="p"
      d="M4 8h4.2a2.6 2.6 0 1 1 4.6 0H17v4.2a2.6 2.6 0 1 1 0 4.6V20H4z"
      fill="var(--ink)"
    />,
  ],
  // Counting on one's fingers, on paper.
  variables: [
    'orange',
    <path key="p" d="M6 5.5v13M10 5.5v13M14 5.5v13M18 5.5v13M3.5 16 20.5 8" {...LINE} />,
  ],
  // The claw, open over a parcel.
  claw: [
    'green',
    <>
      <path
        d="M12 3v3.5M12 6.5c-4 0-6.5 2.2-6.5 6 0 2 .8 3.7 2.3 5M12 6.5c4 0 6.5 2.2 6.5 6 0 2-.8 3.7-2.3 5"
        {...LINE}
      />
      <rect x="9.2" y="13" width="5.6" height="5.6" rx="0.8" fill="var(--ink)" />
    </>,
  ],
  // A game controller.
  controller: [
    'purple',
    <>
      <path
        d="M7.5 7h9c2.9 0 4.4 2.6 5 6.2.4 2.5-.3 4.3-2 4.3-1.9 0-2.7-2.5-4.5-2.5h-6c-1.8 0-2.6 2.5-4.5 2.5-1.7 0-2.4-1.8-2-4.3C3.1 9.6 4.6 7 7.5 7z"
        fill="var(--ink)"
      />
      <path d="M8.3 9.2v3.6M6.5 11h3.6" {...THIN} stroke="var(--unit)" />
      <circle cx="15" cy="12" r="1.1" fill="var(--unit)" />
      <circle cx="17.5" cy="9.9" r="1.1" fill="var(--unit)" />
    </>,
  ],
  // The middle of the target.
  sure: [
    'blue',
    <>
      <circle cx="12" cy="12" r="8" {...LINE} />
      <circle cx="12" cy="12" r="3.8" {...LINE} />
      <circle cx="12" cy="12" r="1.1" fill="var(--ink)" />
    </>,
  ],
  // A parcel to deliver.
  mission: [
    'yellow',
    <>
      <path d="M12 3.2 20 7v9.8L12 20.8 4 16.8V7z" fill="var(--ink)" />
      <path d="M4.3 7.2 12 11l7.7-3.8M12 11v9.5M8 5.2l8 3.9v3.4" {...THIN} stroke="var(--unit)" />
    </>,
  ],
  // Knobs to set.
  inputs: [
    'pink',
    <>
      <path d="M4 7.5h16M4 16.5h16" {...LINE} />
      <circle cx="15" cy="7.5" r="2.9" fill="var(--ink)" />
      <circle cx="8.5" cy="16.5" r="2.9" fill="var(--ink)" />
    </>,
  ],
  // A wall, and the sound that comes back from it.
  parking: [
    'green',
    <>
      <path d="M19.5 4v16" {...LINE} strokeWidth={3} />
      <path
        d="M5 10.5a2.5 2.5 0 0 1 0 3M8.3 8a6.5 6.5 0 0 1 0 8M11.8 5.6a10.5 10.5 0 0 1 0 12.8"
        {...LINE}
      />
    </>,
  ],
  // A cup for the winners.
  tables: [
    'orange',
    <>
      <path d="M7 4h10v5.5a5 5 0 0 1-10 0z" fill="var(--ink)" />
      <path d="M7 5.5H4c0 3 1.2 4.7 3.4 5M17 5.5h3c0 3-1.2 4.7-3.4 5M12 14v4M8 19.5h8" {...LINE} />
    </>,
  ],
  // Two ways at once.
  together: [
    'purple',
    <path key="p" d="M4 8h13M13.5 4.5 17 8l-3.5 3.5M7 16h13M16.5 12.5 20 16l-3.5 3.5" {...LINE} />,
  ],
  // Two robots.
  team: [
    'blue',
    <>
      <rect x="2.5" y="9" width="8.5" height="8.5" rx="2" fill="var(--ink)" />
      <rect x="13" y="9" width="8.5" height="8.5" rx="2" fill="var(--ink)" />
      <path d="M6.7 9V6M17.3 9V6" {...LINE} />
      <g fill="var(--unit)">
        <circle cx="5.2" cy="13" r="1.1" />
        <circle cx="8.3" cy="13" r="1.1" />
        <circle cx="15.7" cy="13" r="1.1" />
        <circle cx="18.8" cy="13" r="1.1" />
      </g>
    </>,
  ],
  // A bell.
  events: [
    'yellow',
    <>
      <path
        d="M12 3.5c-3.6 0-5.7 2.6-5.7 6v3.7L4.5 16.5h15l-1.8-3.3V9.5c0-3.4-2.1-6-5.7-6z"
        fill="var(--ink)"
      />
      <path d="M10 19.3a2.3 2.3 0 0 0 4 0" {...LINE} />
    </>,
  ],
  // A pin on a map.
  where: [
    'pink',
    <>
      <path
        d="M12 21c-4.3-4.8-6.5-8.2-6.5-11.2a6.5 6.5 0 0 1 13 0c0 3-2.2 6.4-6.5 11.2z"
        fill="var(--ink)"
      />
      <circle cx="12" cy="9.8" r="2.5" fill="var(--unit)" />
    </>,
  ],
  // The projects. A road between its two edges.
  'lane-keeping': [
    'blue',
    <path key="p" d="M9 4 4.5 20M15 4l4.5 16M12 5v2.5M12 11v3M12 17.5V20" {...LINE} />,
  ],
  // The car ahead, and the gap to it.
  'adaptive-cruise': [
    'orange',
    <>
      <path
        d="M6.5 8.5 8 4.5h8l1.5 4c1 .3 1.5 1 1.5 2V14h-14v-3.5c0-1 .5-1.7 1.5-2z"
        fill="var(--ink)"
      />
      <path d="M8.7 8.3 9.3 6.3h5.4l.6 2z" fill="var(--unit)" />
      <path d="M4.5 18.5h15M7 16.3 4.5 18.5 7 20.7M17 16.3l2.5 2.2-2.5 2.2" {...THIN} />
    </>,
  ],
  // A compass.
  'where-am-i': [
    'green',
    <>
      <circle cx="12" cy="12" r="8.3" {...LINE} />
      <path d="m16 8-2.6 5.4L8 16l2.6-5.4z" fill="var(--ink)" />
    </>,
  ],
  // Shelves with boxes.
  'warehouse-robots': [
    'yellow',
    <>
      <path d="M4 4v16M20 4v16M4 11.5h16M4 18.5h16" {...LINE} />
      <path
        d="M7 6h4v3.7H7zM13 7.2h4v2.5h-4zM8 13.3h3.3v3.4H8zM13.5 12.8h3.5v3.9h-3.5z"
        fill="var(--ink)"
      />
    </>,
  ],
  // Two who talk.
  'robots-that-talk': [
    'pink',
    <>
      <path d="M3 4.5h11v7.5H8l-3 2.7V12H3z" fill="var(--ink)" />
      <path d="M16.5 9H21v7.5h-2v2.7l-3-2.7h-6v-2" {...LINE} />
    </>,
  ],
  // A round robot from above.
  'robot-vacuum': [
    'purple',
    <>
      <circle cx="12" cy="12" r="8.3" fill="var(--ink)" />
      <path d="M6 9.5a6.5 6.5 0 0 1 12 0" {...LINE} stroke="var(--unit)" />
      <circle cx="12" cy="13.5" r="2.2" fill="var(--unit)" />
    </>,
  ],
  // A stopwatch.
  'two-minutes': [
    'blue',
    <>
      <circle cx="12" cy="13.5" r="7" {...LINE} />
      <path d="M12 13.5V9.7M12 13.5l2.5 1.5M9.5 3h5M12 3v3.5" {...LINE} />
    </>,
  ],
  // Looking closely.
  'ai-wrote-this': [
    'orange',
    <>
      <circle cx="10.5" cy="10.5" r="6.2" {...LINE} />
      <path d="M15.2 15.2 20 20" {...LINE} strokeWidth={3} />
      <path d="m7.9 10.7 1.9 1.9 3.4-3.7" {...THIN} />
    </>,
  ],
  // The flag at the end of a race.
  'two-plans': [
    'green',
    <>
      <path d="M5.5 3.5V21" {...LINE} />
      <path d="M5.5 4h14v9.5h-14z" fill="var(--ink)" />
      <path
        d="M9 4h3.5v3.2H9zM16 4h3.5v3.2H16zM5.5 7.2H9v3.1H5.5zM12.5 7.2H16v3.1h-3.5zM9 10.3h3.5v3.2H9zM16 10.3h3.5v3.2H16z"
        fill="var(--unit)"
      />
    </>,
  ],
  // A thermometer.
  'too-hot-too-cold': [
    'pink',
    <>
      <path d="M9.2 5.8a2.8 2.8 0 0 1 5.6 0v7.3a4.8 4.8 0 1 1-5.6 0z" fill="var(--ink)" />
      <path d="M12 8.5v7" {...LINE} stroke="var(--unit)" />
      <circle cx="12" cy="17" r="2.5" fill="var(--unit)" />
    </>,
  ],
};

/** The units and projects that have a picture: every one (UnitPicture.test.ts). */
export const PICTURED = Object.keys(PICTURES);

export function UnitPicture({ of }: { readonly of: string }) {
  const picture = PICTURES[of];
  if (!picture) return null;
  return (
    <span className={`unit-picture unit-picture-${picture[0]}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        {picture[1]}
      </svg>
    </span>
  );
}
