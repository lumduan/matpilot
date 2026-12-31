/**
 * Small pictures for buttons and labels, in place of emoji. An emoji shows as an empty box on a
 * computer with no emoji font (some Chromebooks, Windows and Android set-ups, and the headless
 * browser that takes the Docs' pictures); these are drawn here, in the text colour, so they look
 * the same everywhere and follow the light and dark theme. Each is decoration (aria-hidden): the
 * words beside it say what the control does, and are its name. 16 × 16, lines 1.5 wide, as the
 * Blocks page's own button pictures; CSS (`.icon`) makes them a little bigger than the text.
 */
import type { ReactNode } from 'react';

/** A shape filled in the text colour, without the picture's line. */
const FILLED = { fill: 'currentColor', stroke: 'none' } as const;

const PICTURES = {
  /** 📏: a ruler with its marks. */
  ruler: (
    <>
      <rect x="1.25" y="4.75" width="13.5" height="6.5" rx="1" />
      <path d="M4 4.75V7.5M6.5 4.75v1.75M9 4.75V7.5M11.5 4.75v1.75" />
    </>
  ),
  /** 🤖: a robot's head, with its antenna. */
  robot: (
    <>
      <rect x="2.75" y="5.25" width="10.5" height="8.25" rx="2" />
      <path d="M8 5.25V3M1 8.25v2.5M15 8.25v2.5M6.25 11h3.5" />
      <circle cx="8" cy="2.25" r="1" {...FILLED} />
      <circle cx="6" cy="8.5" r="1" {...FILLED} />
      <circle cx="10" cy="8.5" r="1" {...FILLED} />
    </>
  ),
  /** 🧰: a toolbox with its handle and clasp. */
  toolbox: (
    <>
      <rect x="1.5" y="5.5" width="13" height="8" rx="1.25" />
      <path d="M5.5 5.5V4a1.25 1.25 0 0 1 1.25-1.25h2.5A1.25 1.25 0 0 1 10.5 4v1.5M1.5 9.25h13" />
      <rect x="6.75" y="8.25" width="2.5" height="2" rx="0.5" fill="currentColor" />
    </>
  ),
  /** 🎮: a game controller, its cross on the left and two buttons on the right. */
  controller: (
    <>
      <path d="M5 4.5h6a3.5 3.5 0 0 1 3.5 3.5v2.5a1.9 1.9 0 0 1-3.4 1.15L10 10.25H6l-1.1 1.4A1.9 1.9 0 0 1 1.5 10.5V8A3.5 3.5 0 0 1 5 4.5z" />
      <path d="M5 6.75v2.5M3.75 8h2.5" />
      <circle cx="10.5" cy="7.25" r="0.85" {...FILLED} />
      <circle cx="12" cy="8.75" r="0.85" {...FILLED} />
    </>
  ),
  /** ✏️: a pencil, writing down to the left. */
  pencil: (
    <>
      <path d="M10.6 2.4a1.4 1.4 0 0 1 2 0l1 1a1.4 1.4 0 0 1 0 2L5.75 13.25 2.25 14l.75-3.5z" />
      <path d="M9.25 3.75l3 3" />
    </>
  ),
  /** 🏅: a medal on its ribbon. */
  medal: (
    <>
      <path d="M5.25 1.75l2 4.75M10.75 1.75l-2 4.75" />
      <circle cx="8" cy="10.25" r="4" />
      <circle cx="8" cy="10.25" r="1.5" {...FILLED} />
    </>
  ),
  /** 🏆: a cup with two handles. */
  trophy: (
    <>
      <path d="M4.75 2.25h6.5V6a3.25 3.25 0 0 1-6.5 0z" />
      <path d="M4.75 3.5H2.5v.75a2.5 2.5 0 0 0 2.4 2.5M11.25 3.5h2.25v.75a2.5 2.5 0 0 1-2.4 2.5M8 9.25v3M5.25 13.75h5.5" />
    </>
  ),
  /** ↺: an arrow going round and back, for "back to the start". */
  restart: (
    <>
      <path d="M3.25 2.75v3.5h3.5" />
      <path d="M3.6 6.1A5.25 5.25 0 1 1 3 9.75" />
    </>
  ),
  /** ➕ */
  plus: <path d="M8 3v10M3 8h10" strokeWidth="1.75" />,
  /** ▶: the same triangle as the Blocks page's Run. */
  play: <path d="M5 3.5v9l7.5-4.5z" {...FILLED} />,
  /** 🎬: a screen with a film to play on it, for a clip: not the ▶ of Run. */
  clip: (
    <>
      <rect x="1.25" y="2.5" width="13.5" height="9" rx="1.5" />
      <path d="M5 14.25h6" />
      <path d="M6.5 4.75v4.5L10.25 7z" {...FILLED} />
    </>
  ),
  /** ◀: Back a step, Play's triangle turned round. */
  back: <path d="M11 3.5v9L3.5 8z" {...FILLED} />,
  /** A box with an arrow out of its corner: the link opens a new tab (ADR 0034 D2). */
  newTab: (
    <path d="M9.5 2.5h4v4M13.5 2.5 8 8M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3" />
  ),
  /** Stairs, for going through a run step by step (ADR 0028). */
  steps: <path d="M1.75 13.25h3.5v-3h3.5v-3h3.5v-3h2" />,
  /** 🐞: a beetle seen from above, for Debug on the real hub (ADR 0036). */
  bug: (
    <>
      <path d="M8 5v9" />
      <path d="M4.5 9a3.5 4.5 0 0 0 7 0V7.5a3.5 2.5 0 0 0-7 0z" />
      <path d="M6 4.75a2 2 0 0 1 4 0" />
      <path d="M6.25 3 5 1.75M9.75 3 11 1.75M4.5 8H2M11.5 8H14M4.75 11.5l-2 1.5M11.25 11.5l2 1.5" />
    </>
  ),
  /** ⏭: Play's triangle against a bar, for going on to the next block. */
  next: (
    <>
      <path d="M3.5 3.5v9l7-4.5z" {...FILLED} />
      <rect x="11" y="3.5" width="2" height="9" rx="0.5" {...FILLED} />
    </>
  ),
  /** ⏸ */
  pause: (
    <>
      <rect x="4" y="3.5" width="2.75" height="9" rx="0.75" {...FILLED} />
      <rect x="9.25" y="3.5" width="2.75" height="9" rx="0.75" {...FILLED} />
    </>
  ),
  /** ■: the same square as the Blocks page's Stop. */
  stop: <rect x="4" y="4" width="8" height="8" rx="1" {...FILLED} />,
  /** 🐢: a turtle, for slow. */
  turtle: (
    <>
      <path d="M1.75 11a5 5 0 0 1 10 0z" />
      <circle cx="13.25" cy="8.75" r="1.5" />
      <path d="M4 11v1.75M9.5 11v1.75M5 8.5l1.75-2 1.75 2" />
    </>
  ),
  /** 🌐: a globe, for the language button. */
  globe: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M1.75 8h12.5M8 1.75c-1.9 1.75-2.75 3.9-2.75 6.25S6.1 12.5 8 14.25M8 1.75c1.9 1.75 2.75 3.9 2.75 6.25S9.9 12.5 8 14.25" />
    </>
  ),
  /** 文A: a written character and the letter A, for translating the blocks' words. */
  translate: (
    <>
      <path d="M1.5 3.5h6.5M4.75 1.75v1.75M2.75 5.5c.9 2.3 2.6 3.9 4.75 4.75M6.75 5.5C6 7.75 4.4 9.6 2 10.75" />
      <path d="M8.75 14.25 11.5 7.5l2.75 6.75M9.75 12h3.5" />
    </>
  ),
  /** 🔊: a loudspeaker with two waves. */
  sound: (
    <>
      <path d="M2 6.25h2.5L8 3.25v9.5l-3.5-3H2z" />
      <path d="M10.5 5.75a3.25 3.25 0 0 1 0 4.5M12.5 3.75a6 6 0 0 1 0 8.5" />
    </>
  ),
  /** 🔇: the loudspeaker, crossed out. */
  muted: (
    <>
      <path d="M2 6.25h2.5L8 3.25v9.5l-3.5-3H2z" />
      <path d="M10.75 6.25l3.5 3.5M14.25 6.25l-3.5 3.5" />
    </>
  ),
  /** CC: a screen with two lines of words, for a lesson clip's captions (ADR 0030). */
  captions: (
    <>
      <rect x="1.75" y="3.25" width="12.5" height="9.5" rx="1.5" />
      <path d="M4.25 8.75h3.5M9.25 8.75h2.5M4.25 10.75h2M7.75 10.75h4" />
    </>
  ),
  /** ⛶: four corners, for a lesson clip on the whole screen. */
  fullScreen: <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />,
  /** ☀️: the sun and its rays, for the light theme. */
  sun: (
    <>
      <circle cx="8" cy="8" r="2.75" />
      <path d="M8 1.25v1.5M8 13.25v1.5M1.25 8h1.5M13.25 8h1.5M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M3.2 12.8l1.1-1.1M11.7 4.3l1.1-1.1" />
    </>
  ),
  /** 🌙: a crescent moon, for the dark theme. */
  moon: <path d="M13.75 9.25A6 6 0 1 1 6.75 2.25a5.25 5.25 0 0 0 7 7z" />,
  /** ◐: a circle, half filled, for Auto: light or dark as the device is set. */
  halfCircle: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 1.75a6.25 6.25 0 0 0 0 12.5z" {...FILLED} />
    </>
  ),
  /** 🐇: a rabbit's head and long ears, for fast. */
  rabbit: (
    <>
      <circle cx="8" cy="10.75" r="3.75" />
      <ellipse cx="5.75" cy="4" rx="1.2" ry="2.9" transform="rotate(-10 5.75 4)" />
      <ellipse cx="10.25" cy="4" rx="1.2" ry="2.9" transform="rotate(10 10.25 4)" />
      <circle cx="6.6" cy="10.25" r="0.8" {...FILLED} />
      <circle cx="9.4" cy="10.25" r="0.8" {...FILLED} />
    </>
  ),
  /** 🧑: a person's head and shoulders, for a learner (ADR 0031). */
  person: (
    <>
      <circle cx="8" cy="5" r="2.75" />
      <path d="M2.75 14.25a5.25 5.25 0 0 1 10.5 0" />
    </>
  ),
  /** ⚠: a triangle with "!", for work the browser did not keep (ADR 0031). */
  warning: (
    <>
      <path d="M8 1.75 14.75 13.5H1.25z" />
      <path d="M8 6v3.5" />
      <circle cx="8" cy="11.5" r="0.8" {...FILLED} />
    </>
  ),
  /** An eye: watching, a Learn level's Watch how to pass. */
  eye: (
    <>
      <path d="M1.25 8C2.9 5 5.2 3.25 8 3.25S13.1 5 14.75 8C13.1 11 10.8 12.75 8 12.75S2.9 11 1.25 8z" />
      <circle cx="8" cy="8" r="2.25" />
    </>
  ),
  /** A signpost: a hint, the way to go. */
  hint: (
    <>
      <path d="M8 1.5v13M5.5 14.5h5" />
      <path d="M3.5 3h7.25l2.25 2-2.25 2H3.5z" {...FILLED} />
    </>
  ),
  /** A light bulb: the thinking helper (ADR 0039). */
  think: (
    <>
      <path d="M6 10.75c-1.4-.8-2.25-2.1-2.25-3.75a4.25 4.25 0 0 1 8.5 0c0 1.65-.85 2.95-2.25 3.75z" />
      <path d="M6.25 12.75h3.5M7 14.5h2" />
    </>
  ),
  /*
   * Where a place is for the robot, and how far it got (the thinking helper's answers, ADR 0039).
   * The robot is seen from above and faces up; the ring with a dot is the place.
   */
  placeAhead: (
    <>
      <path d="M5 15.25v-4.5h2l1-1.5 1 1.5h2v4.5z" {...FILLED} />
      <circle cx="8" cy="3.75" r="2.25" />
      <circle cx="8" cy="3.75" r="0.5" />
    </>
  ),
  placeLeft: (
    <>
      <path d="M9 11.25v-4.5h2l1-1.5 1 1.5h2v4.5z" {...FILLED} />
      <circle cx="3.5" cy="8.75" r="2.25" />
      <circle cx="3.5" cy="8.75" r="0.5" />
    </>
  ),
  placeRight: (
    <>
      <path d="M1 11.25v-4.5h2l1-1.5 1 1.5h2v4.5z" {...FILLED} />
      <circle cx="12.5" cy="8.75" r="2.25" />
      <circle cx="12.5" cy="8.75" r="0.5" />
    </>
  ),
  placeBehind: (
    <>
      <path d="M5 7v-4.5h2l1-1.5 1 1.5h2V7z" {...FILLED} />
      <circle cx="8" cy="12.25" r="2.25" />
      <circle cx="8" cy="12.25" r="0.5" />
    </>
  ),
  placeHere: (
    <>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M5 11V6.5h2L8 5l1 1.5h2V11z" {...FILLED} />
    </>
  ),
  reachShort: (
    <>
      <path d="M1 5.5h4.5v1.75L7 8 5.5 8.75v1.75H1z" {...FILLED} />
      <path d="M12.5 2.5v11" />
    </>
  ),
  reachLevel: (
    <>
      <path d="M2.5 5.5H7v1.75L8.5 8 7 8.75v1.75H2.5z" {...FILLED} />
      <path d="M9.75 2.5v11" />
    </>
  ),
  reachPast: (
    <>
      <path d="M8.5 5.5H13v1.75l1.5.75-1.5.75v1.75H8.5z" {...FILLED} />
      <path d="M5 2.5v11" />
    </>
  ),
  /** The robot turned away from where the place is. */
  wrongWay: (
    <>
      <path d="M8 14V9.5C8 6 5.5 4.5 2.5 4.5" />
      <path d="M5 2 2.5 4.5 5 7" />
      <circle cx="12.75" cy="4.5" r="2" />
      <circle cx="12.75" cy="4.5" r="0.5" />
    </>
  ),
  /** The robot stands still, and nothing comes. */
  nothing: (
    <>
      <path d="M1.5 12V7h2l1-1.5 1 1.5h2v5z" {...FILLED} />
      <path d="M10.25 9.5h.01M12.5 9.5h.01M14.75 9.5h.01" strokeWidth="1.75" />
    </>
  ),
  /** A speech bubble with a question mark: a question to take to an AI app of one's own. */
  ask: (
    <>
      <path d="M3.5 2.25h9a1.75 1.75 0 0 1 1.75 1.75v5.5a1.75 1.75 0 0 1-1.75 1.75H7.75L4.5 14v-2.75h-1A1.75 1.75 0 0 1 1.75 9.5V4A1.75 1.75 0 0 1 3.5 2.25z" />
      <path d="M6.4 5.35a1.6 1.6 0 1 1 2.35 1.4c-.5.27-.75.55-.75 1.05" strokeWidth="1.25" />
      <circle cx="8" cy="9.5" r="0.7" {...FILLED} />
    </>
  ),
  /** Two sheets, one behind the other: copy. */
  copy: (
    <>
      <rect x="5.5" y="5.5" width="8.75" height="8.75" rx="1.5" />
      <path d="M10.5 5.5V3.25a1.5 1.5 0 0 0-1.5-1.5H3.25a1.5 1.5 0 0 0-1.5 1.5V9a1.5 1.5 0 0 0 1.5 1.5H5.5" />
    </>
  ),
  /** From a tablet to a phone: one learner's stars, to another device. */
  devices: (
    <>
      <rect x="1.25" y="5.25" width="7.25" height="9" rx="1.1" />
      <rect x="11" y="7.75" width="3.9" height="6.5" rx="0.9" />
      <path d="M4.75 2.75h6.1a2.1 2.1 0 0 1 2.1 2.1M11.35 3.9l1.6 1.55L14.5 3.9" />
    </>
  ),
  /** Three dots joined up, one to two: share the program with others. */
  share: (
    <>
      <path d="M5.7 7l4.6-2.65M5.7 9l4.6 2.65" />
      <circle cx="4" cy="8" r="2" />
      <circle cx="12" cy="3.4" r="2" />
      <circle cx="12" cy="12.6" r="2" />
    </>
  ),
  /** A tray with an arrow going up: send the program to the hub without running it. */
  upload: (
    <>
      <path d="M1.75 9.5v4.25h12.5V9.5" />
      <path d="M8 10.25v-8.5M4.75 5 8 1.75 11.25 5" />
    </>
  ),
  /** A box with a lid: a repository, where a team's files are. */
  box: (
    <>
      <path d="M2.25 6v7.5h11.5V6" />
      <rect x="1.5" y="2.5" width="13" height="3.5" rx="0.75" />
      <path d="M6.25 8.75h3.5" />
    </>
  ),
  /** A key: a token. */
  key: (
    <>
      <circle cx="5" cy="11" r="3.25" />
      <path d="M7.4 8.6l6.1-6.1M11 5l2 2M9 7l1.5 1.5" />
    </>
  ),
  /** An open folder: open a file. */
  folder: <path d="M1.75 12.75v-9.5h4.5l1.5 2h6.5v7.5z" />,
  /** A bin: remove. */
  bin: <path d="M2.75 4.5h10.5M6 4.5V2.5h4v2M4.25 4.5l.6 9h6.3l.6-9M6.75 7.25v3.5M9.25 7.25v3.5" />,
  /** Three dots: there is more here. */
  dots: (
    <>
      <circle cx="3.25" cy="8" r="1.4" {...FILLED} />
      <circle cx="8" cy="8" r="1.4" {...FILLED} />
      <circle cx="12.75" cy="8" r="1.4" {...FILLED} />
    </>
  ),
  /** Four squares: every unit of the Learn map, to choose from. */
  grid: (
    <>
      <rect x="2" y="2" width="5" height="5" rx="1.2" />
      <rect x="9" y="2" width="5" height="5" rx="1.2" />
      <rect x="2" y="9" width="5" height="5" rx="1.2" />
      <rect x="9" y="9" width="5" height="5" rx="1.2" />
    </>
  ),
  /** A smiling face: a learner's face and name. */
  smile: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M5.5 9.5c1.5 1.75 3.5 1.75 5 0M6 6.25v.1M10 6.25v.1" />
    </>
  ),
  /** A flag on its pole: the levels made here. */
  flag: <path d="M3.75 14.25V2.25M3.75 2.5h8.5l-2 3 2 3h-8.5" />,
  /** A filled star: levels passed. */
  star: (
    <path
      d="M8 1.25l2 4.4 4.8.55-3.55 3.25.95 4.75L8 11.85 3.8 14.2l.95-4.75L1.2 6.2 6 5.65z"
      {...FILLED}
    />
  ),
  /** A box with an arrow going in: a backup of everything (ADR 0031). */
  backup: (
    <>
      <path d="M1.75 9.5v4.25h12.5V9.5" />
      <path d="M8 1.75v8M4.75 6.75 8 10l3.25-3.25" />
    </>
  ),
  /** The hub: a SPIKE Prime hub's square, its light matrix and its centre button. */
  hub: (
    <>
      <rect x="2.25" y="1.75" width="11.5" height="12.5" rx="2" />
      <path d="M5.5 5h5M5.5 7.5h5" />
      <circle cx="8" cy="11" r="1.25" {...FILLED} />
    </>
  ),
  /** A motor: its round body and the cross of its shaft. */
  motor: (
    <>
      <circle cx="8" cy="8" r="5.75" />
      <path d="M8 5.75v4.5M5.75 8h4.5" />
    </>
  ),
  /** A sensor: a square with its eye. */
  sensor: (
    <>
      <rect x="2.25" y="2.25" width="11.5" height="11.5" rx="2" />
      <circle cx="8" cy="8" r="2.5" />
    </>
  ),
  /** A hand, open: lift the robot, a hand under a sensor. */
  hand: (
    <path d="M5.25 8.5V3.75a1 1 0 0 1 2 0V7.5M7.25 7V2.75a1 1 0 0 1 2 0V7M9.25 7V3.75a1 1 0 0 1 2 0v5.5c0 2.75-1.5 5-4.25 5-2 0-3-1-4-2.75L1.75 9.25a1 1 0 0 1 1.75-1L5.25 10" />
  ),
  /** ✓: done, found. */
  check: <path d="M2.75 8.5 6.25 12l7-8" />,
  /** A clock: time is up. */
  clock: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.75V8l2.25 1.5" />
    </>
  ),
  /** Two arrows, one each way: change places. */
  swap: (
    <path d="M2.25 5.5h11M10.5 2.75l2.75 2.75-2.75 2.75M13.75 11h-11M5.5 8.25L2.75 11l2.75 2.75" />
  ),
  /** A plug pulled out: the link was lost. */
  unplug: (
    <>
      <path d="M1.75 14.25 4.5 11.5M11.5 4.5l2.75-2.75" />
      <path d="M4 7.75 8.25 12 6.5 13.75a3 3 0 0 1-4.25-4.25zM12 8.25 7.75 4 9.5 2.25a3 3 0 0 1 4.25 4.25z" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PICTURES;

/** One of the pictures above, beside a control's words: `<Icon name="ruler" /> Measure`. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PICTURES[name]}
    </svg>
  );
}
