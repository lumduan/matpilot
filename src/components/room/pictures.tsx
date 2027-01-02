/**
 * The pictures of the page for the big screen (./RoomPage.tsx), drawn for MatPilot like the home
 * page's: one thing to look at in each, no words. They stand still: the class reads beside them.
 */

const INK = '#22304a';

/** A tablet held upright, its middle at (x, y), with what it shows drawn on it. */
function Tablet({ x, y, children }: { x: number; y: number; children?: React.ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-27" y="-37" width="54" height="74" rx="8" fill={INK} />
      <rect x="-22" y="-31" width="44" height="62" rx="3" fill="#fff" />
      {children}
    </g>
  );
}

/** Type: a browser with a line to type in, over the keys. */
export function TypePicture() {
  return (
    <svg viewBox="0 0 160 120" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#35b5e8" />
      <rect x="18" y="16" width="124" height="34" rx="9" fill={INK} />
      <rect x="25" y="23" width="110" height="20" rx="10" fill="#fff" />
      <path d="M36 33h46" stroke="#1b6f95" strokeWidth="6" strokeLinecap="round" />
      <path d="M92 26v14" stroke="#ef5350" strokeWidth="4" strokeLinecap="round" />
      <rect x="18" y="60" width="124" height="46" rx="9" fill="#e9f6ff" />
      <path
        d="M30 72h100M30 84h100"
        stroke={INK}
        strokeWidth="8"
        strokeDasharray="8 7.33"
        strokeLinecap="butt"
      />
      <path d="M54 96h52" stroke={INK} strokeWidth="8" />
    </svg>
  );
}

/** Scan: a tablet's camera sees a code, with the four corners that cameras draw round it. */
export function ScanPicture() {
  return (
    <svg viewBox="0 0 160 120" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#8b3ddb" />
      <rect x="42" y="10" width="76" height="100" rx="11" fill={INK} />
      <rect x="49" y="18" width="62" height="84" rx="4" fill="#fff" />
      <path
        d="M56 46V34h12M92 34h12v12M104 74v12H92M68 86H56V74"
        fill="none"
        stroke="#ffb020"
        strokeWidth="5"
      />
      <path
        d="M63 41h13v13H63zM84 41h13v13H84zM63 66h13v13H63z"
        fill="none"
        stroke={INK}
        strokeWidth="5"
      />
      <path d="M82 64h6v6h-6zM92 64h7v6h-7zM86 74h6v7h-6zM95 75h5v6h-5z" fill={INK} />
    </svg>
  );
}

/** Same Wi-Fi: one box with its waves, and two devices that hear them. */
export function WifiPicture() {
  return (
    <svg viewBox="0 0 160 120" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#1f9d63" />
      <path
        d="M52 46a40 40 0 0 1 56 0M63 58a24 24 0 0 1 34 0"
        fill="none"
        stroke="#fff"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <circle cx="80" cy="72" r="7" fill="#fff" />
      <rect x="56" y="86" width="48" height="18" rx="6" fill={INK} />
      <circle cx="68" cy="95" r="3.5" fill="#ffc531" />
      <circle cx="80" cy="95" r="3.5" fill="#7ff0ff" />
      <g>
        <rect x="12" y="62" width="30" height="42" rx="5" fill={INK} />
        <rect x="16" y="67" width="22" height="32" rx="2" fill="#e9f6ff" />
        <rect x="118" y="62" width="30" height="42" rx="5" fill={INK} />
        <rect x="122" y="67" width="22" height="32" rx="2" fill="#e9f6ff" />
      </g>
    </svg>
  );
}

/** Only this computer: the computer has the page, the tablet beside it has none. */
export function OnlyHerePicture() {
  return (
    <svg viewBox="0 0 200 120" aria-hidden="true">
      <rect width="200" height="120" rx="16" fill="#ffc531" />
      <rect x="18" y="22" width="92" height="62" rx="7" fill={INK} />
      <rect x="24" y="28" width="80" height="50" rx="3" fill="#fff" />
      <path d="M8 86h112l-7 12H15z" fill="#7a8798" />
      <path
        d="M46 54l13 13 24-27"
        fill="none"
        stroke="#1f9d63"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Tablet x={158} y={60}>
        <path
          d="M-11-11l22 22M11-11l-22 22"
          stroke="#d9482b"
          strokeWidth="9"
          strokeLinecap="round"
        />
      </Tablet>
    </svg>
  );
}

/** The dark window that gives MatPilot away, with its large digits, and the browser they go to. */
export function WindowPicture() {
  return (
    <svg viewBox="0 0 200 120" aria-hidden="true">
      <rect width="200" height="120" rx="16" fill="#5b5fe0" />
      <rect x="14" y="20" width="86" height="80" rx="7" fill="#101720" />
      <rect x="14" y="20" width="86" height="13" rx="6" fill="#7a8798" />
      <path
        d="M27 50l6-5v28M43 46h13v12H43v14h13M67 46h13v27H67M69 59h11"
        fill="none"
        stroke="#7ff0ff"
        strokeWidth="5"
      />
      <path d="M26 86h44" stroke="#59636e" strokeWidth="5" strokeLinecap="round" />
      <path d="M108 60h18" stroke="#ffc531" strokeWidth="8" />
      <path d="M124 47l17 13-17 13z" fill="#ffc531" />
      <rect x="146" y="28" width="42" height="64" rx="6" fill={INK} />
      <rect x="150" y="33" width="34" height="11" rx="5" fill="#fff" />
      <rect x="150" y="49" width="34" height="37" rx="3" fill="#8fd8f7" />
    </svg>
  );
}
