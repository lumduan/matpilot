/**
 * The captions of the languages the lesson clips do not speak (ADR 0030 D12): text files in git,
 * which anybody may put right, so what a machine can check of them is checked here. That the words
 * keep to the language's rules is ../../i18n/spanish-rules.test.ts's.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import QUOTES from '../../blocks/texts/es-quotes.json';
import { ES } from '../../i18n/es';
import { LOCALES } from '../../i18n/locales';
import { contentTypeOf, keepsOffline } from '../../offline/files';
import { UNITS } from '../cards';
import {
  CAPTIONS_FOLDER,
  CAPTIONS_ONLY,
  captionLocaleFor,
  CLIP_LIST,
  CLIP_LOCALES,
  clipLocaleFor,
  hasClips,
  LESSONS,
  lessonFiles,
} from './lessons';
import MADE_FROM from './captions-from.json';
import { parseVtt, type Cue } from './vtt';

const PUBLIC = join(process.cwd(), 'public');
const TEXTS = join(process.cwd(), 'src', 'lib', 'learn', 'texts', 'es');

/** What a child can read: two rows of a phone's width, and no more than this many letters a second. */
const ROWS = 2;
const ROW_LETTERS = 42;
const LETTERS_A_SECOND = 17;
const SHORTEST_S = 1.3;

/** A row that ends with one of these leaves the beginning of the next thought hanging. */
const HANGING =
  /(^| )(de|del|la|el|los|las|un|una|y|o|a|al|en|con|por|para|que|su|sus|tu|cada|como|sin|hasta|desde|si|lo|se|es)$/;

const read = (path: string) => readFileSync(join(PUBLIC, path), 'utf8');
const FILES = CAPTIONS_ONLY.flatMap((locale) =>
  LESSONS.map((lesson) => {
    const path = lessonFiles(lesson).captions[locale];
    return { name: path.slice(CAPTIONS_FOLDER.length), path, lesson, locale };
  }),
);
/** The cues of every file that breaks a rule, as a person would look for them. */
const where = (breaks: (cue: Cue, rows: string[]) => boolean) =>
  FILES.flatMap(({ name, path }) =>
    parseVtt(read(path))
      .filter((cue) => breaks(cue, cue.text.split('\n')))
      .map((cue) => `${name} ${cue.start}: ${cue.text.replaceAll('\n', ' / ')}`),
  );

describe('the clips’ captions in a language they do not speak (ADR 0030 D12)', () => {
  it('are there for every unit, and the folder holds nothing else', () => {
    for (const { path } of FILES) expect(existsSync(join(PUBLIC, path)), path).toBe(true);
    expect(readdirSync(join(PUBLIC, CAPTIONS_FOLDER)).sort()).toEqual(
      FILES.map(({ name }) => name).sort(),
    );
  });

  it('were made from the English captions the clip has now', () => {
    const english = new Map(CLIP_LIST.files.map((file) => [file.name, file.sha256]));
    const old = FILES.flatMap(({ name, path, lesson, locale }) => {
      const source = `${lesson.key}.en.vtt`;
      const now = english.get(source);
      const from = (MADE_FROM[locale] as Record<string, string>)[lesson.key];
      return now !== undefined && from === now
        ? []
        : [
            `${lesson.key}: the English captions changed since ${name} was made from them. ` +
              `Read the release's ${source}, put the words and the times of public${path} right, ` +
              `then write "${lesson.key}": "${now}" under "${locale}" in captions-from.json.`,
          ];
    });
    expect(old).toEqual([]);
    for (const locale of CAPTIONS_ONLY)
      expect(Object.keys(MADE_FROM[locale])).toEqual(LESSONS.map(({ key }) => key));
  });

  it('are in the offline copy and not the release’s: they are the site’s own', () => {
    for (const { path, name } of FILES) {
      expect(keepsOffline(path), path).toBe(true);
      expect(contentTypeOf(path)).toBe('text/vtt; charset=utf-8');
      expect(CLIP_LIST.files.map((file) => file.name)).not.toContain(name);
    }
  });

  it('follow the page’s language, whichever voice speaks', () => {
    for (const locale of LOCALES) {
      // Every language of the site has the clips' words somehow: a voice, or captions.
      expect(hasClips(locale) || (CAPTIONS_ONLY as readonly string[]).includes(locale)).toBe(true);
      expect(captionLocaleFor(locale, clipLocaleFor(locale))).toBe(locale);
    }
    for (const voice of CLIP_LOCALES) expect(captionLocaleFor('es', voice)).toBe('es');
  });

  it('are WebVTT the player reads whole: no cue of a file is dropped', () => {
    for (const { name, path } of FILES) {
      const text = read(path);
      expect(text.startsWith('WEBVTT\n'), name).toBe(true);
      expect(parseVtt(text).length, name).toBe(text.split('-->').length - 1);
      expect(parseVtt(text).length, name).toBeGreaterThan(10);
    }
  });

  it('come in order, one at a time, inside the clip', () => {
    for (const { name, path, lesson } of FILES) {
      let before = 0;
      for (const cue of parseVtt(read(path))) {
        expect(cue.start, `${name} ${cue.start}`).toBeGreaterThanOrEqual(before);
        before = cue.end;
      }
      expect(before, name).toBeLessThanOrEqual(lesson.seconds);
      // They go on to the end of what is said, a second or so before the clip's.
      expect(before, name).toBeGreaterThan(lesson.seconds - 5);
    }
  });

  it('can be read in their time: two short rows, never in a hurry', () => {
    expect(where((_, rows) => rows.length > ROWS)).toEqual([]);
    expect(where((_, rows) => rows.some((row) => row.length > ROW_LETTERS))).toEqual([]);
    expect(where((_, rows) => rows.some((row) => row !== row.trim()))).toEqual([]);
    expect(where((cue) => cue.end - cue.start < SHORTEST_S)).toEqual([]);
    expect(
      where((cue, rows) => rows.join('').length / (cue.end - cue.start) > LETTERS_A_SECOND),
    ).toEqual([]);
  });

  it('end no row with the beginning of the next thought', () => {
    expect(where((_, rows) => rows.slice(0, -1).some((row) => HANGING.test(row)))).toEqual([]);
  });

  it('call a unit and a level what the site calls them', () => {
    const levels = new Map<string, string>();
    const texts = Object.assign(
      {},
      ...readdirSync(TEXTS).map((file) => JSON.parse(readFileSync(join(TEXTS, file), 'utf8'))),
    ) as Record<string, { title: string }>;
    for (const level of UNITS.flatMap((unit) => unit.levels))
      levels.set(level.number, texts[level.id]!.title);
    let named = 0;
    for (const { name, path, lesson } of FILES) {
      const unit = UNITS.find(({ id }) => id === lesson.unit)!;
      const title = ES[`unit.${unit.id}.title` as keyof typeof ES];
      const cues = parseVtt(read(path)).map(({ text }) => text.replaceAll('\n', ' '));
      expect(cues[0], name).toBe(`Aprende con MatPilot. Unidad ${unit.number}: ${title}.`);
      for (const cue of cues) {
        const [, number, rest] = /nivel (\d+-\d+), (.*)/i.exec(cue) ?? [];
        if (number === undefined) continue;
        named += 1;
        expect(rest!.startsWith(levels.get(number)!), `${name}: ${cue}`).toBe(true);
      }
    }
    expect(named).toBeGreaterThan(30);
  });

  it('name a block as its Spanish reads, with the English the picture shows after it', () => {
    // A number may differ: the quotes' own are the levels' blocks'.
    const plain = (words: string) => words.replace(/\d+/g, '#').toLowerCase();
    const blocks = new Map(Object.entries(QUOTES).map(([es, en]) => [plain(es), plain(en)]));
    const named = FILES.flatMap(({ name, path }) =>
      parseVtt(read(path)).flatMap(({ text }) =>
        [...text.replaceAll('\n', ' ').matchAll(/“([^”]+)” \(([^)]+)\)/g)].map(
          ([, es = '', en = '']) => ({ name, es, en }),
        ),
      ),
    );
    expect(named.length).toBeGreaterThan(15);
    for (const { name, es, en } of named) {
      // The names a program gives are the same in every language: what follows is their Spanish.
      if (es === 'up' || es === 'along') continue;
      expect(blocks.get(plain(es)), `${name}: “${es}”`).toBe(plain(en));
    }
  });
});
