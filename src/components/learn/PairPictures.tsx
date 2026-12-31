import type { ReactNode } from 'react';
import { SKINS, type Face } from '@/lib/learn/faces';

/**
 * What each of two children at one computer does now (ADR 0060), as two small pictures: a hand on the
 * mouse (on a touch screen, a finger that taps) and a speech bubble with the way to go in it. The
 * hand is the child's own, in the skin of their drawn face. Decoration: the words are beside them.
 */

const INK = '#22304a';

/** Fingers, drawn twice: the dark edge first, then the skin over it. */
const fingers = (lines: readonly string[], skin: string): ReactNode =>
  [
    { colour: INK, more: 2.6 },
    { colour: skin, more: 0 },
  ].map(({ colour, more }) => (
    <g
      key={colour}
      fill="none"
      stroke={colour}
      strokeWidth={6 + more}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {lines.map((d) => (
        <path key={d} d={d} />
      ))}
      <ellipse cx="24" cy="38" rx="8.5" ry="6" fill={colour} strokeWidth={more} />
    </g>
  ));

export function PressPicture({ face }: { readonly face: Face }) {
  const [skin] = SKINS[face.skin]!;
  return (
    <span className="pair-picture">
      <svg className="pair-mouse" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <path d="M24 10C24 4 32 6 33 1" fill="none" stroke={INK} strokeWidth="2" />
        <rect
          x="13"
          y="9"
          width="22"
          height="32"
          rx="11"
          fill="#fff"
          stroke={INK}
          strokeWidth="2"
        />
        <path d="M14 21V20a10 10 0 0 1 10-10v11z" fill="#ffc62e" />
        <path d="M14 21h20M24 10v11" fill="none" stroke={INK} strokeWidth="1.6" />
        {fingers(['M20 34L18.5 19.5', 'M28 34L29.5 20.5', 'M17 38L9.5 30', 'M31 38L37.5 28'], skin)}
      </svg>
      <svg className="pair-finger" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <circle cx="22" cy="14" r="12" fill="#ffc62e" fillOpacity=".35" />
        <circle cx="22" cy="14" r="7" fill="#ffc62e" fillOpacity=".7" />
        {fingers(['M22 36V15', 'M28 35L28.5 28', 'M33 36L34 31', 'M17 38L11 31'], skin)}
      </svg>
    </span>
  );
}

export function TellPicture() {
  return (
    <span className="pair-picture">
      <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <path
          d="M10 8h28a6 6 0 0 1 6 6v15a6 6 0 0 1-6 6H20L9 43v-8a6 6 0 0 1-5-6V14a6 6 0 0 1 6-6z"
          fill="#fff"
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M13 28v-4a5 5 0 0 1 5-5h14M27 13l6.5 6-6.5 6"
          fill="none"
          stroke="#1f9e6b"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
