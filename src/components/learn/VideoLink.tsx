'use client';

import { Icon } from '@/components/Icon';
import { useProjectTexts } from '@/hooks/useLevelTexts';
import { useOffline } from '@/hooks/useOffline';
import { useWords } from '@/hooks/useLocale';
import { useVideoClock } from '@/hooks/useVideoClock';
import type { ProjectCard } from '@/lib/learn/cards';
import { shownProject } from '@/lib/learn/texts';
import { isVideoOut, videosOut } from '@/lib/video-programs/out';
import {
  VIDEO_LINK,
  projectVideo,
  videoHref,
  videoLinkState,
  type MatPilotVideo,
} from '@/lib/videos';

/**
 * A link to one of MatPilot's own videos (ADR 0034 D2 to D4): "Watch how the real thing works"
 * with a play icon, the video's title and "MatPilot's video on YouTube", and what following it
 * does. It opens YouTube in a new tab and tells YouTube nothing of this page; nothing of YouTube's
 * is shown here (D3). Greyed, never hidden, while the video is not out ("The video is
 * coming") or the browser is offline ("Needs the internet").
 */
export function VideoLink({
  video,
  title,
}: {
  video: MatPilotVideo | null;
  /** The video's name while it is not on the list yet: the project's (ADR 0033 D1). */
  title: string;
}) {
  const words = useWords();
  const { view } = useOffline();
  const state = videoLinkState(video, view?.online ?? true);
  const href = video && videoHref(video.id);
  const inside = (
    <>
      <span className="video-link-watch">
        <Icon name="play" /> {words('video.watch')}
        {state === 'ready' && (
          <>
            {' '}
            <Icon name="newTab" />
            <span className="visually-hidden"> ({words('video.newTab')})</span>
          </>
        )}
      </span>
      <span className="video-link-title">
        {video ? words(video.title) : title} · {words('video.onYouTube')}
      </span>
      {state !== 'ready' && (
        <span className="video-link-why">
          {words(state === 'coming' ? 'video.coming' : 'video.needsInternet')}
        </span>
      )}
    </>
  );
  return (
    <div className="video-link-box">
      {state === 'ready' && href ? (
        <a
          href={href}
          {...VIDEO_LINK}
          className="video-link"
          data-testid="video-link"
          data-state={state}
        >
          {inside}
        </a>
      ) : (
        <span
          className="video-link video-link-off"
          aria-disabled="true"
          data-testid="video-link"
          data-state={state}
        >
          {inside}
        </span>
      )}
      <p className="video-link-note">{words('video.leaves')}</p>
    </div>
  );
}

/**
 * A made guide's step that links to one of MatPilot's videos (ADR 0034 D5): "Video: …", opened as
 * D2 and D3 say, and greyed offline as D4 says, or while the video is not out yet (ADR 0051).
 */
export function GuideVideoLink({ video }: { video: MatPilotVideo }) {
  const words = useWords();
  const { view } = useOffline();
  const label = words('video.guidePage', { title: words(video.title) });
  const href = videoHref(video.id);
  const out = isVideoOut(video, useVideoClock());
  const state = videoLinkState(out ? video : null, view?.online ?? true);
  if (state !== 'ready' || !href) {
    return (
      <span
        className="learn-step-link video-link-off"
        aria-disabled="true"
        data-testid="video-link"
      >
        {label} · {words(state === 'coming' ? 'video.coming' : 'video.needsInternet')}
      </span>
    );
  }
  return (
    <a href={href} {...VIDEO_LINK} className="learn-step-link" data-testid="video-link">
      {label} <Icon name="newTab" />
      <span className="visually-hidden"> ({words('video.newTab')})</span>
    </a>
  );
}

/** A project's video, as its page and its levels show it. */
export function ProjectVideoLink({ project }: { project: ProjectCard }) {
  const projectTexts = useProjectTexts();
  const videos = videosOut(useVideoClock());
  return (
    <VideoLink
      video={projectVideo(project.id, videos)}
      title={shownProject(project, projectTexts).video ?? ''}
    />
  );
}

/**
 * The small box at the foot of a project level's words (ADR 0034 D4): headed "For parents and
 * teachers", as the link leaves MatPilot for a site made for older viewers.
 */
export function ProjectVideoBox({ project }: { project: ProjectCard }) {
  const words = useWords();
  return (
    <section
      className="learn-grown-ups"
      aria-labelledby="learn-grown-ups-title"
      data-testid="learn-grown-ups"
    >
      <h2 id="learn-grown-ups-title">{words('project.grownUps')}</h2>
      <ProjectVideoLink project={project} />
    </section>
  );
}
