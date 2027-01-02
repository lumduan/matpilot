'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { useOwnLevels } from '@/hooks/useOwnLevels';
import type { Level } from '@/lib/learn/level';
import { makerHref } from '@/lib/learn/own-level';
import { canRemix, remixOf } from '@/lib/learn/own-remix';
import { MAX_OWN_LEVELS } from '@/lib/learn/own-store';
import {
  nextInPlace,
  nextWithoutRobot,
  placeNumber,
  placeOf,
  projectHref,
  type LevelCard,
  type Place,
} from '@/lib/learn/cards';
import { LevelPlayer, type PlaceLink } from './LevelPlayer';
import { RacePlayer } from './RacePlayer';
import { ProjectVideoBox } from './VideoLink';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import { useLevelTexts, useProjectTexts } from '@/hooks/useLevelTexts';
import { shownProject, shownTitle } from '@/lib/learn/texts';

/**
 * A level of the course (ADR 0022) or of a project (ADR 0033): its unit or project, its number,
 * and the next level after a pass. A project's last level leads back to its page. The level comes
 * from the page that is built, so a page carries its own level and not all of them (../../lib/learn/cards.ts).
 */
export function LevelPage({ level }: { level: Level }) {
  const words = useWords();
  const levelTexts = useLevelTexts();
  const projectTexts = useProjectTexts();
  const place = placeOf(level)!;
  const linkTo = (next: LevelCard | null): PlaceLink | null =>
    next && {
      href: `/learn/${next.id}`,
      label: words('level.next', {
        n: placeNumber(next) ?? '',
        title: shownTitle(next, levelTexts),
      }),
    };
  const where = lineOf(place, words, projectTexts);
  const at = {
    line: where.line,
    number: placeNumber(level),
    picture: `/learn-thumbs/${level.id}.webp`,
    next: linkTo(nextInPlace(level)) ?? where.last,
    // A guide is for the real robot: a child who has none goes on without it (ADR 0031, D17).
    ...(level.kind === 'guide' && { skip: linkTo(nextWithoutRobot(level)) ?? where.last }),
    back: where.back,
  };
  // A race has a player of its own: no robot, no blocks (ADR 0040).
  if (level.kind === 'race') return <RacePlayer level={level} place={at} />;
  return (
    <LevelPlayer
      level={level}
      place={at}
      footer={
        place.kind === 'project' ? (
          // The project's video, for grown-ups (ADR 0034 D4); a trial has none.
          place.project.video && <ProjectVideoBox project={place.project} />
        ) : canRemix(level) ? (
          <MakeYourOwn level={level} />
        ) : null
      }
    />
  );
}

/**
 * The line above a level's title, where its top bar's link goes, and where a pass of its place's
 * last level leads: "Unit 4 · Lines" and the map, or "Project 1 · Staying in the lane" and the
 * project's page (D3).
 */
function lineOf(
  place: Place,
  words: ReturnType<typeof useWords>,
  projectTexts: ReturnType<typeof useProjectTexts>,
): { readonly line: string; readonly back: PlaceLink; readonly last: PlaceLink } {
  if (place.kind === 'unit') {
    const { unit } = place;
    return {
      line: `${words('level.unit', { n: unit.number })} · ${words(`unit.${unit.id}.title` as WordKey)}`,
      back: { href: '/learn', label: words('level.allLevels') },
      last: { href: '/learn', label: words('level.backToAll') },
    };
  }
  const { project } = place;
  const title = shownProject(project, projectTexts).title;
  return {
    line: `${words('level.project', { n: project.number })} · ${title}`,
    back: { href: projectHref(project), label: words('level.project', { n: project.number }) },
    last: { href: projectHref(project), label: words('level.backToProject') },
  };
}

/**
 * Make your own version (ADR 0023 D10): the level copied into a made level, opened in the
 * maker to change into a new challenge.
 */
function MakeYourOwn({ level }: { level: Level }) {
  const words = useWords();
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
            setProblem(words('learn2d.remixFull', { n: MAX_OWN_LEVELS }));
            return;
          }
          const copy = remixOf(level, store.newId(), new Date().toISOString());
          if (store.save(copy)) router.push(makerHref(copy.id));
          else setProblem(words('own.notKeptIt'));
        }}
        data-testid="learn-remix"
      >
        <Icon name="pencil" /> {words('level.remix')}
      </button>
      {problem && (
        <p className="notice notice-error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
