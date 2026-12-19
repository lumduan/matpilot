'use client';

import type { ReactNode } from 'react';
import { useWords } from '@/hooks/useLocale';
import type { FloorTouch, Load, ModelBalance } from '@/lib/ldraw/balance';
import type { Vec3 } from '@/lib/ldraw/model';
import {
  partTag,
  type DrawnKind,
  type DrawnPart,
  type ModelRobot,
} from '@/lib/ldraw/robot-from-model';

type Point = { readonly x: number; readonly y: number };

/** The convex hull of a few points (Andrew's monotone chain). */
function hull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
  if (sorted.length < 3) return sorted;
  const turn = (o: Point, a: Point, b: Point) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length >= 2 && turn(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** Tags moved sideways until none covers another (parts can sit on top of each other). */
function placeTags<T extends { x: number; y: number }>(tags: readonly T[], gap: number): T[] {
  const placed: T[] = [];
  for (const tag of tags) {
    let x = tag.x;
    for (let step = 1; step <= 12; step += 1) {
      if (!placed.some((other) => Math.hypot(other.x - x, other.y - tag.y) < gap)) break;
      // Right, left, further right, further left…
      x = tag.x + gap * Math.ceil(step / 2) * (step % 2 === 1 ? 1 : -1);
    }
    placed.push({ ...tag, x });
  }
  return placed;
}

/** The usual sign for where a weight is: a circle with two opposite quarters filled. */
function WeightMark({ at, size, warn }: { at: Point; size: number; warn: boolean }) {
  return (
    <g
      className={`model-weight${warn ? ' model-weight-warn' : ''}`}
      transform={`translate(${at.x} ${at.y})`}
      data-testid="model-weight-mark"
    >
      <circle r={size} />
      <path
        d={`M 0 0 L ${size} 0 A ${size} ${size} 0 0 1 0 ${size} Z M 0 0 L ${-size} 0 A ${size} ${size} 0 0 1 0 ${-size} Z`}
      />
    </g>
  );
}

/** What the robot carries (ADR 0020, 2026-12-18): a small square at its middle. */
function LoadMark({ at, size }: { at: Point; size: number }) {
  return (
    <rect
      className="model-load-mark"
      x={at.x - size}
      y={at.y - size}
      width={size * 2}
      height={size * 2}
      data-testid="model-load-mark"
    />
  );
}

/** A small triangle pointing up at a point on the floor (the side view): something touches it. */
function TouchMark({ x, size }: { x: number; size: number }) {
  return <path className="model-touch" d={`M ${x} 0 l ${-size * 0.6} ${size} h ${size * 1.2} z`} />;
}

/** The point a robot tips or leans onto, in the side view: a ring where it would touch. */
function TipMark({ touch, size }: { touch: FloorTouch; size: number }) {
  return (
    <circle
      className="model-tip"
      cx={touch.xMm}
      cy={-touch.zMm}
      r={size}
      data-testid="model-tip-mark"
    />
  );
}

const ORDER: Record<DrawnKind, number> = { part: 0, hub: 1, 'drive-wheel': 2, motor: 3, sensor: 4 };

/** A part to mark in a drawing: a motor or sensor by its place in the lists, or a drive wheel. */
export interface PartMark {
  readonly ref: { readonly list: 'motors' | 'sensors'; readonly index: number } | null;
  readonly role: string;
}

/** Whether a drawn part is the marked one: its motor or sensor, or the wheel on that side. */
function isMarked(part: DrawnPart, mark: PartMark | null): boolean {
  if (!mark) return false;
  if (part.ref && mark.ref) {
    return part.ref.list === mark.ref.list && part.ref.index === mark.ref.index;
  }
  if (part.kind !== 'drive-wheel' || (mark.role !== 'left' && mark.role !== 'right')) return false;
  const y = part.corners.reduce((sum, corner) => sum + corner[1], 0) / part.corners.length;
  return mark.role === 'left' ? y > 0 : y < 0;
}

function View({
  robot,
  title,
  project,
  depth,
  extras,
  tags,
  also = [],
  mark = null,
}: {
  robot: ModelRobot;
  title: string;
  /** A part drawn in the accent colour, with its tag (src/components/robots/HubPortsPanel.tsx). */
  mark?: PartMark | null;
  /** More points the drawing must show (ROBOT frame, mm): a load held outside the parts. */
  also?: readonly Vec3[];
  /** From the ROBOT frame (mm) to the drawing (x right, y down). */
  project: (p: Vec3) => Point;
  /** Drawn later when larger: what is in front in this view. */
  depth: (part: DrawnPart) => number;
  extras: (size: number) => ReactNode;
  tags: boolean;
}) {
  const shapes = robot.parts
    .map((part) => ({ part, points: hull(part.corners.map(project)) }))
    .sort((p, q) => ORDER[p.part.kind] - ORDER[q.part.kind] || depth(p.part) - depth(q.part));
  const all = [...shapes.flatMap((shape) => shape.points), ...also.map(project)];
  const minX = Math.min(...all.map((p) => p.x), 0);
  const maxX = Math.max(...all.map((p) => p.x), 0);
  const minY = Math.min(...all.map((p) => p.y), 0);
  const maxY = Math.max(...all.map((p) => p.y), 0);
  const size = Math.max(maxX - minX, maxY - minY, 50);
  const margin = size * 0.12;
  const font = Math.max(8, size / 22);
  return (
    <figure className="model-view">
      <svg
        viewBox={`${minX - margin} ${minY - margin - font} ${maxX - minX + 2 * margin} ${maxY - minY + 2 * margin + font}`}
        role="img"
        aria-label={title}
      >
        {shapes.map(({ part, points }, index) => (
          <polygon
            key={index}
            className={`model-part model-part-${part.kind}${isMarked(part, mark) ? ' model-part-mark' : ''}`}
            points={points.map((p) => `${p.x},${p.y}`).join(' ')}
          />
        ))}
        {extras(font)}
        {tags &&
          placeTags(
            shapes
              .filter(({ part }) => part.ref)
              .map(({ part, points }) => ({
                ref: part.ref!,
                x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
                y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
              })),
            font * 2,
          ).map(({ ref, x, y }) => (
            <g
              key={`${ref.list}-${ref.index}`}
              className={
                mark?.ref?.list === ref.list && mark.ref.index === ref.index
                  ? 'model-tag model-tag-mark'
                  : 'model-tag'
              }
              transform={`translate(${x} ${y})`}
            >
              <circle r={font * 0.95} />
              <text y={font * 0.35} fontSize={font}>
                {partTag(robot, ref.list, ref.index)}
              </text>
            </g>
          ))}
      </svg>
      <figcaption>{title}</figcaption>
    </figure>
  );
}

/**
 * The model from above with one motor, sensor or drive wheel marked: what a step of Fill in from
 * the hub asks the child to turn or cover (ADR 0037 D4).
 */
export function ModelFromAbove({
  robot,
  mark,
  title,
}: {
  robot: ModelRobot;
  mark: PartMark;
  title: string;
}) {
  const halfTrack = robot.wheels.trackMm / 2;
  return (
    <View
      robot={robot}
      title={title}
      project={(p) => ({ x: -p[1], y: -p[0] })}
      depth={(part) => Math.max(...part.corners.map((c) => c[2]))}
      tags
      mark={mark}
      extras={(font) => (
        <>
          <line className="robot-axle" x1={-halfTrack} y1={0} x2={halfTrack} y2={0} />
          <path
            className="robot-front"
            d={`M 0 ${-robot.body.lengthMm + robot.body.axleFromBackMm - font * 2.2} l ${-font * 0.7} ${font} h ${font * 1.4} z`}
          />
        </>
      )}
    />
  );
}

/**
 * A LEGO model as MatPilot reads it (ADR 0017): every part's box, from above (front up, like the
 * robot drawing) and from the right side (front to the right), coloured by what it is, with the
 * motors and sensors tagged as in the dialog's list.
 */
export function ModelDrawing({
  robot,
  balance = robot.balance,
  load = null,
  warn = false,
}: {
  robot: ModelRobot;
  /** Its balance as shown, when not the model's own: with a load (src/lib/ldraw/balance.ts). */
  balance?: ModelBalance | null;
  /** What it carries: drawn as a small square, its weight counted in `balance`. */
  load?: Load | null;
  /** Its balance needs a look (./ModelDialog.tsx): the weight's mark is drawn in the warning colour. */
  warn?: boolean;
}) {
  const words = useWords();
  const halfTrack = robot.wheels.trackMm / 2;
  const loadAt: Vec3[] = load ? [[load.aheadMm, load.leftMm, load.upMm]] : [];
  const weight = balance?.weight ?? null;
  const tipsOnto =
    balance?.state === 'leans'
      ? balance.onto
      : balance?.state === 'stands' && warn
        ? (balance.tips?.onto ?? null)
        : null;
  return (
    <div className="model-drawing" data-testid="model-drawing">
      <View
        robot={robot}
        title={words('model.view.above')}
        project={(p) => ({ x: -p[1], y: -p[0] })}
        depth={(part) => Math.max(...part.corners.map((c) => c[2]))}
        tags
        also={loadAt}
        extras={(font) => (
          <>
            <line className="robot-axle" x1={-halfTrack} y1={0} x2={halfTrack} y2={0} />
            <circle className="robot-pivot" cx={0} cy={0} r={font * 0.35} />
            <path
              className="robot-front"
              d={`M 0 ${-robot.body.lengthMm + robot.body.axleFromBackMm - font * 2.2} l ${-font * 0.7} ${font} h ${font * 1.4} z`}
            />
            {load && <LoadMark at={{ x: -load.leftMm, y: -load.aheadMm }} size={font * 0.45} />}
            {weight && (
              <WeightMark at={{ x: -weight.yMm, y: -weight.xMm }} size={font * 0.6} warn={warn} />
            )}
          </>
        )}
      />
      <View
        robot={robot}
        title={words('model.view.side')}
        project={(p) => ({ x: p[0], y: -p[2] })}
        depth={(part) => -Math.min(...part.corners.map((c) => c[1]))}
        tags={false}
        also={loadAt}
        extras={(font) => (
          <>
            <line
              className="model-floor"
              x1={-robot.body.axleFromBackMm - 20}
              y1={0}
              x2={robot.body.lengthMm - robot.body.axleFromBackMm + 20}
              y2={0}
            />
            {balance?.state === 'stands' && (
              <>
                <TouchMark x={0} size={font * 0.7} />
                <TouchMark x={balance.on.xMm} size={font * 0.7} />
                {balance.also && <TouchMark x={balance.also.xMm} size={font * 0.7} />}
              </>
            )}
            {tipsOnto && <TipMark touch={tipsOnto} size={font * 0.45} />}
            {load && <LoadMark at={{ x: load.aheadMm, y: -load.upMm }} size={font * 0.45} />}
            {weight && (
              <>
                <line
                  className={`model-plumb${warn ? ' model-plumb-warn' : ''}`}
                  x1={weight.xMm}
                  y1={-weight.zMm}
                  x2={weight.xMm}
                  y2={0}
                />
                <WeightMark at={{ x: weight.xMm, y: -weight.zMm }} size={font * 0.6} warn={warn} />
              </>
            )}
          </>
        )}
      />
      <ul className="model-key" aria-label={words('model.key')}>
        <li>
          <span className="model-swatch model-part-hub" /> {words('model.key.hub')}
        </li>
        <li>
          <span className="model-swatch model-part-motor" /> {words('model.key.motor')}
        </li>
        <li>
          <span className="model-swatch model-part-sensor" /> {words('model.key.sensor')}
        </li>
        <li>
          <span className="model-swatch model-part-drive-wheel" /> {words('model.key.wheel')}
        </li>
        <li>
          <span className="model-swatch model-part-part" /> {words('model.key.other')}
        </li>
        {weight && (
          <li>
            <svg className="model-key-mark" viewBox="-7 -7 14 14" aria-hidden="true">
              <WeightMark at={{ x: 0, y: 0 }} size={5} warn={warn} />
            </svg>{' '}
            {words('model.key.weight')}
          </li>
        )}
        {load && (
          <li>
            <svg className="model-key-mark" viewBox="-7 -7 14 14" aria-hidden="true">
              <rect className="model-load-mark" x={-4} y={-4} width={8} height={8} />
            </svg>{' '}
            {words('model.key.load')}
          </li>
        )}
        {balance?.state === 'stands' && (
          <li>
            <svg className="model-key-mark" viewBox="-7 -7 14 14" aria-hidden="true">
              <path className="model-touch" d="M 0 -5 l -5 9 h 10 z" />
            </svg>{' '}
            {words('model.key.stands')}
          </li>
        )}
        {tipsOnto && (
          <li>
            <svg className="model-key-mark" viewBox="-7 -7 14 14" aria-hidden="true">
              <circle className="model-tip" r={4.5} />
            </svg>{' '}
            {balance?.state === 'leans' ? words('model.key.leans') : words('model.key.tips')}
          </li>
        )}
      </ul>
    </div>
  );
}
