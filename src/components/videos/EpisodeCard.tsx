'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { useLocale } from '@/hooks/useLocale';
import { useOffline } from '@/hooks/useOffline';
import type { useOpenVideoProgram } from '@/hooks/useVideoPrograms';
import type { WordKey } from '@/lib/i18n/words';
import {
  episodeNumber,
  listText,
  programId,
  type BenchPart,
  type Episode,
} from '@/lib/video-programs/list';
import {
  VIDEO_LINK,
  episodeVideo,
  seasonTrailer,
  videoHref,
  videoLinkState,
  type MatPilotVideo,
} from '@/lib/videos';

const PART_WORDS: Readonly<Record<BenchPart, WordKey>> = {
  motor: 'blocks.ports.device.motor',
  color: 'blocks.ports.device.color',
  distance: 'blocks.ports.device.distance',
  touch: 'blocks.ports.device.force',
  'left-wheel': 'videos.leftWheel',
  'right-wheel': 'videos.rightWheel',
};

/** An episode (ADR 0044 D2): picture, title, its one idea, Watch, and its programs to open. */
export function EpisodeCard({
  episode,
  out,
  opener,
}: {
  episode: Episode;
  out: boolean;
  opener: ReturnType<typeof useOpenVideoProgram>;
}) {
  const { locale, words } = useLocale();
  const ports = Object.entries(episode.ports ?? {}) as [string, BenchPart][];
  const { open, opening, problem } = opener;
  return (
    <li className="videos-episode" id={episode.id} data-testid={`episode-${episode.id}`}>
      <Image
        src={`/video-thumbs/${episode.id}.webp`}
        width={480}
        height={270}
        alt=""
        loading="lazy"
        className="videos-picture"
      />
      <div className="videos-episode-body">
        <h3>
          <span className="videos-number">{episodeNumber(episode)}</span>{' '}
          {listText(locale, episode.title)}
          {!out && <span className="videos-not-out">{words('videos.notOut')}</span>}
        </h3>
        <p className="videos-idea">{listText(locale, episode.idea)}</p>
        <div className="videos-links">
          <WatchVideo id={episode.id} video={episodeVideo(episode)} />
          {episode.project && (
            <Link
              href={`/learn/projects/${episode.project}`}
              className="button button-small"
              data-testid={`project-${episode.id}`}
            >
              {words('videos.project')}
            </Link>
          )}
        </div>
        {episode.programs.length > 0 && (
          <>
            <ol className="videos-programs" aria-label={words('videos.programs')}>
              {episode.programs.map((title, index) => {
                const id = programId(episode, index);
                const name = listText(locale, title);
                return (
                  <li key={id}>
                    <span className="videos-program-name">{name}</span>
                    <button
                      type="button"
                      className="button button-small button-primary"
                      onClick={() => open(id)}
                      disabled={opening !== null}
                      aria-label={words('videos.openOne', { name })}
                      data-testid={`open-${id}`}
                    >
                      {opening === id ? words('videos.opening') : words('videos.open')}
                    </button>
                    {problem?.id === id && (
                      <p className="notice notice-error" role="alert">
                        {words(problem.why === 'fetch' ? 'videos.didNotCome' : 'learn2d.handOver')}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
            <div className="videos-build">
              <p id={`build-${episode.id}`}>{words('videos.build')}</p>
              <ul className="videos-ports" aria-labelledby={`build-${episode.id}`}>
                {ports.map(([port, part]) => (
                  <li key={port}>
                    <b>{port}</b> {words(PART_WORDS[part])}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </li>
  );
}

/** A season's trailer, before its episodes: a picture, what the season asks, and Watch. */
export function TrailerCard({ season }: { season: number }) {
  const { words } = useLocale();
  const video = seasonTrailer(season);
  return (
    <li className="videos-episode videos-trailer" data-testid={`trailer-${season}`}>
      <Image
        src={`/video-thumbs/s${season}-trailer.webp`}
        width={480}
        height={270}
        alt=""
        className="videos-picture"
      />
      <div className="videos-episode-body">
        <h3>
          <span className="videos-number">
            <Icon name="play" />
          </span>{' '}
          {words(`video.title.trailer-${season}` as WordKey)}
          {!video && <span className="videos-not-out">{words('videos.notOut')}</span>}
        </h3>
        <p className="videos-idea">{words(`video.idea.trailer-${season}` as WordKey)}</p>
        <div className="videos-links">
          <WatchVideo id={`trailer-${season}`} video={video} />
        </div>
      </div>
    </li>
  );
}

/**
 * A video on YouTube (ADR 0034 D2 to D4): a new tab that is told nothing of this page;
 * greyed, never hidden, while the video is not on the list or the browser is offline.
 */
function WatchVideo({ id, video }: { id: string; video: MatPilotVideo | null }) {
  const { words } = useLocale();
  const { view } = useOffline();
  const state = videoLinkState(video, view?.online ?? true);
  const href = video && videoHref(video.id);
  if (state === 'ready' && href) {
    return (
      <a
        href={href}
        {...VIDEO_LINK}
        className="button button-small"
        title={words('video.leaves')}
        data-testid={`watch-${id}`}
        data-state={state}
      >
        <Icon name="play" /> {words('videos.watch')} <Icon name="newTab" />
        <span className="visually-hidden"> ({words('video.newTab')})</span>
      </a>
    );
  }
  return (
    <span
      className="videos-watch-off"
      aria-disabled="true"
      data-testid={`watch-${id}`}
      data-state={state}
    >
      <Icon name="play" /> {words(state === 'coming' ? 'video.coming' : 'video.needsInternet')}
    </span>
  );
}
