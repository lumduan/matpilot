'use client';

import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { LanguageMenu } from '@/components/LanguageMenu';
import { StudioBrand } from '@/components/StudioNav';
import { useLocale } from '@/hooks/useLocale';
import { useOpenVideoProgram, useShowAllEpisodes } from '@/hooks/useVideoPrograms';
import { SERIES, isOut, listText, shownSeasons } from '@/lib/video-programs/list';
import { episodeVideo } from '@/lib/videos';
import { EpisodeCard } from './EpisodeCard';

/**
 * The Videos page (ADR 0044): the series' seasons and episodes, each with its programs, which open
 * in the Blocks page with one press. Only the episodes that are out; `/videos?show=all` shows the
 * others too, marked "not out yet", to look at before their day.
 */
export function VideosPage() {
  const { locale, words } = useLocale();
  const all = useShowAllEpisodes();
  const opener = useOpenVideoProgram();
  const seasons = shownSeasons(all);
  const watchable = seasons.some((season) => season.episodes.some((each) => episodeVideo(each)));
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
        </section>
        {seasons.length === 0 && (
          <section className="videos-none" data-testid="videos-none">
            <p>{words('videos.none')}</p>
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
                  out={isOut(episode)}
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
