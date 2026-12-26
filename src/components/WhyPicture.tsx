/**
 * A small picture of why a program stopped, before the words (./WhyStopped.tsx): one for each kind
 * of error MatPilot has words for (src/lib/blocks/why-stopped.ts), and a stop sign for any other.
 * Drawn in the text colour, as the button pictures (./Icon.tsx), so it follows light and dark; it is
 * decoration (aria-hidden), the words beside it say the same. 56 × 40, lines 2.5 wide.
 */
import type { ReactNode } from 'react';
import type { WhyKind } from '@/lib/blocks/why-stopped';

const FILLED = { fill: 'currentColor', stroke: 'none' } as const;

/** Numbers and letters in a picture: the same everywhere in the world. */
function Sign({
  x,
  y,
  size = 16,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  children: string;
}) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight="700" textAnchor="middle" {...FILLED}>
      {children}
    </text>
  );
}

/** A line through what does not work. */
const NO = <path d="M6 34 50 6" />;

/** A plug pulled out of its port. */
const PLUG = (
  <>
    <path d="M2 20h9M11 12h10v16H11zM21 16.5h5M21 23.5h5" />
    <path d="M54 8H40v24h14M40 16.5h5M40 23.5h5" />
    <path d="M31 9v4M31 27v4M35 12l-2 2.5M35 28l-2-2.5" strokeWidth="2" />
  </>
);

/** An envelope at (x, y). */
const envelope = (x: number, y: number) => (
  <path d={`M${x} ${y}h28v20h-28zM${x} ${y}l14 11 14-11`} />
);

const PICTURES: Readonly<Record<WhyKind | 'other', ReactNode>> = {
  empty: PLUG,
  lost: PLUG,
  /** An apple shared between nobody. */
  zero: (
    <>
      <path d="M15 14c-3-3-10-2-10 6 0 7 5 13 10 11 5 2 10-4 10-11 0-8-7-9-10-6zM15 14c0-4 1-6 4-8" />
      <Sign x={34} y={26}>
        ÷
      </Sign>
      <Sign x={47} y={27} size={20}>
        0
      </Sign>
    </>
  ),
  /** A word that does not fit the place for a number. */
  number: (
    <>
      <Sign x={14} y={25} size={15}>
        abc
      </Sign>
      <path d="M28 20h3M29 16l4 4-4 4" strokeWidth="2" />
      <rect x="37" y="9" width="17" height="22" rx="4" />
      <Sign x={45.5} y={26}>
        5
      </Sign>
    </>
  ),
  /** An empty letter box. */
  nothing: (
    <>
      <rect x="14" y="6" width="28" height="22" rx="4" />
      <path d="M20 13h16M28 28v9" />
    </>
  ),
  whole: (
    <>
      <Sign x={28} y={27} size={20}>
        2.5
      </Sign>
      {NO}
    </>
  ),
  /** From 10 down to 1. */
  order: (
    <>
      <Sign x={11} y={26}>
        10
      </Sign>
      <path d="M23 20h10M29 15l5 5-5 5" />
      <Sign x={45} y={26}>
        1
      </Sign>
    </>
  ),
  /** A road with no end. */
  far: (
    <>
      <path d="M6 36 24 6M50 36 32 6" />
      <path d="M28 34v-5M28 24v-4M28 15v-3" />
    </>
  ),
  /** The hub's lights, asking which letter it is. */
  letters: (
    <>
      <rect x="11" y="3" width="34" height="34" rx="5" />
      {[
        [22, 10],
        [28, 10],
        [34, 14],
        [34, 19],
        [28, 23],
        [28, 31],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.4" {...FILLED} />
      ))}
    </>
  ),
  /** A letter longer than its envelope. */
  long: (
    <>
      {envelope(3, 14)}
      <path d="M9 14V6h44v10H31M15 10h32" strokeWidth="2" />
    </>
  ),
  carry: (
    <>
      {envelope(14, 10)}
      {NO}
    </>
  ),
  /** A jar filled to the top. */
  memory: (
    <>
      <path d="M14 9v24a3 3 0 0 0 3 3h22a3 3 0 0 0 3-3V9M11 9h34" />
      <path d="M19 31h18M19 25h18M19 19h18M19 13h18" />
    </>
  ),
  /** Round and round. */
  itself: (
    <>
      <path d="M40 12a15 15 0 1 0 3 9M41 3v10H31" />
      <rect x="22" y="15" width="12" height="9" rx="2" {...FILLED} />
    </>
  ),
  /** Taller and taller. */
  big: (
    <>
      <path d="M6 36v-5h8v5M20 36V25h8v11M34 36V12h8v24M2 36h52" />
      <path d="M50 10V3M47 6l3-3 3 3" strokeWidth="2" />
    </>
  ),
  /** Two things in their places, and a third place with nothing in it. */
  list: (
    <>
      <rect x="3" y="12" width="14" height="16" rx="3" />
      <rect x="21" y="12" width="14" height="16" rx="3" />
      <rect x="39" y="12" width="14" height="16" rx="3" strokeDasharray="4 3.5" />
      <circle cx="10" cy="20" r="3" {...FILLED} />
      <circle cx="28" cy="20" r="3" {...FILLED} />
      <Sign x={46} y={25.5} size={15}>
        ?
      </Sign>
    </>
  ),
  other: (
    <>
      <path d="M20 4h16l11 11v11L36 37H20L9 26V15z" />
      <path d="M28 12v10" strokeWidth="3.5" />
      <circle cx="28" cy="29" r="2.2" {...FILLED} />
    </>
  ),
};

export function WhyPicture({ kind }: { kind: WhyKind | null }) {
  return (
    <svg
      className="why-picture"
      viewBox="0 0 56 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PICTURES[kind ?? 'other']}
    </svg>
  );
}
