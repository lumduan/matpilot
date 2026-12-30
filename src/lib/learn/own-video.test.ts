/**
 * A made guide's step may link to one of MatPilot's own videos (ADR 0034 D5). The list starts
 * empty (../videos.ts), so these tests put one video on it.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../videos', async (importActual) => {
  const actual = await importActual<typeof import('../videos')>();
  const sample = [
    {
      id: 'aB3_d-F7h9K',
      title: 'video.watch',
      project: 'lane-keeping',
      episode: 's1-e1',
      listed: '2026-12-16',
    },
  ] as const;
  return {
    ...actual,
    MATPILOT_VIDEOS: sample,
    videoHref: (id: string, videos = sample) => actual.videoHref(id, videos),
    videoAt: (href: string, videos = sample) => actual.videoAt(href, videos),
  };
});

import { EN } from '../i18n/en';
import { shownFrom } from '../video-programs/calendar';
import { videoHref } from '../videos';
import { LEVEL_FILE_VERSION, levelFileText, levelFileVersion, parseLevelFile } from './own-file';
import { GUIDE_PAGES, guidePage, guidePagesNow } from './own-guide';
import { newOwnLevel, type OwnLevel } from './own-level';

const NOW = '2026-12-16T10:00:00.000Z';
const WATCH = videoHref('aB3_d-F7h9K')!;

const guide = (link: string | null): OwnLevel => ({
  ...newOwnLevel('own-abcd1234', NOW, 'Lane keeping'),
  kind: 'guide',
  steps: [
    { text: 'Charge the hub.', link: '/docs/get-started' },
    { text: 'Watch how a car keeps its lane.', link },
  ],
});

describe('a made guide’s link to one of MatPilot’s videos (ADR 0034 D5)', () => {
  it('offers each video on the list, by its title', () => {
    expect(WATCH).toBe(`https://www.${'youtube'}.com/watch?v=aB3_d-F7h9K`);
    expect(GUIDE_PAGES).toContainEqual({ href: WATCH, label: `Video: ${EN['video.watch']}` });
    expect(guidePage(WATCH)?.href).toBe(WATCH);
    expect(guidePage(WATCH.replace('aB3_d-F7h9K', 'zzzzzzzzzzz'))).toBeNull();
  });

  it('offers an episode’s from its time on (ADR 0051), and keeps one a step has already', () => {
    const offered = (now: number, linked?: string) =>
      guidePagesNow(now, linked)
        .map((page) => page.href)
        .filter((href) => href === WATCH || href === '/videos');
    expect(offered(shownFrom('s1-e1') - 1)).toEqual([]);
    expect(offered(shownFrom('s1-e1') - 1, WATCH)).toEqual([WATCH]);
    expect(offered(shownFrom('s1-e1'))).toEqual(['/videos', WATCH]);
  });

  it('is version 7, so a page from before says the file is from a newer MatPilot', () => {
    expect(LEVEL_FILE_VERSION).toBeGreaterThanOrEqual(7);
    expect(levelFileVersion(guide(WATCH))).toBe(7);
    // A guide without one stays version 3 (D16), for the pages from before.
    expect(levelFileVersion(guide('/learn/lane-1'))).toBe(3);
    const opened = parseLevelFile(levelFileText(guide(WATCH), NOW));
    expect(opened.ok && opened.level.steps[1]).toEqual({
      text: 'Watch how a car keeps its lane.',
      link: WATCH,
    });
    const newer = JSON.parse(levelFileText(guide(WATCH), NOW)) as { version: number };
    newer.version = LEVEL_FILE_VERSION + 1;
    expect(parseLevelFile(JSON.stringify(newer)).ok).toBe(false);
  });

  it('refuses a file that links to any other video', () => {
    for (const other of [
      WATCH.replace('aB3_d-F7h9K', 'zzzzzzzzzzz'),
      `${WATCH}&si=share`,
      `https://${'youtu'}.be/aB3_d-F7h9K`,
    ]) {
      const data = JSON.parse(levelFileText(guide(WATCH), NOW)) as {
        level: { steps: { link: string }[] };
      };
      data.level.steps[1]!.link = other;
      const read = parseLevelFile(JSON.stringify(data));
      expect(read.ok ? 'opened' : read.message, other).toBe(
        'This level cannot be opened: Step 2 links to a page that is not one of MatPilot’s.',
      );
    }
  });
});
