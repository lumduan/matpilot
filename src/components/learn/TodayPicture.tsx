import { SCENE_RGB, GRID_MM, GRID_RGB, MAT_RGB, type Scene } from '@/lib/learn/scene';
import type { Level } from '@/lib/learn/level';

const rgb = (colour: readonly [number, number, number], share = 1) =>
  `rgb(${colour.join(' ')} / ${share * 100}%)`;

/** The colours of a flower bed's flowers. */
const FLOWERS = ['yellow', 'blue', 'yellow', 'purple'] as const;

/**
 * A day's mat from above, as a small picture (ADR 0055): the houses as houses, the flowers as
 * flowers, the flags as flags, and the robot where it starts. Without a word on it: it is looked
 * at as small as a stamp. One unit is a millimetre; the mat's y goes up, the drawing's down.
 */
export function TodayPicture({ level }: { level: Pick<Level, 'scene' | 'start'> }) {
  const { scene, start } = level;
  const up = (y: number) => scene.heightMm - y;
  return (
    <svg
      viewBox={`0 0 ${scene.widthMm} ${scene.heightMm}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="today-picture"
    >
      <rect width={scene.widthMm} height={scene.heightMm} fill={rgb(MAT_RGB)} />
      <g stroke={rgb(GRID_RGB)} strokeWidth={4}>
        {Array.from({ length: Math.ceil(scene.widthMm / GRID_MM) - 1 }, (_, k) => (
          <path key={`x${k}`} d={`M${(k + 1) * GRID_MM} 0V${scene.heightMm}`} />
        ))}
        {Array.from({ length: Math.ceil(scene.heightMm / GRID_MM) - 1 }, (_, k) => (
          <path key={`y${k}`} d={`M0 ${(k + 1) * GRID_MM}H${scene.widthMm}`} />
        ))}
      </g>
      {scene.zones.map((zone) => (
        <Place key={zone.id} zone={zone} up={up} />
      ))}
      {scene.parcels.map((parcel) => (
        <rect
          key={parcel.id}
          x={parcel.xMm - 30}
          y={up(parcel.yMm) - 30}
          width={60}
          height={60}
          rx={8}
          fill={rgb(SCENE_RGB[parcel.colour])}
          stroke="#1f2937"
          strokeWidth={8}
        />
      ))}
      {/* The robot, looking the way it starts: its hub, its wheels, and its claw in front. */}
      <g transform={`translate(${start.xMm} ${up(start.yMm)}) rotate(${-start.headingDeg})`}>
        <rect x={-34} y={-76} width={68} height={24} rx={8} fill="#22304a" />
        <rect x={-34} y={52} width={68} height={24} rx={8} fill="#22304a" />
        <path d="M60 -30H104M60 30H104" stroke="#22304a" strokeWidth={16} strokeLinecap="round" />
        <rect x={-70} y={-52} width={140} height={104} rx={18} fill="#fff" />
        <rect
          x={-70}
          y={-52}
          width={140}
          height={104}
          rx={18}
          fill="none"
          stroke="#22304a"
          strokeWidth={10}
        />
        <rect x={-36} y={-28} width={56} height={56} rx={10} fill="#f5b81f" />
      </g>
    </svg>
  );
}

/** A place on the mat, with what stands on it. */
function Place({
  zone,
  up,
}: {
  readonly zone: Scene['zones'][number];
  readonly up: (y: number) => number;
}) {
  const colour = SCENE_RGB[zone.colour];
  const [x, y] = [zone.xMm + zone.widthMm / 2, up(zone.yMm + zone.heightMm / 2)];
  const ground = (share = 1) => (
    <rect
      x={zone.xMm}
      y={up(zone.yMm + zone.heightMm)}
      width={zone.widthMm}
      height={zone.heightMm}
      rx={12}
      fill={rgb(colour, share)}
    />
  );
  if (zone.kind === 'goal') {
    return (
      <g>
        {ground(0.35)}
        <g transform={`translate(${x} ${y})`} stroke="#22304a" strokeWidth={9}>
          <rect x={-52} y={-12} width={104} height={74} rx={6} fill="#fff" />
          <path d="M-74 -8L0 -76L74 -8Z" strokeLinejoin="round" fill={rgb(colour)} />
          <rect x={-16} y={18} width={32} height={44} fill={rgb(colour)} />
        </g>
      </g>
    );
  }
  if (zone.kind === 'keep-out') {
    const across = Math.max(1, Math.round(zone.widthMm / 105));
    const down = Math.max(1, Math.round(zone.heightMm / 105));
    return (
      <g>
        <rect
          x={zone.xMm}
          y={up(zone.yMm + zone.heightMm)}
          width={zone.widthMm}
          height={zone.heightMm}
          rx={24}
          fill={rgb(colour)}
        />
        {Array.from({ length: across * down }, (_, k) => {
          const fx = zone.xMm + ((k % across) + 0.5) * (zone.widthMm / across);
          const fy =
            up(zone.yMm + zone.heightMm) + (Math.floor(k / across) + 0.5) * (zone.heightMm / down);
          const petals = rgb(SCENE_RGB[FLOWERS[(k + Math.floor(k / across)) % FLOWERS.length]!]);
          return (
            <g key={k} transform={`translate(${fx} ${fy})`} fill={petals}>
              <circle cx={-17} r={17} />
              <circle cx={17} r={17} />
              <circle cy={-17} r={17} />
              <circle cy={17} r={17} />
              <circle r={12} fill="#22304a" />
            </g>
          );
        })}
      </g>
    );
  }
  if (zone.id.startsWith('flag')) {
    return (
      <g transform={`translate(${x} ${y})`}>
        <circle r={44} fill={rgb(colour, 0.35)} />
        <path d="M-22 40V-52" stroke="#22304a" strokeWidth={12} strokeLinecap="round" />
        <path d="M-16 -52L46 -28L-16 -4Z" fill={rgb(colour)} stroke="#22304a" strokeWidth={6} />
      </g>
    );
  }
  return ground();
}
