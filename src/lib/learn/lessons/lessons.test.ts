import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { keepsOffline, LESSONS_FOLDER } from '../../offline/files';
import { UNITS } from '../course';
import {
  ALL_CLIPS,
  CLIP_LOCALES,
  CLIP_LIST,
  clock,
  INSTALL_CLIP,
  LESSONS,
  lessonFileNames,
  lessonFiles,
  lessonFor,
  lessonKey,
  PAGE_GUIDES,
} from './lessons';

const ROOT = join(__dirname, '..', '..', '..', '..');
const PUBLIC = join(ROOT, 'public');
/** Cloudflare Pages' limit for one file (ADR 0032 D5). */
const MAX_BYTES = 25 * 1024 * 1024;

describe('the lesson clips (ADR 0030)', () => {
  it('give every unit of the course exactly one clip, named by its number and id, in order', () => {
    expect(LESSONS.map((lesson) => lesson.unit)).toEqual(UNITS.map((unit) => unit.id));
    for (const unit of UNITS) {
      const lessons = LESSONS.filter((lesson) => lesson.unit === unit.id);
      expect(lessons, unit.id).toHaveLength(1);
      expect(lessons[0]?.key, unit.id).toBe(lessonKey(unit.number, unit.id));
      expect(lessonFor(unit.id)).toBe(lessons[0]);
    }
    expect(lessonFor('no-such-unit')).toBeUndefined();
    expect(lessonKey(1, 'moves')).toBe('u01-moves');
    expect(lessonKey(17, 'where')).toBe('u17-where');
  });

  it('are a few minutes long each', () => {
    for (const lesson of LESSONS) {
      expect(lesson.seconds, lesson.key).toBeGreaterThan(30);
      expect(lesson.seconds, lesson.key).toBeLessThan(10 * 60);
    }
  });

  it('have every file on the release’s list, and the list nothing else', () => {
    const listed = CLIP_LIST.files.map((file) => file.name).sort();
    const needed = ALL_CLIPS.flatMap((lesson) => lessonFileNames(lesson)).sort();
    expect(listed).toEqual(needed);
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('list each file with its size, under Pages’ 25 MiB, and its SHA-256', () => {
    expect(CLIP_LIST.repository).toBe('lumduan/matpilot');
    expect(CLIP_LIST.release).toMatch(/^lessons-\d{4}-\d{2}-\d{2}[a-z]?$/);
    for (const file of CLIP_LIST.files) {
      expect(file.bytes, file.name).toBeGreaterThan(0);
      expect(file.bytes, file.name).toBeLessThanOrEqual(MAX_BYTES);
      expect(file.sha256, file.name).toMatch(/^[0-9a-f]{64}$/);
      // Only the clips that are no unit's have releases of their own: the units' come together.
      if (file.name.startsWith(`${INSTALL_CLIP.key}.`))
        expect(file.release, file.name).toMatch(/^install-pybricks-\d{4}-\d{2}-\d{2}[a-z]?$/);
      else if (file.name.startsWith('guide-'))
        expect(file.release, file.name).toMatch(/^page-guides-\d{4}-\d{2}-\d{2}[a-z]?$/);
      else expect(file.release, file.name).toBeUndefined();
    }
  });

  it('has the clip about installing beside the units’, its captions in the picture', () => {
    expect(LESSONS).not.toContain(INSTALL_CLIP);
    expect(lessonFor(INSTALL_CLIP.unit)).toBeUndefined();
    expect(UNITS.map((unit) => unit.id)).not.toContain(INSTALL_CLIP.unit);
    expect(lessonFileNames(INSTALL_CLIP)).toEqual([
      'install-pybricks.en.mp4',
      'install-pybricks.jpg',
      'install-pybricks.th.mp4',
    ]);
    expect(INSTALL_CLIP.seconds).toBeLessThan(10 * 60);
  });

  it('has a clip about using a page, its captions in the picture too, and no unit of the course', () => {
    for (const [id, clip] of Object.entries(PAGE_GUIDES)) {
      expect(clip.key).toBe(`guide-${id}`);
      expect(LESSONS).not.toContain(clip);
      expect(UNITS.map((unit) => unit.id)).not.toContain(clip.unit);
      expect(lessonFileNames(clip)).toEqual([
        // Each language's still shows the page in that language (2026-12-30).
        `guide-${id}.en.jpg`,
        `guide-${id}.en.mp4`,
        `guide-${id}.th.jpg`,
        `guide-${id}.th.mp4`,
      ]);
      expect(clip.seconds).toBeGreaterThan(60);
      expect(clip.seconds).toBeLessThan(10 * 60);
    }
  });

  it('give the addresses the player loads, all in the lessons folder but the map’s picture', () => {
    expect(lessonFiles({ unit: 'moves', key: 'u01-moves', seconds: 158.7 })).toEqual({
      // One file per language, the clip with its voice in it (D5, 2026-12-18 ~19:00).
      video: { en: '/lessons/u01-moves.en.mp4', th: '/lessons/u01-moves.th.mp4' },
      poster: { en: '/lessons/u01-moves.jpg', th: '/lessons/u01-moves.jpg' },
      thumb: '/lesson-thumbs/u01-moves.webp',
      captions: {
        en: '/lessons/u01-moves.en.vtt',
        th: '/lessons/u01-moves.th.vtt',
        // A language the clips have in captions only: in git, not the release's (D12).
        es: '/lesson-captions/u01-moves.es.vtt',
      },
    });
    for (const lesson of LESSONS) {
      const files = lessonFiles(lesson);
      for (const locale of CLIP_LOCALES) {
        expect(files.video[locale].startsWith(LESSONS_FOLDER)).toBe(true);
        expect(files.captions[locale].startsWith(LESSONS_FOLDER)).toBe(true);
        // The clips stay out of the offline copy; the map's picture is in it.
        expect(keepsOffline(files.video[locale])).toBe(false);
      }
      for (const locale of CLIP_LOCALES) expect(keepsOffline(files.poster[locale])).toBe(false);
      expect(keepsOffline(files.thumb)).toBe(true);
    }
  });

  it('have their small picture for the map in git, 400 × 250 like the levels’', () => {
    for (const lesson of ALL_CLIPS) {
      const path = join(PUBLIC, lessonFiles(lesson).thumb);
      expect(existsSync(path), path).toBe(true);
      const bytes = readFileSync(path);
      expect(bytes.subarray(0, 4).toString('latin1'), path).toBe('RIFF');
      expect(bytes.subarray(8, 12).toString('latin1'), path).toBe('WEBP');
      expect(statSync(path).size, path).toBeLessThan(60_000);
    }
  });

  it('are fetched into a folder git never keeps, and into the site before CI uploads it', () => {
    expect(readFileSync(join(ROOT, '.gitignore'), 'utf8')).toMatch(/^public\/lessons\/$/m);
    const ci = readFileSync(join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
    const deploy = ci.slice(ci.indexOf('\n  deploy:'));
    const fetchAt = deploy.indexOf('node scripts/lesson-clips.mjs --into out/lessons');
    expect(fetchAt).toBeGreaterThan(0);
    expect(fetchAt).toBeLessThan(deploy.indexOf('pages deploy out'));
    // The deploy job checks out only what the script reads.
    expect(deploy).toContain('scripts/lesson-clips.mjs');
    expect(deploy).toContain('src/lib/learn/lessons/clips.json');
  });

  it('show times as minutes and seconds', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(7.9)).toBe('0:07');
    expect(clock(158.7)).toBe('2:38');
    expect(clock(Number.NaN)).toBe('0:00');
    expect(clock(-3)).toBe('0:00');
  });
});
