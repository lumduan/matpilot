'use client';

import { useId, type ReactNode } from 'react';
import {
  GROUNDS,
  HAIR_COLOURS,
  SKINS,
  type Face,
  type FaceExtra,
  type HairStyle,
} from '@/lib/learn/faces';

/** The colours a part is drawn in. */
interface Paint {
  readonly hair: string;
  /** The clothes, a cap, a scarf and hair ties. */
  readonly wear: string;
}

const curls = (at: readonly (readonly [number, number, number])[], hair: string) =>
  at.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={hair} />);

/** Hair behind the head. */
const BEHIND: Partial<Record<HairStyle, (paint: Paint) => ReactNode>> = {
  bob: ({ hair }) => (
    <path d="M18 52C16 22 34 10 50 10s34 12 32 42v16c0 7-9 8-12 3H30c-3 5-12 4-12-3z" fill={hair} />
  ),
  long: ({ hair }) => (
    <path d="M18 52C16 22 34 10 50 10s34 12 32 42c0 16 3 26 5 36H13c2-10 5-20 5-36z" fill={hair} />
  ),
  tails: ({ hair, wear }) => (
    <>
      <ellipse cx="14" cy="55" rx="9" ry="16" transform="rotate(14 14 55)" fill={hair} />
      <ellipse cx="86" cy="55" rx="9" ry="16" transform="rotate(-14 86 55)" fill={hair} />
      <circle cx="22" cy="42" r="4.5" fill={wear} />
      <circle cx="78" cy="42" r="4.5" fill={wear} />
    </>
  ),
  bun: ({ hair }) => <circle cx="50" cy="12" r="10.5" fill={hair} />,
  curly: ({ hair }) =>
    curls(
      [
        [24, 48, 9],
        [21, 36, 10],
        [28, 24, 11],
        [40, 16, 11],
        [53, 14, 11],
        [66, 18, 11],
        [76, 28, 11],
        [80, 40, 10],
        [77, 51, 8],
      ],
      hair,
    ),
  scarf: ({ wear }) => (
    <path
      d="M50 10C28 10 17 28 18 52c1 20 6 32-2 48h68c-8-16-3-28-2-48 1-24-10-42-32-42z"
      fill={wear}
    />
  ),
};

const fringe = ({ hair }: Paint) => (
  <path d="M25 47C23 27 36 18 50 18s27 9 25 29c-6-6-14-9-25-9s-19 3-25 9z" fill={hair} />
);

/** Hair over the forehead. */
const OVER: Record<HairStyle, (paint: Paint) => ReactNode> = {
  short: ({ hair }) => (
    <path
      d="M25 48C20 24 36 13 53 14c18 0 27 14 22 34-3-7-6-11-11-15-10 5-22 5-30 1-5 4-7 8-9 14z"
      fill={hair}
    />
  ),
  spiky: ({ hair }) => (
    <path
      d="M26 46L22 31l9 1-1-14 12 5 8-12 8 11 12-6-1 15 9-1-4 16c-3-8-8-11-13-13-8 3-17 3-24 0-6 3-9 7-11 13z"
      fill={hair}
      stroke={hair}
      strokeWidth="3"
      strokeLinejoin="round"
    />
  ),
  side: ({ hair }) => (
    <path
      d="M25 49C20 25 36 12 54 13c18 1 26 15 21 36-2-8-6-14-12-19-6 5-22 11-31 9-4 3-6 6-7 10z"
      fill={hair}
    />
  ),
  bob: fringe,
  tails: fringe,
  long: ({ hair }) => (
    <path d="M24 52C20 26 36 14 50 14s30 12 26 38c-4-9-12-16-20-24-8 9-24 14-32 24z" fill={hair} />
  ),
  bun: ({ hair }) => (
    <path d="M25 47C22 25 37 16 50 16s28 9 25 31c-5-10-13-16-25-17-12 1-20 7-25 17z" fill={hair} />
  ),
  curly: ({ hair }) =>
    curls(
      [
        [31, 33, 7],
        [41, 28, 7],
        [51, 27, 7],
        [61, 28, 7],
        [70, 34, 7],
      ],
      hair,
    ),
  scarf: ({ wear }) => (
    <>
      <path
        fillRule="evenodd"
        d="M50 14c-21 0-30 17-29 38 1 21 13 34 29 34s28-13 29-34c1-21-8-38-29-38zm0 14c14 0 21 9 21 24S62 78 50 78 29 67 29 52s7-24 21-24z"
        fill={wear}
      />
      <path
        d="M29 47c2-13 10-19 21-19s19 6 21 19"
        fill="none"
        stroke="#fff"
        strokeOpacity=".45"
        strokeWidth="2.2"
      />
    </>
  ),
  bald: ({ hair }) => (
    <>
      <path d="M27 52c-5-3-6-12-2-19 2 5 3 9 5 12zM73 52c5-3 6-12 2-19-2 5-3 9-5 12z" fill={hair} />
      <ellipse
        cx="42"
        cy="29"
        rx="8"
        ry="4"
        fill="#fff"
        fillOpacity=".35"
        transform="rotate(-18 42 29)"
      />
    </>
  ),
};

const EXTRAS: Record<FaceExtra, ((paint: Paint) => ReactNode) | null> = {
  none: null,
  glasses: () => (
    <g fill="#fff" fillOpacity=".25" stroke="#22304a" strokeWidth="2.6">
      <circle cx="40" cy="52" r="8.5" />
      <circle cx="60" cy="52" r="8.5" />
      <path d="M48.5 51q1.5-1.5 3 0" fill="none" />
    </g>
  ),
  moustache: ({ hair }) => (
    <path d="M50 62c-3-3-9-2-13 3 5 2 10 1 13-1 3 2 8 3 13 1-4-5-10-6-13-3z" fill={hair} />
  ),
  beard: ({ hair }) => (
    <path
      d="M26 55c1 20 11 27 24 27s23-7 24-27c-4 7-8 8-13 7-3-3-8-3-11-1-3-2-8-2-11 1-5 1-9 0-13-7zm17 11h14c-1 5-4 7-7 7s-6-2-7-7z"
      fillRule="evenodd"
      fill={hair}
    />
  ),
  cap: ({ wear }) => (
    <>
      <path d="M24 38C24 20 36 11 50 11s26 9 26 27z" fill={wear} />
      <path d="M22 37c14-5 42-5 60 1 5 2 4 6-1 5-20-4-40-4-57-1-4 0-5-4-2-5z" fill={wear} />
      <path
        d="M22 37c14-5 42-5 60 1"
        fill="none"
        stroke="#000"
        strokeOpacity=".2"
        strokeWidth="1.6"
      />
      <circle cx="50" cy="11" r="2.6" fill="#fff" />
    </>
  ),
};

/**
 * A learner's drawn face (src/lib/learn/faces.ts), as big as the box it is in: the ground, the hair
 * behind, the clothes, the head and what is on it. Decoration: the learner's name is beside it.
 */
export function LearnerFace({ face }: { readonly face: Face }) {
  const light = useId();
  const [skin, shade] = SKINS[face.skin]!;
  const [ground, wear] = GROUNDS[face.ground]!;
  const paint: Paint = { hair: HAIR_COLOURS[face.hairColour]!, wear };
  return (
    <svg className="learner-face" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <radialGradient id={light} cx=".42" cy=".34" r=".8">
        <stop offset=".45" stopColor={skin} />
        <stop offset="1" stopColor={shade} />
      </radialGradient>
      <rect width="100" height="100" fill={ground} />
      {BEHIND[face.hair]?.(paint)}
      <path d="M16 104c2-17 16-20 34-20s32 3 34 20z" fill={wear} />
      <path d="M42 72h16v13c-3 5-13 5-16 0z" fill={shade} />
      {face.hair !== 'scarf' && (
        <>
          <circle cx="25" cy="54" r="5.5" fill={shade} />
          <circle cx="75" cy="54" r="5.5" fill={shade} />
        </>
      )}
      <path
        d="M50 22c17 0 25 12 25 29 0 19-11 30-25 30S25 70 25 51c0-17 8-29 25-29z"
        fill={`url(#${light})`}
      />
      <g fill="#ff7d6e" fillOpacity=".34">
        <ellipse cx="34" cy="63" rx="5" ry="3.4" />
        <ellipse cx="66" cy="63" rx="5" ry="3.4" />
      </g>
      <g fill="#2a1d18">
        <ellipse cx="40" cy="53" rx="3.9" ry="4.9" />
        <ellipse cx="60" cy="53" rx="3.9" ry="4.9" />
      </g>
      <g fill="#fff">
        <circle cx="41.5" cy="51" r="1.5" />
        <circle cx="61.5" cy="51" r="1.5" />
      </g>
      <path
        d="M35 44.5q5-3 9 0M56 44.5q4-3 9 0"
        fill="none"
        stroke={face.hair === 'scarf' ? HAIR_COLOURS[0] : paint.hair}
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M48.5 59.5q1.5 1.5 3 0"
        fill="none"
        stroke={shade}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M42 66.5h16c-1 6-4 8.5-8 8.5s-7-2.5-8-8.5z" fill="#7d2b2b" />
      <path d="M43 66.5h14l-.8 2.6H43.8z" fill="#fff" />
      {OVER[face.hair](paint)}
      {EXTRAS[face.extra]?.(paint)}
    </svg>
  );
}
