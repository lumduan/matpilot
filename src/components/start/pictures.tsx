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

export const START_PICTURES = {
  measure: MeasurePicture,
  model: ModelPicture,
  claw: ClawPicture,
  sheet: SheetPicture,
  town: TownPicture,
} as const;
