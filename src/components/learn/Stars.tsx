'use client';

import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';

/** Whose stars they are, as a screen reader hears them. */
const LABELS: Record<'best' | 'run' | 'guide', WordKey> = {
  best: 'learn2d.starsBest',
  run: 'learn2d.starsRun',
  guide: 'learn2d.starsGuide',
};

/** Up to three stars, filled for `count` of them. */
export function Stars({ count, label }: { count: number; label: keyof typeof LABELS }) {
  const words = useWords();
  return (
    <span
      className="learn-stars"
      role="img"
      aria-label={words('learn2d.stars', { count, label: words(LABELS[label]) })}
      data-stars={count}
    >
      {[1, 2, 3].map((star) => (
        <span
          key={star}
          aria-hidden="true"
          className={star <= count ? 'learn-star-on' : 'learn-star-off'}
        >
          ★
        </span>
      ))}
    </span>
  );
}
