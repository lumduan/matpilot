import Image from 'next/image';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import type { LevelCard } from '@/lib/learn/cards';

/** The pictures' size: scripts/docs-pictures/docs_pictures.py takes them (learn_thumbs). */
const WIDTH = 400;
const HEIGHT = 250;

/** The kinds of level a child should know before opening one. */
const KINDS: Partial<Record<LevelCard['kind'], WordKey>> = {
  guide: 'thumb.guide',
  fix: 'thumb.fix',
  predict: 'thumb.predict',
  challenge: 'thumb.challenge',
  judge: 'judge.thumb',
  race: 'thumb.race',
};

/**
 * A level's picture for the map (ADR 0022): the level as it opens in 3D, the claw robot on the
 * level's own mat, from public/learn-thumbs/ (taken by scripts/docs-pictures/docs_pictures.py).
 * A race (ADR 0040) shows its own place at work instead. On it, the idea the level teaches, the
 * kind of level, and how many versions its mat has.
 */
export function LevelThumb({ level }: { level: LevelCard }) {
  const words = useWords();
  const kind = KINDS[level.kind];
  return (
    <>
      <Image
        className="learn-thumb-picture"
        src={`/learn-thumbs/${level.id}.webp`}
        width={WIDTH}
        height={HEIGHT}
        alt=""
      />
      {kind && <span className="learn-thumb-kind">{words(kind)}</span>}
      {level.kind !== 'guide' && (
        <span className="learn-thumb-idea">{words(`idea:${level.idea}` as WordKey)}</span>
      )}
      {level.mats > 1 && (
        <span className="learn-thumb-mats" title={words('thumb.matsTitle')}>
          {words('thumb.mats', { n: level.mats })}
        </span>
      )}
    </>
  );
}
