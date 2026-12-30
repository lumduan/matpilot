import { describe, expect, it } from 'vitest';
import type { MatPilotVideo } from '../videos';
import {
  EPISODE_DAYS,
  GRACE_MINUTES,
  episodeMoment,
  lastChange,
  nextChange,
  shownFrom,
} from './calendar';
import { EPISODES } from './list';
import { anyEpisodeOut, isVideoOut, videosOut } from './out';

const DAYS = Object.values(EPISODE_DAYS).flat();
const FROM = Object.entries(EPISODE_DAYS)
  .flatMap(([season, days]) => days.map((_, index) => shownFrom(`s${season}-e${index + 1}`)))
  .filter(Number.isFinite);

describe('the videos’ calendar (ADR 0051)', () => {
  it('has a day, or “no day yet”, for every episode on the list, and real days only', () => {
    for (const { id } of EPISODES) {
      const [season, episode] = id.slice(1).split('-e').map(Number);
      expect(EPISODE_DAYS[season!]?.[episode! - 1], id).not.toBeUndefined();
    }
    for (const [season, days] of Object.entries(EPISODE_DAYS)) {
      for (const [index, day] of days.entries()) {
        const id = `s${season}-e${index + 1}`;
        const moment = episodeMoment(id);
        if (day === null) expect(moment, id).toBeNull();
        // Not a 30th of February, which a browser may take for the 2nd of March.
        else expect(new Date(moment!).toISOString().slice(0, day.length), id).toBe(day);
      }
    }
  });

  it('is in the series’ order, no two at the same time', () => {
    expect(FROM.length).toBe(DAYS.filter((day) => day !== null).length);
    expect(FROM).toEqual([...new Set(FROM)].sort((a, b) => a - b));
  });

  it('comes out at 21:00 in Thailand unless a day says another hour', () => {
    const first = DAYS.find((day) => day !== null && !day.includes('T'))!;
    const thai = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Bangkok',
      dateStyle: 'short',
      timeStyle: 'short',
    });
    const [year, month, day] = first.split('-');
    const id = EPISODES.find((each) => episodeMoment(each.id)! >= Date.parse(first))!.id;
    expect(thai.format(episodeMoment(id)!)).toBe(`${day}/${month}/${year}, 21:00`);
  });

  it('knows the changes before and after a time', () => {
    const [first, second] = FROM as [number, number];
    const last = FROM.at(-1)!;
    expect(lastChange(first - 1)).toBe(0);
    expect(nextChange(first - 1)).toBe(first);
    expect(lastChange(first)).toBe(first);
    expect(lastChange(second - 1)).toBe(first);
    expect(nextChange(first)).toBe(second);
    expect(lastChange(last + 1)).toBe(last);
    expect(nextChange(last)).toBeNull();
  });
});

describe('what is out (ADR 0044 D3, ADR 0051 D1)', () => {
  const video = (part: Partial<MatPilotVideo>): MatPilotVideo => ({
    id: 'aB3_d-F7h9K',
    title: 'video.watch',
    listed: '',
    ...part,
  });
  const first = video({ episode: 's1-e1', project: 'lane-keeping' });
  const second = video({ episode: 's1-e2', project: 'adaptive-cruise' });
  const moment = episodeMoment('s1-e1')!;

  it('is a video on the list from some minutes after its time on', () => {
    expect(isVideoOut(first, moment - 1)).toBe(false);
    expect(isVideoOut(first, moment)).toBe(false);
    expect(isVideoOut(first, moment + GRACE_MINUTES * 60_000 - 1)).toBe(false);
    expect(isVideoOut(first, moment + GRACE_MINUTES * 60_000)).toBe(true);
    expect(videosOut(shownFrom('s1-e1'), [second, first])).toEqual([first]);
    expect(videosOut(shownFrom('s1-e2'), [second, first])).toEqual([second, first]);
  });

  it('is never one with no day, and at once one that is no episode', () => {
    expect(isVideoOut(video({ episode: 's99-e1' }), Number.MAX_SAFE_INTEGER)).toBe(false);
    const other = video({ project: 'two-plans' });
    expect(isVideoOut(other, 0)).toBe(true);
    // The Videos page is about the episodes.
    expect(anyEpisodeOut(0, [other])).toBe(false);
    expect(anyEpisodeOut(shownFrom('s1-e1'), [other, first])).toBe(true);
    expect(anyEpisodeOut(shownFrom('s1-e1') - 1, [first])).toBe(false);
    expect(anyEpisodeOut(Number.MAX_SAFE_INTEGER, [])).toBe(false);
  });

  it('is the same for the last change as for the time itself', () => {
    for (const now of FROM.slice(0, 8).flatMap((at) => [at - 1, at, at + 3600_000])) {
      expect(videosOut(lastChange(now), [first, second])).toEqual(videosOut(now, [first, second]));
    }
  });
});
