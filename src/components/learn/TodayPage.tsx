'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { LanguageMenu } from '@/components/LanguageMenu';
import { PageLink } from '@/components/PageLink';
import { StudioBrand } from '@/components/StudioNav';
import { useLearnProgress } from '@/hooks/useLearn';
import { MoreLevelTexts, useLevelTexts } from '@/hooks/useLevelTexts';
import { useLocale } from '@/hooks/useLocale';
import { useToday } from '@/hooks/useToday';
import { findCard } from '@/lib/learn/cards';
import { levelProgress, withPass, type Progress } from '@/lib/learn/progress';
import { shownTitle } from '@/lib/learn/texts';
import {
  dayFrom,
  daysOffered,
  TAUGHT_BY,
  todayHref,
  todayId,
  todayLevel,
  todayText,
} from '@/lib/learn/today';
import { LevelPlayer } from './LevelPlayer';
import { dayName, TodayDays } from './TodayDays';

/**
 * Today's level (ADR 0055) on the course's level page: made here from the date, or from one of the
 * days before that the address names (`?day=2027-01-03`). A day that has not come yet is today.
 */
export function TodayPage() {
  const now = useToday();
  // The day it was when the page was opened: at midnight the level being played stays.
  const [opened, setOpened] = useState<string | null>(null);
  if (opened === null && now !== null) setOpened(now);
  const named = useSearchParams().get('day');
  if (opened === null || now === null) {
    return (
      <main className="learn-level" data-testid="today-waiting">
        <header className="studio-bar">
          <StudioBrand current="learn" />
          <LanguageMenu />
        </header>
      </main>
    );
  }
  const iso = named === null ? opened : dayFrom(named, now);
  // A new page for each day, so nothing of the last one stays.
  return <DaysLevel key={iso} iso={iso} today={now} opened={opened} />;
}

function DaysLevel({
  iso,
  today,
  opened,
}: {
  readonly iso: string;
  readonly today: string;
  /** The day this page's own address, without a day in it, still stands for. */
  readonly opened: string;
}) {
  const { locale, words } = useLocale();
  const levelTexts = useLevelTexts();
  const day = useMemo(() => todayLevel(iso), [iso]);
  const { level } = day;
  const texts = useMemo(() => ({ [level.id]: todayText(day, words) }), [day, level.id, words]);
  const kept = useLearnProgress().progress;
  // The level's player keeps the progress; this page hears of a pass, for the star on its day.
  const [passed, setPassed] = useState(false);
  const progress: Progress = passed ? withPass(kept, level.id, 1, level.best) : kept;
  const open = daysOffered(today)
    .filter((each) => each !== iso && !levelProgress(progress, todayId(each)).passed)
    .at(-1);
  const taught = findCard(TAUGHT_BY[day.idea]);
  return (
    <MoreLevelTexts value={texts}>
      <LevelPlayer
        level={level}
        place={{
          line: `${words('today.name')} · ${dayName(iso, locale)}`,
          number: null,
          next: open
            ? {
                href: todayHref(open, opened),
                label:
                  open === today
                    ? words('today.name')
                    : words('today.nextDay', { day: dayName(open, locale, 'weekday') }),
              }
            : { href: '/learn', label: words('level.backToAll') },
          back: { href: '/learn', label: words('level.allLevels') },
        }}
        onPassed={() => setPassed(true)}
        footer={
          <div className="today-foot">
            {taught && (
              <PageLink
                className="link-button"
                href={`/learn/${taught.id}`}
                data-testid="today-taught"
              >
                {words('today.taught', { n: taught.number, title: shownTitle(taught, levelTexts) })}
              </PageLink>
            )}
            <TodayDays today={today} opened={opened} shown={iso} progress={progress} />
          </div>
        }
      />
    </MoreLevelTexts>
  );
}
