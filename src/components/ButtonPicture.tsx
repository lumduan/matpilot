import Image from 'next/image';
import type { ReactNode } from 'react';

/**
 * The little picture in front of a button's word (the maintainer's ask of 2026-12-30: "with a
 * picture and colours that suit children"), a line drawing on a square of the button's colour, as the
 * pages' pictures in the top bar are (./PageIcon.tsx). **Every button has a colour of its own, and
 * buttons that belong together have near ones** (the maintainer, the same day): yellow to red for my
 * work, greens for what the robot does, blues for where it is watched. The same thing has the same
 * picture and colour on every page. The button takes the class `toned toned-<colour>`
 * (`tonedClass`), which gives its edge and ground a little of that colour (globals.css). Decoration
 * only: the word beside it is the button's name.
 */
export const BUTTON_TONES = [
  // My work, yellow to red.
  'mat',
  'load',
  'save',
  'share',
  'picture',
  'film',
  'fresh',
  // What the robot does, greens.
  'debug',
  'start',
  'robot',
  'play',
  'upload',
  // Python, sea colours.
  'copy',
  'python',
  'edit',
  'program',
  // Where it is watched, blues.
  'follow',
  'above',
  'screen',
  'whole',
  'solid',
  // What is heard.
  'sound',
  // A closer look at a run, purples.
  'ruler',
  'steps',
  // How a page is used.
  'help',
  // The hub's own buttons.
  'hub',
  // On paper.
  'print',
] as const;

export type ButtonTone = (typeof BUTTON_TONES)[number];

const SOLID = { fill: 'currentColor' } as const;
/** The robot is yellow in every picture that shows where it is watched from. */
const ROBOT = '#ffd54a';

const PICTURES = {
  /** A folder, open, with its page coming out. */
  load: (
    <>
      <path d="M3 19V6h6l2 2.5h8V11" />
      <path d="M3 19l3-8h16l-3 8z" {...SOLID} />
    </>
  ),
  /** Into the tray. */
  save: (
    <path d="M12 3v11M7.5 9.8L12 14.3l4.5-4.5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
  ),
  /** One to two. */
  share: (
    <>
      <path d="M8 11l8-4.2M8 13l8 4.2" />
      <circle cx="5.8" cy="12" r="2.6" {...SOLID} />
      <circle cx="18" cy="5.8" r="2.6" {...SOLID} />
      <circle cx="18" cy="18.2" r="2.6" {...SOLID} />
    </>
  ),
  /** A picture: hills and a sun in a frame. */
  picture: (
    <>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path d="M5 17.500l4.500-5.500 3.200 3.800 2.300-2.600 4 4.300z" {...SOLID} />
      <circle cx="16.200" cy="8.700" r="1.400" {...SOLID} />
    </>
  ),
  /** A piece of film, with its holes, and what plays it. */
  filmStrip: (
    <>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path
        d="M6.5 4v16M17.5 4v16M2.5 9.300h4M2.500 14.700h4M17.500 9.300h4M17.500 14.700h4"
        strokeWidth="1.6"
      />
      <path d="M10 8.600v6.800l5-3.400z" {...SOLID} />
    </>
  ),
  /** An empty page. */
  fresh: (
    <path d="M13.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5zM13.5 3v5.5H19M12 11.5v6M9 14.5h6" />
  ),
  run: <path d="M7 4l13 8-13 8z" {...SOLID} />,
  stop: <rect x="5.5" y="5.5" width="13" height="13" rx="2" {...SOLID} />,
  pause: <path d="M8.5 5v14M15.5 5v14" strokeWidth="4" />,
  /** The robot on a computer's screen. */
  screen: (
    <>
      <rect x="2.5" y="3.5" width="19" height="13" rx="2" />
      <path d="M8.5 20.5h7M12 7V6" />
      <rect x="8" y="7.5" width="8" height="5.8" rx="1.6" {...SOLID} />
    </>
  ),
  /** Into the hub, with its lights. */
  upload: (
    <>
      <path d="M12 12.5V2.8M8 6.6l4-4 4 4" />
      <path d="M7 10.5H5.5a1.5 1.5 0 0 0-1.5 1.5v7.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V12a1.5 1.5 0 0 0-1.5-1.5H17" />
      <path d="M8.5 17h.1M12 17h.1M15.5 17h.1" />
    </>
  ),
  /** A ladybird. */
  debug: (
    <>
      <path d="M8.5 7a3.5 3.5 0 0 1 7 0" {...SOLID} />
      <path d="M12 21a6.5 6.5 0 0 1-6.5-6.5V13A6 6 0 0 1 8 8h8a6 6 0 0 1 2.5 5v1.5A6.5 6.5 0 0 1 12 21zM12 8.5V21" />
      <path d="M9 13h.1M15 13h.1M9.3 17h.1M14.7 17h.1M8.5 3.5L7 2M15.5 3.5L17 2" />
    </>
  ),
  /** The mat from above, flat as a map, with the robot on it. */
  above: (
    <>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <rect x="8" y="8.8" width="8" height="6.4" rx="1.4" fill={ROBOT} stroke="none" />
      <path d="M9.5 7.6h5M9.5 16.4h5" stroke={ROBOT} strokeWidth="1.8" />
    </>
  ),
  /** What 3D means: the robot stands on the mat, with a top, a front and a side. */
  solid: (
    <>
      <path
        d="M1.5 20.5L6 14h12l4.5 6.5z"
        fill="currentColor"
        fillOpacity="0.35"
        strokeWidth="1.6"
      />
      <path d="M12 2.5l6 2.8-6 2.8-6-2.8z" fill="#fff6cf" stroke="none" />
      <path d="M6 5.3l6 2.8v9l-6-2.8z" fill={ROBOT} stroke="none" />
      <path d="M18 5.3l-6 2.8v9l6-2.8z" fill="#d99a00" stroke="none" />
      <circle cx="8" cy="9.4" r="0.9" fill="#402b00" stroke="none" />
      <circle cx="10.4" cy="10.5" r="0.9" fill="#402b00" stroke="none" />
    </>
  ),
  /** The whole mat, seen from its edge. */
  whole: (
    <>
      <path d="M2 19L6.5 6h11L22 19z" fill="currentColor" fillOpacity="0.25" />
      <path d="M4.2 12.5h15.6M12 6v13" strokeWidth="1.4" />
      <rect x="6.2" y="13.6" width="4.2" height="3.6" rx="1" fill={ROBOT} stroke="none" />
    </>
  ),
  /** The camera behind the robot. */
  follow: (
    <>
      <rect x="1.8" y="8" width="10.5" height="9" rx="2" {...SOLID} />
      <path d="M12.3 12.5l3.7-2.800v5.600z" {...SOLID} />
      <rect x="18.2" y="9" width="4.3" height="7" rx="1.3" fill={ROBOT} stroke="none" />
      <path d="M4 5.2h5.5" />
    </>
  ),
  ruler: <path d="M3 15.5L15.5 3 21 8.5 8.5 21zM7 11.5l2.2 2.2M10 8.5l3 3M13 5.5l2.2 2.2" />,
  steps: <path d="M3 20h5v-5h5v-5h5V5h3.5" />,
  again: <path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4L20 9.3M20 4v5.3h-5.3" />,
  skip: (
    <>
      <path d="M5 5l10 7-10 7z" {...SOLID} />
      <path d="M19 5v14" />
    </>
  ),
  sound: (
    <>
      <path d="M3.5 9.5v5H7l5 4v-13l-5 4z" {...SOLID} />
      <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4" />
    </>
  ),
  muted: (
    <>
      <path d="M3.5 9.5v5H7l5 4v-13l-5 4z" {...SOLID} />
      <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
    </>
  ),
  /** A printer, a page coming out of it. */
  print: (
    <>
      <path d="M7 8V3.5h10V8" />
      <path d="M7 17H4.5A1.5 1.5 0 0 1 3 15.5v-6A1.5 1.5 0 0 1 4.5 8h15A1.5 1.5 0 0 1 21 9.5v6a1.5 1.5 0 0 1-1.5 1.5H17" />
      <path d="M7 13.5h10v7H7z" {...SOLID} />
    </>
  ),
  /** A pencil. */
  edit: (
    <path d="M4 20l1.2-5L16 4.2a2.1 2.1 0 0 1 3 0l.8.8a2.1 2.1 0 0 1 0 3L9 18.8zM14 6.3l3.7 3.7" />
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2" {...SOLID} />
      <path d="M15.5 4.5h-10a2 2 0 0 0-2 2v9" />
    </>
  ),
  /** A window to type in. */
  program: (
    <>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path d="M6.5 9l3 3-3 3M12.5 15.5h5" />
    </>
  ),
  /** Two blocks, one on the other. */
  blocks: (
    <>
      <path d="M3 4.5h18v6.3h-8.5l-1.3 1.7H8l-1.3-1.7H3z" {...SOLID} />
      <path d="M3 13.8h2.3L6.7 15.5h5.8l1.4-1.7h3.6v6H3z" {...SOLID} opacity="0.7" />
    </>
  ),
  /** A mat with a plus. */
  addMat: (
    <>
      <path d="M21 10.5V6.5A1.5 1.5 0 0 0 19.5 5h-15A1.5 1.5 0 0 0 3 6.5v11A1.5 1.5 0 0 0 4.5 19H12" />
      <path d="M17.5 13.5v7M14 17h7" />
    </>
  ),
  /** The real robot, on its wheels. */
  robot: (
    <>
      <rect x="5" y="7" width="14" height="10" rx="2.5" {...SOLID} />
      <path d="M12 7V3.5M3 11v5M21 11v5" />
    </>
  ),
  /** The robot goes back to its start. */
  toStart: <path d="M9 6L4 11l5 5M4.5 11H15a5 5 0 0 1 5 5v3" />,
  film: <path d="M7.5 4.5v15l12-7.5z" {...SOLID} />,
} satisfies Record<string, ReactNode>;

export type ButtonPictureName = keyof typeof PICTURES | 'python';

export const BUTTON_PICTURES = [...Object.keys(PICTURES), 'python'] as readonly ButtonPictureName[];

/** A button with a picture: its colour on its edge, and a little on its ground. */
export const tonedClass = (tone: ButtonTone) => `toned toned-${tone}`;

/**
 * The Python logo, the maintainer's choice of 2026-12-30 (our own thin snake looked like a bean
 * sprout). It is the Python Software Foundation's file, unchanged, with the ™ that its policy asks to
 * go with the logo always (globals.css puts it there): https://www.python.org/psf/trademarks/. A
 * drawing of our own made from it, or another colour, would need the Foundation's permission.
 */
function PythonLogo() {
  return (
    <span className="python-logo" aria-hidden="true">
      <span className="button-picture">
        <Image src="/python-logo.svg" alt="" width={111} height={135} unoptimized />
      </span>
    </span>
  );
}

export function ButtonPicture({ name }: { readonly name: ButtonPictureName }) {
  if (name === 'python') return <PythonLogo />;
  return (
    <span className="button-picture" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        {PICTURES[name]}
      </svg>
    </span>
  );
}
