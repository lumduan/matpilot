'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { savePicture, type PictureState } from '@/hooks/savePicture';
import { useDrawing } from '@/hooks/useDrawing';
import type { FilmRun } from '@/hooks/useFilm';
import { useWords } from '@/hooks/useLocale';
import { DRAW_LEVEL, drawingSays } from '@/lib/learn/draw';
import { DRAWING_PX, drawDrawing } from '@/lib/learn/drawing-picture';
import { hasLine, lineOf } from '@/lib/learn/drawn-line';
import type { SimResult } from '@/lib/sim/runner';
import { FilmButton } from './FilmDialog';

/**
 * What a run drew (ADR 0059), from straight above, to look at and to keep: the picture shown is the
 * one saved. When the robot did not drive there is none, and `said` tells why.
 */
export function Drawing({
  result,
  said,
  film,
}: {
  readonly result: SimResult;
  /** The run as the page shows it, for a film of it (ADR 0062). */
  readonly film: FilmRun | null;
  /** What there is to say of the run: the time was up, a block is not joined. */
  readonly said: readonly string[];
}) {
  const words = useWords();
  const { ink } = useDrawing();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<PictureState>('ready');
  const line = useMemo(() => lineOf(result.frames), [result]);
  const drawn = hasLine(line);
  const says = drawingSays(result.end.reason, drawn, said);
  useEffect(() => {
    const pen = canvas.current?.getContext('2d');
    if (pen) drawDrawing(pen, line, DRAW_LEVEL.scene, ink, 'matpilot.org');
  }, [line, ink, drawn]);
  const save = async () => {
    if (!canvas.current) return;
    setState('making');
    setState(
      await savePicture('matpilot-drawing.png', canvas.current).catch(() => 'failed' as const),
    );
  };
  return (
    <div
      className="learn-result draw-done"
      data-testid="draw-done"
      data-drawn={drawn}
      role="status"
    >
      {drawn && (
        <canvas
          ref={canvas}
          width={DRAWING_PX}
          height={DRAWING_PX}
          role="img"
          aria-label={words('draw.yours')}
          data-testid="draw-picture"
        />
      )}
      <div>
        <p className="learn-result-title">{words(says.title)}</p>
        {says.said.map((each) => (
          <p key={each}>{each}</p>
        ))}
        {drawn && (
          <div className="film-ways">
            <button
              type="button"
              className={`button button-small ${tonedClass('save')}`}
              onClick={() => void save()}
              disabled={state === 'making'}
              data-testid="draw-save"
            >
              <ButtonPicture name="save" />
              {words('draw.save')}
            </button>
            {film && (
              <FilmButton
                run={film}
                end={() => canvas.current && { kind: 'picture', picture: canvas.current }}
              />
            )}
          </div>
        )}
        {(state === 'saved' || state === 'failed') && (
          <p>{words(state === 'saved' ? 'cert.pictureSaved' : 'draw.saveFailed')}</p>
        )}
      </div>
    </div>
  );
}
