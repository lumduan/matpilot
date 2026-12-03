import Image from 'next/image';
import { levelIdea } from '@/lib/learn/idea';
import { levelTrials, type Level } from '@/lib/learn/level';

/** The pictures' size: scripts/docs-pictures/docs_pictures.py takes them (learn_thumbs). */
const WIDTH = 400;
const HEIGHT = 250;

/** The kinds of level a child should know before opening one. */
const KINDS: Partial<Record<Level['kind'], string>> = {
  guide: 'real robot',
  fix: 'fix the bug',
  predict: 'predict',
  challenge: 'challenge',
};

/**
 * A level's picture for the map (ADR 0022): the level as it opens in 3D, the claw robot on the
 * level's own mat, from public/learn-thumbs/ (taken by scripts/docs-pictures/docs_pictures.py).
 * On it, the idea the level teaches, the kind of level, and how many versions its mat has.
 */
export function LevelThumb({ level }: { level: Level }) {
  const kind = KINDS[level.kind];
  const mats = levelTrials(level).length;
  return (
    <>
      <Image
        className="learn-thumb-picture"
        src={`/learn-thumbs/${level.id}.webp`}
        width={WIDTH}
        height={HEIGHT}
        alt=""
      />
      {kind && <span className="learn-thumb-kind">{kind}</span>}
      {level.kind !== 'guide' && <span className="learn-thumb-idea">{levelIdea(level)}</span>}
      {mats > 1 && (
        <span className="learn-thumb-mats" title="The mat changes from run to run">
          {mats} mats
        </span>
      )}
    </>
  );
}
