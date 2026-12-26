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
import { MATPILOT_VIDEOS, episodeVideo } from '../videos';
import { videoProgramUrl } from './hand-over';
import {
  EPISODES,
  SEASONS,
  SERIES,
  episodeNumber,
  isBench,
  isOut,
  listText,
  programId,
  shownSeasons,
  type BenchPart,
  type Episode,
} from './list';
import { OUT_EPISODES, VIDEOS_OUT } from './out';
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

describe('what is out (ADR 0044 D3)', () => {
  it('is on the list, each once, with its video on the list of videos', () => {
    expect(new Set(OUT_EPISODES).size).toBe(OUT_EPISODES.length);
    for (const id of OUT_EPISODES) {
      const episode = EPISODES.find((each) => each.id === id);
      expect(episode, id).toBeDefined();
      expect(episodeVideo(episode!, MATPILOT_VIDEOS), `${id} has no video`).not.toBeNull();
    }
    expect(VIDEOS_OUT).toBe(EPISODES.some(isOut));
  });

  it('is all the page shows, unless every episode is asked for', () => {
    expect(shownSeasons(false).flatMap((season) => season.episodes)).toEqual(
      EPISODES.filter(isOut),
    );
    expect(shownSeasons(true)).toEqual(SEASONS);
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
      let yours = false;
      for (const [index] of episode.programs.entries()) {
        const { made } = opened(programId(episode, index));
        for (const use of made.hardware) {
          // No robot in the program: its wheels are on the ports of the child's own.
          if (use.wheel && made.drive.portsFrom === 'default') {
            yours = true;
            continue;
          }
          const part = use.wheel ? (`${use.wheel}-wheel` as const) : PART[use.device]!;
          // One bench for all the episode's programs.
          expect(ports[use.port] ?? part, `${episode.id} ${use.port}`).toBe(part);
          ports[use.port] = part;
        }
      }
      expect(episode.ports ?? {}, episode.id).toEqual(ports);
      expect(episode.wheels === 'yours', episode.id).toBe(yours);
      const drives = yours || Object.values(ports).includes('left-wheel');
      expect(isBench(episode), episode.id).toBe(!drives);
    }
  });

  it('are only programs: no file of a model or a building guide is served beside them', () => {
    for (const { id } of PROGRAMS) {
      expect(existsSync(fileOf(id))).toBe(true);
      expect(opened(id).file.robot?.model ?? null, id).toBeNull();
    }
  });
});
