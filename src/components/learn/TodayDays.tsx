'use client';

import { Icon } from '@/components/Icon';
import { PageLink } from '@/components/PageLink';
import { useLocale } from '@/hooks/useLocale';
import type { Locale } from '@/lib/i18n/locales';
import { levelProgress, type Progress } from '@/lib/learn/progress';
import { daysOffered, todayHref, todayId, todayLevel, todayText } from '@/lib/learn/today';
import { TodayPicture } from './TodayPicture';

/** A date in the language shown: "Thursday 31 December", or only its weekday. */
export function dayName(
  iso: string,
  locale: Locale,
  how: 'whole' | 'weekday' | 'short' = 'whole',
): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    timeZone: 'UTC',
    weekday: how === 'short' ? 'short' : 'long',
    ...(how === 'whole' ? { day: 'numeric', month: 'long' } : {}),
  }).format(new Date(`${iso}T00:00:00Z`));
}

/**
 * The levels of the last days (ADR 0055), each its own mat's picture: a level that was missed can
 * still be played. A star is on what was passed; nothing counts the days, and nothing is lost by
 * a day away.
 */
export function TodayDays({
  today,
  opened = today,
  shown,
  progress,
}: {
  readonly today: string;
  /** The day `/learn/today` stands for on this page: a page left open over midnight keeps its own. */
  readonly opened?: string;
  /** The day that is open, or `null` on the map. */
  readonly shown: string | null;
  readonly progress: Progress;
}) {
  const { locale, words } = useLocale();
  // On the map today's own level is the card above them.
  const days = daysOffered(today).filter((iso) => shown !== null || iso !== today);
  if (days.length === 0 || (days.length === 1 && days[0] === shown)) return null;
  return (
    <nav className="today-days" aria-label={words('today.days')} data-testid="today-days">
      <ul>
        {days.map((iso) => {
          const day = todayLevel(iso);
          const passed = levelProgress(progress, todayId(iso)).passed;
          return (
            <li key={iso}>
              <PageLink
                href={todayHref(iso, opened)}
                className="today-day"
                aria-current={iso === shown ? 'page' : undefined}
                aria-label={`${dayName(iso, locale)}: ${todayText(day, words).title}${
                  passed ? ` (${words('today.passed')})` : ''
                }`}
                title={todayText(day, words).title}
                data-testid={`today-day-${iso}`}
              >
                <span className="today-day-picture">
                  <TodayPicture level={day.level} />
                  {passed && (
                    <span className="today-day-star">
                      <Icon name="star" />
                    </span>
                  )}
                </span>
                <span aria-hidden="true">
                  {iso === today ? words('today.short') : dayName(iso, locale, 'short')}
                </span>
              </PageLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
