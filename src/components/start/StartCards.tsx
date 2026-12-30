'use client';

import type { ReactNode } from 'react';
import { useHoverSound } from '@/hooks/useHoverSound';
import { useMovesInView } from '@/hooks/useMovesInView';
import { START_PICTURES } from './pictures';

/**
 * What to press on a page with nothing on it yet, as big drawn cards like the home page's
 * (../home/HomeCards.tsx): a picture, the button's own name and one short line. A child sees what
 * there is to choose without reading a paragraph; the clips under the cards explain the rest.
 */
export function StartCards({
  className = '',
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return <ul className={`picture-cards start-cards ${className}`.trim()}>{children}</ul>;
}

export function StartCard({
  picture,
  word,
  line,
  onPress,
  disabled = false,
  testId,
}: {
  readonly picture: keyof typeof START_PICTURES;
  readonly word: string;
  readonly line: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
  readonly testId: string;
}) {
  const [ref, moving] = useMovesInView();
  const onPointerEnter = useHoverSound();
  const Picture = START_PICTURES[picture];
  return (
    <li className={`start-card-${picture}`} onPointerEnter={onPointerEnter}>
      <button
        ref={ref}
        type="button"
        className="picture-card"
        onClick={onPress}
        disabled={disabled}
        data-testid={testId}
        data-moving={moving || undefined}
      >
        <span className="picture-card-picture" aria-hidden="true">
          <Picture />
        </span>
        <span className="picture-card-word">{word}</span>{' '}
        <span className="picture-card-line">{line}</span>
      </button>
    </li>
  );
}
