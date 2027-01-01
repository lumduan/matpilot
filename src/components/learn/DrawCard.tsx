'use client';

import { Icon } from '@/components/Icon';
import { PageLink } from '@/components/PageLink';
import { useHoverSound } from '@/hooks/useHoverSound';
import { useMovesInView } from '@/hooks/useMovesInView';
import { useWords } from '@/hooks/useLocale';
import { PALETTE_RGB, type PaletteColour } from '@/lib/palette';

/** The star's five lines, each from where the last one ended, in the order they are drawn. */
const LINES: readonly (readonly [PaletteColour, string])[] = [
  ['red', 'M125 85H275'],
  ['orange', 'M275 85L153.6 173.2'],
  ['green', 'M153.6 173.2L200 30.5'],
  ['blue', 'M200 30.5L246.4 173.2'],
  ['purple', 'M246.4 173.2L125 85'],
];

/**
 * Draw with the robot (ADR 0059) on the Learn map, after unit 2, whose "repeat" makes a drawing of a
 * line and a turn. Its picture is a robot from above and the star it has drawn: pointed at, or for
 * a moment on a touch screen, the robot draws it (globals.css).
 */
export function DrawCard() {
  const words = useWords();
  const onPointerEnter = useHoverSound();
  const [ref, moving] = useMovesInView();
  return (
    <div className="draw-row" onPointerEnter={onPointerEnter}>
      <PageLink
        ref={ref}
        href="/learn/draw"
        className="learn-card draw-card"
        data-testid="draw-card"
        data-moving={moving || undefined}
      >
        <span className="draw-card-picture" aria-hidden="true">
          <svg viewBox="70 10 260 184" preserveAspectRatio="xMidYMid slice">
            <rect x="-200" y="-100" width="800" height="400" fill="#fbfbf7" />
            <path
              d="M100 0V200M150 0V200M200 0V200M250 0V200M300 0V200M0 50H400M0 100H400M0 150H400"
              stroke="#dfe3e4"
            />
            {LINES.map(([colour, d], k) => (
              <path
                key={colour}
                className="draw-card-line"
                style={{ animationDelay: `${k * 0.9}s` }}
                d={d}
                pathLength={1}
                fill="none"
                stroke={`rgb(${PALETTE_RGB[colour].join(' ')})`}
                strokeWidth="7"
                strokeLinecap="round"
              />
            ))}
            <g className="draw-card-robot" transform="translate(125 85)">
              <rect x="-11" y="-24" width="22" height="8" rx="3" fill="#22304a" />
              <rect x="-11" y="16" width="22" height="8" rx="3" fill="#22304a" />
              <path d="M18 -9H33M18 9H33" stroke="#22304a" strokeWidth="5" strokeLinecap="round" />
              <rect
                x="-22"
                y="-16.5"
                width="44"
                height="33"
                rx="6"
                fill="#fff"
                stroke="#22304a"
                strokeWidth="3.5"
              />
              <rect x="-11" y="-9" width="18" height="18" rx="3.5" fill="#f5b81f" />
            </g>
          </svg>
        </span>
        <span className="today-card-words">
          <strong>{words('draw.name')}</strong> <small>{words('draw.card')}</small>
        </span>
        <span className="today-card-play draw-card-play" aria-hidden="true">
          <Icon name="play" />
        </span>
      </PageLink>
    </div>
  );
}
