import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EN } from './i18n/en';
import { PROJECTS } from './learn/projects';
import { EPISODES, SEASONS } from './video-programs/list';
import {
  CHANNEL_URL,
  LISTED_VIDEOS,
  MATPILOT_VIDEOS,
  VIDEO_ID,
  episodeVideo,
  projectVideo,
  videoAt,
  videoHref,
  videoLinkState,
  youTubeLinkProblems,
  type MatPilotVideo,
} from './videos';

const SRC = join(__dirname, '..');

/** A list with one video on it, for the tests: the real list starts empty. */
const SAMPLE: readonly MatPilotVideo[] = [
  { id: 'aB3_d-F7h9K', title: 'video.watch', project: 'lane-keeping', listed: '2026-12-16' },
];

/** YouTube's addresses, written in pieces so this file does not name them whole. */
const YOUTUBE = ['youtube.com', 'youtu.be', 'youtube-nocookie.com', 'ytimg.com'].map((host) =>
  host.split('.').join('\\.'),
);
const ANY_YOUTUBE = new RegExp(YOUTUBE.join('|'), 'i');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

describe('MatPilot’s own videos (ADR 0034)', () => {
  it('lists each video once, by an id YouTube gives, for a project or an episode, with its title’s words', () => {
    const ids = LISTED_VIDEOS.map((video) => video.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const video of LISTED_VIDEOS) {
      expect(video.id).toMatch(VIDEO_ID);
      expect(Object.keys(EN)).toContain(video.title);
      // For a project, or for an episode of the series that no project has (ADR 0044 D5).
      expect([video.project, video.episode, video.trailer].filter(Boolean), video.id).toHaveLength(
        1,
      );
      if (video.trailer) {
        expect(SEASONS.find((season) => season.number === video.trailer)?.trailer).toBe(true);
      } else if (video.project)
        expect(PROJECTS.map((project) => project.id)).toContain(video.project);
      else {
        const episode = EPISODES.find((each) => each.id === video.episode);
        expect(episode, video.id).toBeDefined();
        expect(episode!.project, video.id).toBeUndefined();
      }
      expect(video.listed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(CHANNEL_URL).toBe(['https://www', 'youtube', 'com/@matpilot-edu'].join('.'));
  });

  it('makes a watch address only from an id on the list, with nothing added (D1, D2)', () => {
    expect(videoHref('aB3_d-F7h9K', SAMPLE)).toBe(
      `https://www.${'youtube'}.com/watch?v=aB3_d-F7h9K`,
    );
    expect(videoHref('aB3_d-F7h9X', SAMPLE)).toBeNull();
    expect(videoHref('aB3_d-F7h9K&si=x', SAMPLE)).toBeNull();
    expect(videoHref('aB3_d-F7h9K', [])).toBeNull();
    expect(videoAt(videoHref('aB3_d-F7h9K', SAMPLE)!, SAMPLE)).toBe(SAMPLE[0]);
    expect(videoAt(`${videoHref('aB3_d-F7h9K', SAMPLE)!}&t=5`, SAMPLE)).toBeNull();
    expect(projectVideo('lane-keeping', SAMPLE)).toBe(SAMPLE[0]);
    expect(projectVideo('lane-keeping', [])).toBeNull();
    // An episode's video: its project's, or its own (ADR 0044 D5).
    const own: MatPilotVideo = {
      id: 'zZ3_d-F7h9K',
      title: 'video.watch',
      episode: 's4-e1',
      listed: '',
    };
    expect(episodeVideo({ id: 's1-e1', project: 'lane-keeping' }, [own, ...SAMPLE])).toBe(
      SAMPLE[0],
    );
    expect(episodeVideo({ id: 's4-e1' }, [...SAMPLE, own])).toBe(own);
    expect(episodeVideo({ id: 's4-e2' }, [...SAMPLE, own])).toBeNull();
  });

  it('greys the link while the video is coming, or the browser is offline (D4)', () => {
    expect(videoLinkState(null, true)).toBe('coming');
    expect(videoLinkState(null, false)).toBe('coming');
    expect(videoLinkState(SAMPLE[0]!, false)).toBe('offline');
    expect(videoLinkState(SAMPLE[0]!, true)).toBe('ready');
    // A build that was told of no public video says each is coming (ADR 0033 D9, ADR 0051).
    for (const project of PROJECTS) {
      expect(videoLinkState(projectVideo(project.id), true), project.id).toBe(
        MATPILOT_VIDEOS.some((video) => video.project === project.id) ? 'ready' : 'coming',
      );
    }
  });

  it('is the only place in src/ that writes a YouTube address (D1)', () => {
    const own = [join(SRC, 'lib', 'videos.ts'), join(SRC, 'lib', 'videos.test.ts')];
    const writing = files(SRC)
      .filter((file) => !own.includes(file))
      .filter((file) => ANY_YOUTUBE.test(readFileSync(file, 'utf8')))
      .map((file) => relative(SRC, file));
    expect(writing).toEqual([]);
  });

  it('holds a page’s links to YouTube to the list, a new tab and noreferrer (check 9, D3)', () => {
    const watch = videoHref('aB3_d-F7h9K', SAMPLE)!;
    const good = (href: string) =>
      `<p><a href="${href}" target="_blank" rel="noopener noreferrer">x</a></p>`;
    expect(youTubeLinkProblems(good(watch), SAMPLE)).toEqual([]);
    expect(youTubeLinkProblems(good(CHANNEL_URL), SAMPLE)).toEqual([]);
    // Not a link to YouTube: not this check's.
    expect(
      youTubeLinkProblems('<a href="/learn">x</a><a href="https://pybricks.com">y</a>'),
    ).toEqual([]);
    expect(youTubeLinkProblems(good(watch), [])).toHaveLength(1);
    expect(youTubeLinkProblems(good(`${watch}&si=abc`), SAMPLE)).toHaveLength(1);
    expect(youTubeLinkProblems(good(watch.replace('www.', 'm.')), SAMPLE)).toHaveLength(1);
    expect(youTubeLinkProblems(good(`https://${'youtu'}.be/aB3_d-F7h9K`), SAMPLE)).toHaveLength(1);
    expect(
      youTubeLinkProblems(`<a href="${watch}" rel="noopener noreferrer">x</a>`, SAMPLE),
    ).toEqual([`links to ${watch} in the same tab`]);
    expect(
      youTubeLinkProblems(`<a href="${watch}" target="_blank" rel="noopener">x</a>`, SAMPLE),
    ).toEqual([`links to ${watch} without rel="noopener noreferrer"`]);
  });
});
