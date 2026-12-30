import { Robot } from '@/components/home/pictures';

/**
 * The pictures on the cards of a page with nothing on it yet (./StartCards.tsx), drawn for
 * MatPilot like the home page's: one thing to look at in each, no words, no LEGO® element or logo.
 * What has a `move-…` class moves while the card is pointed at (globals.css), from rest and back.
 */

/** Make a robot: the robot over a ruler, its width marked off. */
function MeasurePicture() {
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#ff7a3d" />
      <circle cx="160" cy="70" r="104" fill="#ff9561" />
      <g className="move-bob">
        <Robot x={160} y={81} size={0.88} />
      </g>
      <path
        d="M112 100v32M208 100v32"
        stroke="#fff"
        strokeWidth="4"
        strokeDasharray="7 7"
        strokeLinecap="round"
      />
      <rect x="62" y="134" width="196" height="30" rx="5" fill="#ffe08a" />
      <path
        d="M75 134v14M92 134v9M109 134v14M126 134v9M143 134v14M160 134v9M177 134v14M194 134v9M211 134v14M228 134v9M245 134v14"
        stroke="#7a4b00"
        strokeWidth="3"
      />
    </svg>
  );
}

/** One little box seen from a corner, its nearest top corner at (x, y). */
function Box({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0l22-11-22-11-22 11z" fill={fill} />
      <path d="M0 0v24l-22-11v-24z" fill={fill} />
      <path d="M0 0v24l22-11v-24z" fill={fill} />
      <path d="M0 0v24l-22-11v-24z" fill="#000" fillOpacity="0.14" />
      <path d="M0 0v24l22-11v-24z" fill="#000" fillOpacity="0.3" />
    </g>
  );
}

/** From a model: a model built on a computer comes out of it as a robot. */
function ModelPicture() {
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#5b2aa8" />
      <rect x="50" y="36" width="112" height="84" rx="9" fill="#22304a" />
      <rect x="57" y="43" width="98" height="70" rx="4" fill="#e9f6ff" />
      <path d="M38 120h136l-8 15H46z" fill="#c9d1da" />
      <Box x={84} y={83} fill="#35b5e8" />
      <Box x={128} y={83} fill="#ffb020" />
      <g className="move-snap">
        <Box x={106} y={70} fill="#ec5a8d" />
      </g>
      <path
        className="move-dash"
        d="M170 80h21"
        fill="none"
        stroke="#ffc531"
        strokeWidth="8"
        strokeDasharray="9 9"
      />
      <path d="M188 65l17 15-17 15z" fill="#ffc531" />
      <g className="move-bob">
        <Robot x={244} y={90} size={0.62} />
      </g>
    </svg>
  );
}

/** The robot with a claw, holding a parcel. */
function ClawPicture() {
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#ffc531" />
      <path d="M0 136h320v40H0z" fill="#f2a900" />
      <g className="move-go">
        <path d="M150 96h44" stroke="#22304a" strokeWidth="13" strokeLinecap="round" />
        <path
          d="M194 96l14-22h30M194 96l14 26h30"
          fill="none"
          stroke="#22304a"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="212" y="80" width="36" height="36" rx="4" fill="#ef5350" />
        <path d="M230 80v36M212 98h36" stroke="#fff" strokeWidth="5" />
        <Robot x={112} y={88} size={0.98} />
      </g>
    </svg>
  );
}

/** Add a mat: the sheet a competition prints comes down onto the table. */
function SheetPicture() {
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#35b5e8" />
      <path d="M52 118l216-14 30 62H22z" fill="#1b6f95" />
      <g className="move-bob">
        <path d="M84 22h118l34 32v88H84z" fill="#fff" />
        <path d="M202 22v32h34z" fill="#c9e7f5" />
        <rect x="98" y="66" width="124" height="62" rx="4" fill="#8fd46a" />
        <rect x="106" y="74" width="24" height="22" rx="3" fill="#ef5350" />
        <ellipse cx="196" cy="88" rx="16" ry="9" fill="#5cc3f2" />
        <path
          d="M118 116c24 0 20-22 44-22s22 22 48 20"
          fill="none"
          stroke="#22304a"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M100 38h62M100 51h40" stroke="#c9d1da" strokeWidth="6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** One of the town's houses, the middle of its foot at (x, y). */
function House({ x, y, wall, roof }: { x: number; y: number; wall: string; roof: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-19" y="-32" width="38" height="32" fill={wall} />
      <path d="M-26-30L0-54l26 24z" fill={roof} />
      <rect x="-6" y="-17" width="12" height="17" fill="#fff" />
    </g>
  );
}

/** The example mat: a little town at the water, a road through it, the robot on the road. */
function TownPicture() {
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#7ccf5c" />
      <path d="M0 0h320v42q-80 20-160 6T0 56z" fill="#4db8ea" />
      <g className="move-bob">
        <path d="M146 35h34l-6 9h-22z" fill="#fff" />
        <path d="M163 33V18l13 15z" fill="#ef5350" />
      </g>
      <House x={52} y={94} wall="#ef5350" roof="#b3261e" />
      <House x={122} y={88} wall="#ffc531" roof="#b7791f" />
      <House x={204} y={88} wall="#2f7df6" roof="#1b4fa3" />
      <House x={272} y={94} wall="#1f9d63" roof="#0f6b40" />
      <path d="M0 108h320v54H0z" fill="#4a5568" />
      <path
        className="move-dash"
        d="M0 135h320"
        stroke="#fff"
        strokeWidth="4"
        strokeDasharray="9 9"
      />
      <g className="move-go">
        <Robot x={92} y={116} size={0.52} />
      </g>
    </svg>
  );
}

/** A sheet of paper with a corner turned down and a few blocks on it, its middle at (x, y). */
function Paper({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-34-46h48l20 20v72h-68z" fill="#fff" />
      <path d="M14-46v20h20z" fill="#c9d1da" />
      <rect x="-24" y="-24" width="30" height="12" rx="4" fill="#ec5a8d" />
      <rect x="-24" y="-8" width="44" height="12" rx="4" fill="#8b3ddb" />
      <rect x="-24" y="8" width="36" height="12" rx="4" fill="#35b5e8" />
    </g>
  );
}

/** A round button with an arrow, up or down, at (x, y): it tells opening from saving, so it stays in
    the middle third, which a narrow card shows too. */
function Arrow({ x, y, up }: { x: number; y: number; up: boolean }) {
  return (
    <g transform={`translate(${x} ${y})${up ? '' : ' rotate(180)'}`}>
      <circle r="21" fill="#22304a" />
      <path
        d="M0 11v-21M-9-2l9-9 9 9"
        fill="none"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** This computer: a paper comes out of its folder, or goes into it. */
function FolderPicture({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#ffc531" />
      <circle cx="160" cy="86" r="104" fill="#ffd35e" />
      <path d="M78 58a8 8 0 0 1 8-8h46l14 15h88a8 8 0 0 1 8 8v78H78z" fill="#1b4fa3" />
      <g className="move-bob">
        <Paper x={160} y={72} />
      </g>
      <path d="M66 92h188l-14 58a8 8 0 0 1-8 6H88a8 8 0 0 1-8-6z" fill="#2f7df6" />
      <Arrow x={204} y={44} up={up} />
    </svg>
  );
}

/** One of the team, from the shoulders up, at (x, y). */
function Mate({ x, hair, shirt, skin }: { x: number; hair: string; shirt: string; skin: string }) {
  return (
    <g transform={`translate(${x} 142)`}>
      <path d="M-28 40a28 25 0 0 1 56 0z" fill={shirt} />
      <circle cy="-2" r="19" fill={skin} />
      <path d="M-20-3a20 20 0 0 1 40 0q-12-3-19-11-8 9-21 11z" fill={hair} />
      <circle cx="-6.5" cy="1" r="2.3" fill="#22304a" />
      <circle cx="6.5" cy="1" r="2.3" fill="#22304a" />
      <path
        d="M-5 7q5 4.5 10 0"
        fill="none"
        stroke="#22304a"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </g>
  );
}

/** The shelf itself: a cloud with the team's things in it, in the colours of their pages. */
function Cloud() {
  return (
    <>
      <path
        d="M92 104a30 30 0 0 1-4-59.7A46 46 0 0 1 174 26a36 36 0 0 1 54 20 29.5 29.5 0 0 1-2 58z"
        fill="#fff"
      />
      {[
        [112, '#ff7a3d'],
        [160, '#35b5e8'],
        [208, '#ffc531'],
      ].map(([x, fill]) => (
        <rect key={x} x={Number(x) - 17} y="57" width="34" height="34" rx="9" fill={String(fill)} />
      ))}
      <rect x="103" y="69" width="18" height="13" rx="3.5" fill="#fff" />
      <path d="M112 69v-5" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M151 80c7 0 4-11 11-11h7"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M203 83V65h13l-4 5 4 5h-13"
        fill="none"
        stroke="#402b00"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

/** The team's shelf alone, as a small picture beside its name. */
export function TeamShelf() {
  return (
    <svg viewBox="48 0 224 116" focusable="false">
      <Cloud />
    </svg>
  );
}

/** The same in a wide strip, for the settings: this computer, the shelf, and the team around it. */
export function TeamStrip() {
  return (
    <svg viewBox="0 0 480 112" focusable="false">
      <circle cx="240" cy="56" r="150" fill="#7d4bd3" />
      <g transform="translate(-10 0)">
        <rect x="34" y="26" width="84" height="56" rx="8" fill="#22304a" />
        <rect x="41" y="33" width="70" height="42" rx="3" fill="#ffc531" />
        <path d="M22 86h108l-7 9H29z" fill="#c9d1da" />
        <g transform="translate(76 54) scale(0.36)">
          <Paper x={0} y={0} />
        </g>
      </g>
      <path
        d="M126 56h20M137 47l10 9-10 9M336 56h22M349 47l10 9-10 9"
        fill="none"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g transform="translate(100 -2) scale(0.9)">
        <Cloud />
      </g>
      <g transform="translate(296 -18) scale(0.72)">
        <Mate x={128} hair="#3b2314" shirt="#35b5e8" skin="#f3c9a5" />
        <Mate x={224} hair="#8a4b1f" shirt="#ec5a8d" skin="#f7d7bd" />
        <Mate x={176} hair="#22304a" shirt="#ffc531" skin="#c98d62" />
      </g>
    </svg>
  );
}

/** The team's GitHub: one shelf in the cloud for everybody, to take from or to put on. */
function TeamPicture({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#6d3bc4" />
      <circle cx="160" cy="60" r="112" fill="#7d4bd3" />
      <g className="move-bob">
        <Cloud />
        <g transform="translate(160 31) scale(0.86)">
          <Arrow x={0} y={0} up={up} />
        </g>
      </g>
      <Mate x={84} hair="#3b2314" shirt="#35b5e8" skin="#f3c9a5" />
      <Mate x={160} hair="#22304a" shirt="#ffc531" skin="#c98d62" />
      <Mate x={236} hair="#8a4b1f" shirt="#ec5a8d" skin="#f7d7bd" />
    </svg>
  );
}

const OpenFile = () => <FolderPicture up />;
const SaveFile = () => <FolderPicture up={false} />;
const TeamOpen = () => <TeamPicture up={false} />;
const TeamSave = () => <TeamPicture up />;

export const START_PICTURES = {
  measure: MeasurePicture,
  model: ModelPicture,
  claw: ClawPicture,
  sheet: SheetPicture,
  town: TownPicture,
  'open-file': OpenFile,
  'save-file': SaveFile,
  'team-open': TeamOpen,
  'team-save': TeamSave,
} as const;
