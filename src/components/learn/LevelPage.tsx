'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { useOwnLevels } from '@/hooks/useOwnLevels';
import { levelById, levelNumber, nextLevel, unitOf } from '@/lib/learn/course';
import type { Level } from '@/lib/learn/level';
import { makerHref } from '@/lib/learn/own-level';
import { canRemix, remixOf } from '@/lib/learn/own-remix';
import { MAX_OWN_LEVELS } from '@/lib/learn/own-store';
import { LevelPlayer } from './LevelPlayer';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';

/** A level of the course (ADR 0022): its unit, its number, and the next level after a pass. */
export function LevelPage({ id }: { id: string }) {
  const words = useWords();
  const level = levelById(id)!;
  const unit = unitOf(level);
  const next = nextLevel(level);
  return (
    <LevelPlayer
      level={level}
      place={{
        line: `${words('level.unit', { n: unit.number })} · ${words(`unit.${unit.id}.title` as WordKey)}`,
        number: levelNumber(level),
        next: next
          ? { href: `/learn/${next.id}`, label: `Next: ${levelNumber(next)} ${next.title}` }
          : { href: '/learn', label: 'Back to all levels' },
        back: { href: '/learn', label: words('level.allLevels') },
      }}
      footer={canRemix(level) ? <MakeYourOwn level={level} /> : null}
    />
  );
}

/**
 * Make your own version (ADR 0023 D10): the level copied into a made level, opened in the
 * maker to change into a new challenge.
 */
function MakeYourOwn({ level }: { level: Level }) {
  const router = useRouter();
  const store = useOwnLevels();
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="learn-remix">
      <button
        type="button"
        className="link-button"
        disabled={!store.loaded}
        onClick={() => {
          if (store.full) {
            setProblem(
              `This browser keeps up to ${MAX_OWN_LEVELS} made levels: delete one on the map first.`,
            );
            return;
          }
          const copy = remixOf(level, store.newId(), new Date().toISOString());
          if (store.save(copy)) router.push(makerHref(copy.id));
          else setProblem('This browser would not keep it. Allow site data, then try again.');
        }}
        data-testid="learn-remix"
      >
        <Icon name="pencil" /> Make your own version of this level
      </button>
      {problem && (
        <p className="notice notice-error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
