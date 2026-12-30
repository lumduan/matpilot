/**
 * The videos' programs (ADR 0044). Each file is, byte for byte, what the Blocks page's own Save
 * would write now: read by the site's reader, its Python made again from its blocks. So when a
 * change to the generator changes a program's Python, this fails; look at the change, then write
 * the files again with `vitest run -u src/lib/video-programs`.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { generateSaved } from '../blocks/headless';
import {
  cleanProgramName,
  parseProgramFile,
  serializeProgramFile,
  type ProgramFile,
} from '../blocks/program-file';
import type { GeneratedProgram } from '../blocks/generator';
import { ENGLISH_BLOCKS, applyBlockLanguage, registerBlocks } from '../blocks/register';
import { PROJECTS } from '../learn/projects';
import { shownFrom } from './calendar';
import { videoProgramUrl } from './hand-over';
import {
  EPISODES,
  SEASONS,
  SERIES,
  episodeNumber,
  isDue,
  listText,
  nextEpisode,
  programId,
  seasonNumber,
  shownSeasons,
  type BenchPart,
  type Episode,
} from './list';
import TH from './th.json';

const PUBLIC = join(process.cwd(), 'public');
const fileOf = (id: string) => join(PUBLIC, videoProgramUrl(id));

/** Every program with its episode, title and place. */
const PROGRAMS = EPISODES.flatMap((episode) =>
  episode.programs.map((title, index) => ({ episode, title, id: programId(episode, index) })),
);

function opened(id: string): { file: ProgramFile; made: GeneratedProgram } {
  const file = parseProgramFile(readFileSync(fileOf(id), 'utf8'), id);
  if (!file.ok) throw new Error(`${id}: ${file.message}`);
  return { file, made: generateSaved(file.tabs, file.robot) };
}

beforeAll(() => {
  registerBlocks();
  applyBlockLanguage(ENGLISH_BLOCKS);
});
// The compiler loads its wasm from disk when there is no fetch.
beforeEach(() => vi.stubGlobal('fetch', undefined));
afterEach(() => vi.unstubAllGlobals());

describe('the list of the videos’ programs (ADR 0044)', () => {
  it('has seasons and episodes in order, each episode with something to try', () => {
    expect(SEASONS.map((season) => season.number)).toEqual(SEASONS.map((_, index) => index + 1));
    for (const season of SEASONS) {
      expect(season.episodes.map((episode) => episode.id)).toEqual(
        season.episodes.map((_, index) => `s${season.number}-e${index + 1}`),
      );
    }
    expect(EPISODES.map(episodeNumber).slice(0, 7)).toEqual([1, 2, 3, 4, 5, 6, 1]);
    for (const episode of EPISODES) {
      expect(episode.project ?? episode.programs[0], episode.id).toBeTruthy();
      // One sentence, short enough to read at a look.
      expect(episode.idea, episode.id).toMatch(/^[^.?!]+[.?]$/);
      expect(episode.idea.length, episode.id).toBeLessThan(110);
    }
    const projects = PROJECTS.map((project) => project.id);
    const named = EPISODES.flatMap((episode) => episode.project ?? []);
    expect(named.filter((id) => !projects.includes(id))).toEqual([]);
    expect(new Set(named).size).toBe(named.length);
  });

  it('has a file for every program and a program for every file, and a picture per episode', () => {
    expect(readdirSync(join(PUBLIC, 'video-programs')).sort()).toEqual(
      PROGRAMS.map((program) => `${program.id}.json`).sort(),
    );
    expect(readdirSync(join(PUBLIC, 'video-thumbs')).sort()).toEqual(
      EPISODES.map((episode) => `${episode.id}.webp`).sort(),
    );
    const titles = PROGRAMS.map((program) => program.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('is complete in Thai, and the Thai has nothing left over', () => {
    const english = [
      ...SEASONS.map((season) => season.title),
      ...EPISODES.flatMap((episode) => [episode.title, episode.idea, ...episode.programs]),
    ];
    expect(Object.keys(TH).sort()).toEqual([...new Set(english)].sort());
    for (const [text, thai] of Object.entries(TH)) expect(thai, text).toMatch(/[ก-๙]/);
    expect(listText('th', 'At the same time')).toBe('ทำพร้อมกัน');
    expect(listText('en', 'At the same time')).toBe('At the same time');
    expect(SERIES.th).not.toBe(SERIES.en);
  });
});

describe('what the page shows', () => {
  const upTo = (last: string) => {
    const at = EPISODES.findIndex((episode) => episode.id === last);
    return (episode: Episode) => EPISODES.indexOf(episode) <= at;
  };

  it('is the episodes that are out, season by season, or every one', () => {
    expect(shownSeasons(true, () => false)).toEqual(SEASONS);
    expect(shownSeasons(false, () => false)).toEqual([]);
    const two = (episode: Episode) => ['s1-e1', 's4-e2'].includes(episode.id);
    expect(
      shownSeasons(false, two).map((season) => [
        season.number,
        season.episodes.map((episode) => episode.id),
      ]),
    ).toEqual([
      [1, ['s1-e1']],
      [4, ['s4-e2']],
    ]);
  });

  it('names the next episode and its day (ADR 0051 D4)', () => {
    const [first, second] = EPISODES;
    const early = shownFrom(first!.id) - 1;
    const next = nextEpisode(early, () => false)!;
    expect(next.episode).toBe(first);
    expect(next.moment).toBeGreaterThan(early - 24 * 3600_000);
    // Out: then the one after it. In the week off between two seasons, the new season's first.
    expect(nextEpisode(shownFrom(first!.id), upTo(first!.id))!.episode).toBe(second);
    const last = SEASONS[0]!.episodes.at(-1)!.id;
    const pause = nextEpisode(shownFrom(last), upTo(last))!;
    expect(pause.episode.id).toBe('s2-e1');
    expect(seasonNumber(pause.episode)).toBe(2);
    // Its day has come and its video is not on the list: it is late, and no day is said.
    expect(nextEpisode(shownFrom(first!.id), () => false)).toEqual({
      episode: first,
      moment: null,
    });
    // After the last one there is none.
    expect(nextEpisode(Infinity, (episode) => isDue(episode, Infinity))).toBeNull();
  });
});

describe('the videos’ programs', () => {
  it.each(PROGRAMS)('$id “$title” is as the Blocks page saves it now', async ({ id, title }) => {
    const { file, made } = opened(id);
    expect(file.name).toBe(title);
    expect(cleanProgramName(title)).toBe(title);
    expect(file.savedBy).toBe('');
    expect(made.problems).toEqual([]);
    expect(made.loose).toEqual([]);
    const python = made.files.map(({ name, code }) => ({ name, code }));
    await expect(serializeProgramFile({ ...file, python })).toMatchFileSnapshot(fileOf(id));
  });

  it.each(PROGRAMS)('$id compiles with the real compiler', async ({ id }) => {
    for (const { name, code } of opened(id).made.files) {
      const outcome = await compilePython(code, { sourceName: name });
      expect(outcome.ok, outcome.ok ? '' : outcome.error.message).toBe(true);
    }
  });

  it('say what their bench has on each port', () => {
    const PART: Readonly<Record<string, BenchPart>> = {
      Motor: 'motor',
      ColorSensor: 'color',
      UltrasonicSensor: 'distance',
      ForceSensor: 'touch',
    };
    for (const episode of EPISODES) {
      const ports: Record<string, BenchPart> = {};
      for (const [index] of episode.programs.entries()) {
        const { made } = opened(programId(episode, index));
        for (const use of made.hardware) {
          const part = use.wheel ? (`${use.wheel}-wheel` as const) : PART[use.device]!;
          // One bench for all the episode's programs.
          expect(ports[use.port] ?? part, `${episode.id} ${use.port}`).toBe(part);
          ports[use.port] = part;
        }
      }
      expect(episode.ports ?? {}, episode.id).toEqual(ports);
    }
  });

  it('have their robot when they drive: only a bench has none (ADR 0044 D7)', () => {
    for (const { id } of PROGRAMS) {
      const { file, made } = opened(id);
      const drives = made.hardware.some((use) => use.wheel);
      expect(file.robot !== null, id).toBe(drives);
      if (drives) expect(made.drive.portsFrom, id).toBe('robot');
    }
  });

  it('are only programs: no file of a model or a building guide is served beside them', () => {
    for (const { id } of PROGRAMS) {
      expect(existsSync(fileOf(id))).toBe(true);
      expect(opened(id).file.robot?.model ?? null, id).toBeNull();
    }
  });
});
