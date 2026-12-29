import type { WordKey } from '@/lib/i18n/words';
import type { OwnKind } from '@/lib/learn/own-level';

/** A made level's kind on its picture, as the course's say it (./LevelThumb.tsx); a Build it level has none. */
export const KIND_WORDS: Record<OwnKind, WordKey | null> = {
  build: null,
  fix: 'thumb.fix',
  challenge: 'thumb.challenge',
  predict: 'thumb.predict',
  guide: 'own.kindGuide',
};
