/**
 * The pictures on the home page's five cards (./HomeCards.tsx), drawn for MatPilot: one thing to
 * look at in each, no words, and no LEGO® element or logo. The parts with a `move-…` class move
 * while the card is pointed at, or for a moment on a touch screen (globals.css); every movement
 * begins at rest, so a still picture is a whole one.
 */

/** The friendly robot, its middle at (x, y), `size` times 125 wide. */
export function Robot({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <ellipse cx="0" cy="58" rx="62" ry="8" fill="#000" fillOpacity="0.2" />
      {[-34, 34].map((wheel) => (
        <g key={wheel}>
          <circle cx={wheel} cy="38" r="20" fill="#2a3340" />
          <circle cx={wheel} cy="38" r="9" fill="#5ad1f0" />
        </g>
      ))}
      <path d="M0-42v-14" stroke="#fff" strokeWidth="6" />
      <circle cx="0" cy="-60" r="8" fill="#ffc531" />
      <rect x="-46" y="-42" width="92" height="76" rx="18" fill="#fff" />
      <rect x="-46" y="14" width="92" height="20" rx="9" fill="#ffc531" />
      <rect x="-32" y="-30" width="64" height="36" rx="10" fill="#22304a" />
      <circle cx="-14" cy="-13" r="6" fill="#7ff0ff" />
      <circle cx="14" cy="-13" r="6" fill="#7ff0ff" />
      <path
        d="M-9 -2q9 7 18 0"
        fill="none"
        stroke="#7ff0ff"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </g>
  );
}

const ROAD = 'M-10 158C120 158 150 112 260 112s130 40 240 30 80-50 160-50';
const STAR = 'M0-15l4.5 9.5 10.5 1.3-7.7 7.2 2 10.4L0 8.3l-9.3 5.1 2-10.4-7.7-7.2 10.5-1.3z';

/** Learn: the robot drives along the road, past the stars, to the flag. */
function LearnPicture() {
  return (
    <svg viewBox="0 0 640 176" preserveAspectRatio="xMinYMid slice">
      <rect width="640" height="176" fill="#8fd8f7" />
      <circle cx="560" cy="34" r="19" fill="#fff3b0" />
      <path d="M0 92q110-44 230-8t410-14v106H0z" fill="#7ccf5c" />
      <path d={ROAD} fill="none" stroke="#4a5568" strokeWidth="40" />
      <path
        className="move-dash"
        d={ROAD}
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeDasharray="9 9"
      />
      {[
        [285, 70],
        [372, 82],
        [452, 72],
      ].map(([x, y], index) => (
        <g key={x} className="move-bob" style={{ animationDelay: `${index * 0.15}s` }}>
          <path
            transform={`translate(${x} ${y}) scale(1.2)`}
            d={STAR}
            fill="#ffc531"
            stroke="#fff"
            strokeWidth="2.5"
          />
        </g>
      ))}
      <path d="M560 118V44" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path className="move-wave" d="M563 46h50l-13 16 13 16h-50z" fill="#ef4444" />
      <g className="move-go">
        <Robot x={112} y={84} size={0.95} />
      </g>
    </svg>
  );
}

/** Blocks: three blocks that come apart and snap together again. */
function BlocksPicture() {
  const blocks = [
    {
      y: 26,
      width: 150,
      fill: '#ffb020',
      sign: <path d="M152 40l20 11-20 11z" fill="#fff" />,
    },
    {
      y: 70,
      width: 180,
      fill: '#2f7df6',
      sign: (
        <path
          d="M150 92h42m-12-10l12 10-12 10"
          fill="none"
          stroke="#fff"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ),
    },
    {
      y: 114,
      width: 130,
      fill: '#e0459b',
      sign: (
        <>
          <path d="M146 147v-24l22-5v24" fill="none" stroke="#fff" strokeWidth="5" />
          <circle cx="140" cy="147" r="7" fill="#fff" />
          <circle cx="162" cy="142" r="7" fill="#fff" />
        </>
      ),
    },
  ];
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#5b2aa8" />
      {blocks.map(({ y, width, fill, sign }, index) => (
        <g key={y} className="move-snap" style={{ animationDelay: `${index * 0.12}s` }}>
          <path
            d={`M70 ${y + 6}a6 6 0 0 1 6-6h14l6 8h20l6-8h${width - 58}a6 6 0 0 1 6 6v32a6 6 0 0 1-6 6h-${width - 58}l-6 8h-20l-6-8h-14a6 6 0 0 1-6-6z`}
            fill={fill}
            stroke="#fff"
            strokeOpacity="0.35"
            strokeWidth="2"
          />
          {sign}
        </g>
      ))}
    </svg>
  );
}

/** Robots: the robot beside a ruler. */
function RobotsPicture() {
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#ff7a3d" />
      <circle cx="160" cy="92" r="112" fill="#ff9561" />
      <path d="M70 28v124M62 28h16M62 152h16" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M62 59h9M62 90h9M62 121h9" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
      <g className="move-bob">
        <Robot x={160} y={88} size={1.12} />
      </g>
    </svg>
  );
}

/** Mats: the robot on a mat, its way to the flag drawn on it. */
function MatsPicture() {
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#35b5e8" />
      <path d="M40 52l240-18 26 122-286 10z" fill="#1d3b2c" fillOpacity="0.25" />
      <path d="M40 40l240-18 26 122-286 10z" fill="#8fd46a" />
      <ellipse cx="226" cy="66" rx="34" ry="16" fill="#5cc3f2" stroke="#fff" strokeWidth="4" />
      <path d="M62 60l44-3 3 30-50 3z" fill="#ef5350" />
      <path d="M58 58l26-21 27 17z" fill="#b3261e" />
      <path
        className="move-dash"
        d="M110 138c42 0 24-46 66-46s34 38 90 30"
        fill="none"
        stroke="#fff"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray="9 13"
      />
      <path d="M266 124V88" stroke="#22304a" strokeWidth="5" strokeLinecap="round" />
      <path className="move-wave" d="M268 88h28l-8 9 8 9h-28z" fill="#ffc531" />
      <g className="move-go">
        <Robot x={86} y={124} size={0.5} />
      </g>
    </svg>
  );
}

/** Docs: an open book with a picture and blocks in it. */
function DocsPicture() {
  return (
    <svg viewBox="0 0 320 176" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="176" fill="#ec5a8d" />
      <path
        d="M160 46C130 28 90 26 58 32v112c32-6 72-4 102 14 30-18 70-20 102-14V32c-32-6-72-4-102 14z"
        fill="#fff"
      />
      <path d="M160 46v112" stroke="#f3b7cd" strokeWidth="4" />
      <rect x="76" y="48" width="66" height="44" rx="6" fill="#bfe6fb" />
      <g className="move-bob">
        <Robot x={109} y={70} size={0.3} />
      </g>
      <path
        d="M78 108h60M78 122h44M180 58h62M180 72h48"
        stroke="#c9d1da"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path d="M182 92h26l5 6h12l5-6h12v24h-60z" fill="#8b3ddb" />
      <path d="M182 118h42v18h-42z" fill="#ffb020" />
    </svg>
  );
}

export const HOME_PICTURES = {
  learn: LearnPicture,
  blocks: BlocksPicture,
  robots: RobotsPicture,
  mats: MatsPicture,
  docs: DocsPicture,
} as const;
