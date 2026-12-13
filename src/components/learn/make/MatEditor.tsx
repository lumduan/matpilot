'use client';

import { useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  SNAP_MM,
  moveHandle,
  movePiece,
  snap,
  type Handle,
  type Piece,
} from '@/lib/learn/own-edit';
import type { OwnLevel, Outline } from '@/lib/learn/own-level';
import { useWords } from '@/hooks/useLocale';
import { SceneDrawing } from '../SceneDrawing';

type Target = { readonly piece: Piece } | { readonly handle: Handle };

interface Drag {
  readonly target: Target;
  readonly base: OwnLevel;
  readonly fromX: number;
  readonly fromY: number;
}

/**
 * The maker's mat (ADR 0023): press a piece to choose it, drag it to move it (in steps of 10 mm),
 * drag a zone's corner to size it, a line's points to bend it, and the robot's dot to turn it. The
 * arrow keys move the chosen piece too, 10 mm a press (50 with Shift).
 */
export function MatEditor({
  level,
  outline,
  selected,
  onSelect,
  onChange,
}: {
  level: OwnLevel;
  outline: Outline;
  selected: Piece | null;
  onSelect: (piece: Piece | null) => void;
  onChange: (level: OwnLevel) => void;
}) {
  const words = useWords();
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const { scene } = level;

  /** Where the pointer is on the mat, mm (through the drawing's own transform). */
  const toMat = (event: { clientX: number; clientY: number }) => {
    const drawing = svg.current!;
    const matrix = drawing.getScreenCTM();
    const local = matrix
      ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
      : new DOMPoint(0, 0);
    return { x: local.x, y: scene.heightMm - local.y };
  };

  const begin = (target: Target, event: ReactPointerEvent<SVGElement>) => {
    event.stopPropagation();
    if (event.button !== 0) return;
    if ('piece' in target) onSelect(target.piece);
    const at = toMat(event);
    drag.current = { target, base: level, fromX: at.x, fromY: at.y };
    svg.current?.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const now = drag.current;
    if (!now) return;
    const at = toMat(event);
    const next =
      'piece' in now.target
        ? movePiece(now.base, now.target.piece, snap(at.x - now.fromX), snap(at.y - now.fromY))
        : moveHandle(now.base, now.target.handle, at.x, at.y);
    onChange(next);
  };

  const end = (event: ReactPointerEvent<SVGSVGElement>) => {
    drag.current = null;
    if (svg.current?.hasPointerCapture(event.pointerId)) {
      svg.current.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!selected) return;
    const step = event.shiftKey ? 50 : SNAP_MM;
    const moves: Record<string, readonly [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const by = moves[event.key];
    if (!by) return;
    event.preventDefault();
    onChange(movePiece(level, selected, by[0], by[1]));
  };

  return (
    <div
      className="maker-mat"
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={words('make.matAria')}
      data-testid="maker-mat"
    >
      <SceneDrawing
        svgRef={svg}
        className="maker-mat-drawing"
        maxHeight="(100dvh - 15rem)"
        scene={scene}
        start={level.start}
        outline={outline}
        selected={selected}
        label={words('make.matLabel', { w: scene.widthMm, h: scene.heightMm })}
        onPiece={(piece, event) => begin({ piece }, event)}
        onHandle={(handle, event) => begin({ handle }, event)}
        onPointerDown={() => onSelect(null)}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
      />
    </div>
  );
}
