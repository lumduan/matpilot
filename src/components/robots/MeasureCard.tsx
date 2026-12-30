'use client';

import { Children, useRef, type ReactNode } from 'react';
import { useMovesWhilePointed, useTakeTurns } from '@/hooks/useMeasureMoves';
import { useWords } from '@/hooks/useLocale';
import { PanelLines } from '../mats/panel-pictures';

/**
 * A number to measure: a small moving picture that shows how, one word, and the number's box
 * (the maintainer's ask of 2026-12-30). Pressing the picture goes into the box. On a robot made on
 * the page a mark in the corner says whether the number was measured yet.
 */
export function MeasureCard({
  picture,
  children,
  title,
  mark,
  myTurn = false,
  onTurnOver,
  testId,
}: {
  picture: ReactNode;
  /** The number's box (./NumberField.tsx). */
  children: ReactNode;
  /** What to measure, in a sentence. */
  title?: string | undefined;
  /** Whether it was measured; none for a robot that has no marks. */
  mark?: {
    readonly word: string;
    readonly done: boolean;
    readonly onDone: (done: boolean) => void;
  };
  /** On a touch screen the cards of a row move one after the other. */
  myTurn?: boolean;
  onTurnOver?: () => void;
  testId: string;
}) {
  const words = useWords();
  const card = useRef<HTMLDivElement>(null);
  const { moving, handlers } = useMovesWhilePointed(myTurn, onTurnOver);
  return (
    <div
      ref={card}
      className="measure-card"
      data-moving={moving || undefined}
      data-left={(mark && !mark.done) || undefined}
      data-testid={testId}
      onKeyDown={(event) => {
        // Enter in the box: the number is right as it is.
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) mark?.onDone(true);
      }}
      {...handlers}
    >
      {/* Only a larger place to press for the box, which has the words: nothing for a keyboard. */}
      <div
        className="measure-card-picture"
        title={title}
        onClick={() => card.current?.querySelector('input')?.focus()}
      >
        {picture}
      </div>
      {mark && (
        <button
          type="button"
          className="measure-mark"
          aria-pressed={mark.done}
          aria-label={words('robots.measured.label', { what: mark.word })}
          title={words(mark.done ? 'robots.measured.yes' : 'robots.measured.no')}
          onClick={() => mark.onDone(!mark.done)}
          data-testid={`${testId}-mark`}
        >
          <span>{mark.done ? <PanelLines name="tick" /> : <PanelLines name="ruler" />}</span>
        </button>
      )}
      {children}
    </div>
  );
}

/** A row of such cards; `cards` makes each one, told when it is its turn to move by itself. */
export function MeasureCards({
  count,
  first = null,
  cards,
  children,
}: {
  count: number;
  /** The first card still to be measured: it shows by itself, once, how that is done. */
  first?: number | null;
  cards: (turn: (index: number) => { myTurn: boolean; onTurnOver: () => void }) => ReactNode;
  children?: ReactNode;
}) {
  const { ref, turn, next } = useTakeTurns(count, first);
  return (
    <div className="measure-cards" ref={ref} data-cards={count}>
      {Children.toArray(cards((index) => ({ myTurn: turn === index, onTurnOver: next })))}
      {children}
    </div>
  );
}
