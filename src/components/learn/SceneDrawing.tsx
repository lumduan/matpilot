'use client';

import type { PointerEvent as ReactPointerEvent, ReactNode, Ref } from 'react';
import { useWords } from '@/hooks/useLocale';
import { samePiece, type Handle, type Piece } from '@/lib/learn/own-edit';
import type { OwnStart, Outline } from '@/lib/learn/own-level';
import { GRID_MM, GRID_RGB, MAT_RGB, ROAD_RGB, SCENE_RGB, type Scene } from '@/lib/learn/scene';

const rgb = (colour: readonly [number, number, number]) =>
  `rgb(${colour[0]} ${colour[1]} ${colour[2]})`;

/** About the course robot's outline, until its model is read. */
export const ROUGH_OUTLINE: Outline = { minX: -70, maxX: 110, minY: -65, maxY: 65 };

/** How far ahead of the robot's middle its heading handle sits, mm. */
export const HEADING_HANDLE_MM = 170;

/**
 * A made level's mat seen from above, drawn in SVG from its shapes (../../lib/learn/scene.ts): for
 * the map's pictures, and, with the pointer callbacks, the maker's mat editor. One SVG unit is a
 * millimetre; the mat's y goes up, the drawing's down.
 */
export function SceneDrawing({
  scene,
  start,
  outline = ROUGH_OUTLINE,
  selected = null,
  onPiece,
  onHandle,
  svgRef,
  label,
  className,
  fill = false,
  maxHeight,
  children,
  ...events
}: {
  scene: Scene;
  start: OwnStart;
  outline?: Outline;
  selected?: Piece | null;
  /** A piece was pressed (to select and drag it). */
  onPiece?: (piece: Piece, event: ReactPointerEvent<SVGElement>) => void;
  onHandle?: (handle: Handle, event: ReactPointerEvent<SVGElement>) => void;
  svgRef?: Ref<SVGSVGElement>;
  label: string;
  className?: string;
  /** Fill the box it is in (a picture on the map), instead of keeping the mat's shape. */
  fill?: boolean;
  /** The tallest it may be (CSS), keeping the mat's shape: the maker's mat fits the window. */
  maxHeight?: string;
  children?: ReactNode;
  onPointerDown?: (event: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (event: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (event: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerCancel?: (event: ReactPointerEvent<SVGSVGElement>) => void;
}) {
  const words = useWords();
  const W = scene.widthMm;
  const H = scene.heightMm;
  const sy = (y: number) => H - y;
  const editing = onPiece !== undefined;
  const press = (piece: Piece) =>
    onPiece ? (event: ReactPointerEvent<SVGElement>) => onPiece(piece, event) : undefined;
  const grab = (handle: Handle) =>
    onHandle ? (event: ReactPointerEvent<SVGElement>) => onHandle(handle, event) : undefined;
  const isSelected = (piece: Piece) => samePiece(selected, piece);
  // Lines and letters a fixed share of the mat, so a small picture and a big one look alike.
  const unit = Math.max(W, H) / 400;

  const a = (start.headingDeg * Math.PI) / 180;
  const corner = (x: number, y: number) =>
    `${start.xMm + x * Math.cos(a) - y * Math.sin(a)},${sy(start.yMm + x * Math.sin(a) + y * Math.cos(a))}`;
  const robot = [
    corner(outline.minX, outline.minY),
    corner(outline.maxX, outline.minY),
    corner(outline.maxX, outline.maxY),
    corner(outline.minX, outline.maxY),
  ].join(' ');
  const arrow = [corner(outline.maxX - 10, 0), corner(10, 40), corner(10, -40)].join(' ');
  const headingX = start.xMm + HEADING_HANDLE_MM * Math.cos(a);
  const headingY = start.yMm + HEADING_HANDLE_MM * Math.sin(a);

  const grid: ReactNode[] = [];
  if (scene.grid) {
    for (let x = GRID_MM; x < W; x += GRID_MM) {
      grid.push(<line key={`x${x}`} x1={x} y1={0} x2={x} y2={H} />);
    }
    for (let y = GRID_MM; y < H; y += GRID_MM) {
      grid.push(<line key={`y${y}`} x1={0} y1={sy(y)} x2={W} y2={sy(y)} />);
    }
  }

  return (
    <svg
      ref={svgRef}
      className={className}
      viewBox={`0 0 ${W} ${H}`}
      style={
        fill
          ? undefined
          : {
              aspectRatio: `${W} / ${H}`,
              ...(maxHeight ? { width: `min(100%, calc(${maxHeight} * ${W / H}))` } : {}),
            }
      }
      role="img"
      aria-label={label}
      {...events}
    >
      <rect x={0} y={0} width={W} height={H} fill={rgb(MAT_RGB)} />
      <g stroke={rgb(GRID_RGB)} strokeWidth={Math.max(1, unit * 0.6)}>
        {grid}
      </g>
      {scene.zones
        .filter((zone) => !zone.hidden)
        .map((zone) => {
          const piece: Piece = { kind: 'zone', id: zone.id };
          // The name fits across its zone: a bold letter is about 0.68 of its size wide.
          const size = Math.min(
            Math.max(14, Math.min(zone.widthMm, zone.heightMm) * 0.16),
            (zone.widthMm * 0.9) / (Math.max(1, zone.label.length) * 0.68),
          );
          return (
            <g
              key={zone.id}
              className={editing ? 'scene-piece' : undefined}
              data-selected={isSelected(piece) || undefined}
              onPointerDown={press(piece)}
              data-testid={editing ? `piece-${zone.id}` : undefined}
            >
              <rect
                x={zone.xMm}
                y={sy(zone.yMm + zone.heightMm)}
                width={zone.widthMm}
                height={zone.heightMm}
                fill={rgb(SCENE_RGB[zone.colour])}
              />
              <text
                x={zone.xMm + size * 0.4}
                y={sy(zone.yMm + zone.heightMm) + size * 1.1}
                fontSize={size}
                fontWeight={700}
                fill={zone.colour === 'yellow' ? 'rgb(40 32 0 / 85%)' : 'rgb(255 255 255 / 95%)'}
                pointerEvents="none"
              >
                {zone.label}
              </text>
            </g>
          );
        })}
      {scene.roads.map((road, index) => {
        const piece: Piece = { kind: 'road', index };
        const points = road.points.map(([x, y]) => `${x},${sy(y)}`).join(' ');
        return (
          <g
            key={index}
            className={editing ? 'scene-piece' : undefined}
            data-selected={isSelected(piece) || undefined}
            onPointerDown={press(piece)}
            data-testid={editing ? `piece-road-${index}` : undefined}
          >
            {/* A wider, clear line under it, so a thin line is easy to press. */}
            {editing && (
              <polyline
                points={points}
                fill="none"
                stroke="transparent"
                strokeWidth={Math.max(road.widthMm, 36)}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <polyline
              points={points}
              fill="none"
              stroke={rgb(ROAD_RGB)}
              strokeWidth={road.widthMm}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })}
      {scene.obstacles.map((block) => {
        const piece: Piece = { kind: 'obstacle', id: block.id };
        return (
          <rect
            key={block.id}
            className={editing ? 'scene-piece' : undefined}
            data-selected={isSelected(piece) || undefined}
            onPointerDown={press(piece)}
            x={block.xMm - block.lengthMm / 2}
            y={sy(block.yMm + block.widthMm / 2)}
            width={block.lengthMm}
            height={block.widthMm}
            fill="#8a8f99"
            stroke="#4b5059"
            strokeWidth={Math.max(2, unit * 0.8)}
            data-testid={editing ? `piece-${block.id}` : undefined}
          />
        );
      })}
      {scene.parcels.map((parcel) => {
        const piece: Piece = { kind: 'parcel', id: parcel.id };
        return (
          <rect
            key={parcel.id}
            className={editing ? 'scene-piece' : undefined}
            data-selected={isSelected(piece) || undefined}
            onPointerDown={press(piece)}
            x={parcel.xMm - parcel.sizeMm / 2}
            y={sy(parcel.yMm + parcel.sizeMm / 2)}
            width={parcel.sizeMm}
            height={parcel.sizeMm}
            rx={3}
            fill={rgb(SCENE_RGB[parcel.colour])}
            stroke="#1f2937"
            strokeWidth={Math.max(2, unit * 0.6)}
            data-testid={editing ? `piece-${parcel.id}` : undefined}
          />
        );
      })}
      {/* A hidden zone (a place a goal checks, not drawn on the mat): dashed, in the maker only. */}
      {editing &&
        scene.zones
          .filter((zone) => zone.hidden)
          .map((zone) => {
            const piece: Piece = { kind: 'zone', id: zone.id };
            return (
              <g
                key={zone.id}
                className="scene-piece"
                data-selected={isSelected(piece) || undefined}
                onPointerDown={press(piece)}
                data-testid={`piece-${zone.id}`}
              >
                <rect
                  x={zone.xMm}
                  y={sy(zone.yMm + zone.heightMm)}
                  width={zone.widthMm}
                  height={zone.heightMm}
                  fill={`${rgb(SCENE_RGB[zone.colour]).slice(0, -1)} / 14%)`}
                  stroke={rgb(SCENE_RGB[zone.colour])}
                  strokeWidth={Math.max(2, unit * 0.8)}
                  strokeDasharray={`${unit * 3} ${unit * 2}`}
                />
                <text
                  x={zone.xMm + 6}
                  y={sy(zone.yMm + zone.heightMm) - 6}
                  fontSize={Math.max(12, unit * 4)}
                  fill="#39424c"
                  pointerEvents="none"
                >
                  {words('make.notDrawn', { name: zone.label })}
                </text>
              </g>
            );
          })}
      <g
        className={editing ? 'scene-piece scene-robot' : 'scene-robot'}
        data-selected={isSelected({ kind: 'robot' }) || undefined}
        onPointerDown={press({ kind: 'robot' })}
        data-testid={editing ? 'piece-robot' : undefined}
      >
        <polygon
          points={robot}
          fill="rgb(31 95 191 / 28%)"
          stroke="#1f5fbf"
          strokeWidth={Math.max(3, unit)}
          strokeLinejoin="round"
        />
        <polygon points={arrow} fill="#1f5fbf" />
      </g>
      {editing && selected && (
        <Handles scene={scene} start={start} selected={selected} grab={grab} unit={unit} />
      )}
      {editing && isSelected({ kind: 'robot' }) && (
        <g>
          <line
            x1={start.xMm}
            y1={sy(start.yMm)}
            x2={headingX}
            y2={sy(headingY)}
            stroke="#1f5fbf"
            strokeDasharray={`${unit * 2} ${unit * 2}`}
            strokeWidth={Math.max(2, unit * 0.6)}
            pointerEvents="none"
          />
          <circle
            className="scene-handle"
            cx={headingX}
            cy={sy(headingY)}
            r={Math.max(14, unit * 4)}
            onPointerDown={grab({ kind: 'robot-heading' })}
            data-testid="handle-heading"
          />
        </g>
      )}
      {scene.walls && (
        <rect
          x={0}
          y={0}
          width={W}
          height={H}
          fill="none"
          stroke="#6b5a45"
          strokeWidth={Math.max(6, unit * 2.5)}
          pointerEvents="none"
        />
      )}
      {children}
    </svg>
  );
}

/** The selected piece's handles. */
function Handles({
  scene,
  selected,
  grab,
  unit,
}: {
  scene: Scene;
  start: OwnStart;
  selected: Piece;
  grab: (handle: Handle) => ((event: ReactPointerEvent<SVGElement>) => void) | undefined;
  unit: number;
}) {
  const H = scene.heightMm;
  const r = Math.max(12, unit * 3.5);
  if (selected.kind === 'zone') {
    const zone = scene.zones.find((each) => each.id === selected.id);
    if (!zone) return null;
    return (
      <rect
        className="scene-handle"
        x={zone.xMm + zone.widthMm - r}
        y={H - (zone.yMm + zone.heightMm) - r}
        width={r * 2}
        height={r * 2}
        onPointerDown={grab({ kind: 'zone-corner', id: zone.id })}
        data-testid="handle-zone-corner"
      />
    );
  }
  if (selected.kind === 'road') {
    const road = scene.roads[selected.index];
    if (!road) return null;
    return (
      <g>
        {road.points.map(([x, y], point) => (
          <circle
            key={point}
            className="scene-handle"
            cx={x}
            cy={H - y}
            r={r}
            onPointerDown={grab({ kind: 'road-point', index: selected.index, point })}
            data-testid={`handle-road-point-${point}`}
          />
        ))}
      </g>
    );
  }
  return null;
}
