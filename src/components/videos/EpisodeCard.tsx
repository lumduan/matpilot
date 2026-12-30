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
import { videosOut } from '@/lib/video-programs/out';
import { VIDEO_LINK, episodeVideo, videoHref, videoLinkState } from '@/lib/videos';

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
  now,
  opener,
}: {
  episode: Episode;
  out: boolean;
  /** `useVideoClock()`'s time: whether its video is linked. */
  now: number;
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
          <WatchVideo episode={episode} now={now} />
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

/**
 * The episode's video on YouTube (ADR 0034 D2 to D4): a new tab that is told nothing of this page;
 * greyed, never hidden, while the video is not out (ADR 0051) or the browser is offline.
 */
function WatchVideo({ episode, now }: { episode: Episode; now: number }) {
  const { words } = useLocale();
  const { view } = useOffline();
  const video = episodeVideo(episode, videosOut(now));
  const state = videoLinkState(video, view?.online ?? true);
  const href = video && videoHref(video.id);
  if (state === 'ready' && href) {
    return (
      <a
        href={href}
        {...VIDEO_LINK}
        className="button button-small"
        title={words('video.leaves')}
        data-testid={`watch-${episode.id}`}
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
      data-testid={`watch-${episode.id}`}
      data-state={state}
    >
      <Icon name="play" /> {words(state === 'coming' ? 'video.coming' : 'video.needsInternet')}
    </span>
  );
}
