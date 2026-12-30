'use client';

import Image from 'next/image';
import { useLocale } from '@/hooks/useLocale';
import { useMounted } from '@/hooks/useMounted';
import { dayWords } from '@/lib/video-programs/day';
import { episodeNumber, listText, seasonNumber, type NextEpisode } from '@/lib/video-programs/list';

/** Keeps a line's room while there is nothing to say on it. */
const ROOM = '\u00a0';

/**
 * When the next episode comes (ADR 0051 D4): its picture, a leaf of a calendar with the day in the
 * visitor's own time zone, and its name. An episode with no day, or whose day has passed, is
 * "coming soon".
 *
 * The site was built somewhere else and some time ago, so the built page keeps the card's room and
 * the card is seen once this device's clock has been read: no other day is shown first.
 */
export function NextVideo({ next, first }: { next: NextEpisode; first: boolean }) {
  const { locale, words } = useLocale();
  const mounted = useMounted();
  const { episode, moment } = next;
  const when = mounted && moment !== null ? dayWords(moment, locale) : null;
  return (
    <section
      className="videos-next"
      aria-labelledby="videos-next-title"
      data-testid="videos-next"
      data-episode={episode.id}
      data-waiting={!mounted || undefined}
    >
      <Image
        src={`/video-thumbs/${episode.id}.webp`}
        width={480}
        height={270}
        alt=""
        className="videos-picture"
      />
      <div className="videos-next-body">
        {moment !== null && (
          <time
            className="videos-next-leaf"
            dateTime={new Date(moment).toISOString()}
            data-testid="videos-next-day"
          >
            <span className="visually-hidden">{when?.day}</span>
            <span className="videos-next-month" aria-hidden="true">
              {when?.month ?? ROOM}
            </span>
            <b aria-hidden="true">{when?.date ?? ROOM}</b>
            <span aria-hidden="true">{when?.weekday ?? ROOM}</span>
          </time>
        )}
        <div className="videos-next-words">
          <h2 id="videos-next-title">{words(first ? 'videos.next.first' : 'videos.next')}</h2>
          <p className="videos-next-name">
            <span className="videos-number">{episodeNumber(episode)}</span>{' '}
            {listText(locale, episode.title)}
          </p>
          <p className="muted">
            {words('videos.season', { n: seasonNumber(episode) })}
            {' · '}
            {moment === null
              ? words('videos.next.soon')
              : when && words('videos.next.time', { time: when.time })}
          </p>
        </div>
      </div>
    </section>
  );
}
