import Image from 'next/image';
import { useColourSensors } from '@/hooks/useColourSensors';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import type { LevelCard } from '@/lib/learn/cards';
import { oneSensorNeeds } from '@/lib/learn/real-robot';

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
 * kind of level, and how many versions its mat has; for a child whose robot has one colour sensor,
 * the levels that need two on a real mat (src/lib/learn/real-robot.ts).
 */
export function LevelThumb({ level }: { level: LevelCard }) {
  const words = useWords();
  const [sensors] = useColourSensors();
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
      {oneSensorNeeds(level, sensors) === 'both' && (
        <span className="learn-thumb-sensors" title={words('thumb.sensorsTitle')}>
          {words('thumb.sensors')}
        </span>
      )}
      {level.mats > 1 && (
        <span className="learn-thumb-mats" title={words('thumb.matsTitle')}>
          {words('thumb.mats', { n: level.mats })}
        </span>
      )}
    </>
  );
}
