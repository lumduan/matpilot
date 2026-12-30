'use client';

import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { LanguageMenu } from '@/components/LanguageMenu';
import { StudioBrand } from '@/components/StudioNav';
import { useLocale } from '@/hooks/useLocale';
import { useMounted } from '@/hooks/useMounted';
import { useVideoClock } from '@/hooks/useVideoClock';
import { useDayAsked, useOpenVideoProgram, useShowAllEpisodes } from '@/hooks/useVideoPrograms';
import { SHOW_NEXT_DAY } from '@/lib/video-programs/calendar';
import { dayWords } from '@/lib/video-programs/day';
import {
  SERIES,
  isDue,
  isOut,
  listText,
  nextEpisode,
  shownSeasons,
  type Episode,
} from '@/lib/video-programs/list';
import { EPISODES_LISTED, videosOut } from '@/lib/video-programs/out';
import { episodeVideo } from '@/lib/videos';
import { EpisodeCard } from './EpisodeCard';
import { NextVideo } from './NextVideo';

/**
 * The Videos page (ADR 0044): the series' seasons and episodes, each with its programs, which open
 * in the Blocks page with one press. Only the episodes that are out, by this device's clock (ADR
 * 0051), and, once `SHOW_NEXT_DAY` is on, when the next one comes.
 *
 * To look at beforehand: `/videos?show=all` shows the other episodes too, marked "not out yet", and
 * `/videos?day=2027-01-17` is the page as it will be that day, with the next one's day.
 */
export function VideosPage() {
  const { locale, words } = useLocale();
  const all = useShowAllEpisodes();
  const day = useDayAsked();
  const now = useVideoClock(day);
  const mounted = useMounted();
  const opener = useOpenVideoProgram();
  const out = (episode: Episode) => (day === null ? isOut(episode, now) : isDue(episode, now));
  const seasons = shownSeasons(all, out);
  const next = SHOW_NEXT_DAY || day !== null ? nextEpisode(now, out) : null;
  const linked = videosOut(now);
  const watchable = seasons.some(({ episodes }) =>
    episodes.some((episode) => episodeVideo(episode, linked)),
  );
  return (
    <main className="learn-map videos-page" data-testid="videos-page">
      <header className="studio-bar">
        <StudioBrand current="videos" heading={false} />
        <LanguageMenu />
      </header>
      <div className="learn-map-body">
        <section className="learn-intro" aria-labelledby="videos-title">
          <h1 id="videos-title">{SERIES[locale]}</h1>
          <p>{words('videos.intro')}</p>
          {/* What ADR 0034 D4 says beside a link to a video, said once here for all of them. */}
          {watchable && (
            <p className="muted videos-note" data-testid="videos-leaves">
              <Icon name="play" /> {words('videos.watch')}: {words('video.leaves')}
            </p>
          )}
          {all && (
            <p className="notice" data-testid="videos-all">
              {words('videos.all')}
            </p>
          )}
          {day !== null && (
            <p className="notice" data-testid="videos-as-on">
              {words('videos.asOn', { day: dayWords(day, locale).day })}
            </p>
          )}
        </section>
        {next && <NextVideo next={next} first={!shownSeasons(false, out).length} />}
        {seasons.length === 0 && (
          // An episode may have come out since the site was built: not said before the clock is read.
          <section
            className="videos-none"
            data-testid="videos-none"
            data-waiting={(EPISODES_LISTED && !mounted) || undefined}
          >
            {!next && <p>{words('videos.none')}</p>}
            <Link href="/learn/projects" className="button button-primary">
              {words('videos.toProjects')}
            </Link>
          </section>
        )}
        {seasons.map((season) => (
          <section
            key={season.number}
            className="videos-season"
            aria-labelledby={`season-${season.number}`}
          >
            <h2 id={`season-${season.number}`}>
              <span className="videos-season-number">
                {words('videos.season', { n: season.number })}
              </span>{' '}
              {listText(locale, season.title)}
            </h2>
            <ul className="videos-episodes">
              {season.episodes.map((episode) => (
                <EpisodeCard
                  key={episode.id}
                  episode={episode}
                  out={out(episode)}
                  now={now}
                  opener={opener}
                />
              ))}
            </ul>
          </section>
        ))}
        <p className="muted">{words('footer.trademarks')}</p>
      </div>
    </main>
  );
}
