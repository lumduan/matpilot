'use client';

import { Icon } from '@/components/Icon';
import { PageLink } from '@/components/PageLink';
import { useHoverSound } from '@/hooks/useHoverSound';
import { useWords } from '@/hooks/useLocale';
import { useToday } from '@/hooks/useToday';
import { levelProgress, type Progress } from '@/lib/learn/progress';
import { todayHref, todayId, todayLevel, todayText } from '@/lib/learn/today';
import { Stars } from './Stars';
import { TodayDays } from './TodayDays';
import { TodayPicture } from './TodayPicture';

/**
 * Today's level on the Learn map (ADR 0055): a new one every day, the same for every child, with
 * its own mat as its picture, and the days before beside it. Until the page knows the day, it keeps
 * its room, empty.
 */
export default function TodayCard({ progress }: { readonly progress: Progress }) {
  const words = useWords();
  const today = useToday();
  const onPointerEnter = useHoverSound();
  if (today === null) return <div className="today-row" aria-hidden="true" />;
  const day = todayLevel(today);
  const mine = levelProgress(progress, todayId(today));
  return (
    <div className="today-row" data-testid="today">
      <div onPointerEnter={onPointerEnter}>
        <PageLink
          href={todayHref(today, today)}
          className="learn-card today-card"
          data-testid="today-card"
        >
          <span className="today-card-picture">
            <TodayPicture level={day.level} />
          </span>
          <span className="today-card-words">
            <strong>{words('today.name')}</strong>{' '}
            <small>
              {todayText(day, words).title}
              {mine.passed && (
                <>
                  {' '}
                  <Stars count={mine.stars} label="best" />
                </>
              )}
            </small>
          </span>
          <span className="today-card-play" aria-hidden="true">
            <Icon name="play" />
          </span>
        </PageLink>
      </div>
      <TodayDays today={today} shown={null} progress={progress} />
    </div>
  );
}
