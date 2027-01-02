/**
 * What the Spanish must and must not say, wherever the site keeps it (docs/translation/spanish.md;
 * ADR 0061 D4: no native speaker has read it, so what a machine can check is checked here).
 * Whether a text is there at all, and made from the English as it is now, is the other tests' work:
 * ./words.test.ts, ../learn/texts/texts.test.ts, ../blocks/language.test.ts and
 * src/components/docs/es/every-block.test.ts.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseVtt } from '../learn/lessons/vtt';
import { ES } from './es';
import { ES_WITH_ENGLISH_BLOCKS } from './es-english-blocks';

const SRC = join(process.cwd(), 'src');

/** Each text of a table with the place it is at. */
function textsOf(value: unknown, path: string): { path: string; text: string }[] {
  if (typeof value === 'string') return [{ path, text: value }];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, each]) =>
    key === 'from' ? [] : textsOf(each, `${path} › ${key}`),
  );
}

const LEVELS = join('lib', 'learn', 'texts', 'es');
const FILES = [
  ...readdirSync(join(SRC, LEVELS)).map((name) => join(LEVELS, name)),
  join('lib', 'learn', 'texts', 'es-labels.json'),
  join('lib', 'learn', 'texts', 'es-driver.json'),
  join('lib', 'blocks', 'texts', 'es.json'),
  join('lib', 'video-programs', 'es.json'),
  join('components', 'docs', 'es', 'every-block.json'),
];

/** The lesson clips' captions (ADR 0030 D12), a cue at a time. */
const CAPTIONS = join(process.cwd(), 'public', 'lesson-captions');
const CUES = readdirSync(CAPTIONS)
  .filter((name) => name.endsWith('.es.vtt'))
  .flatMap((name) =>
    parseVtt(readFileSync(join(CAPTIONS, name), 'utf8')).map(({ start, text }) => ({
      path: `${name} › ${start} s`,
      text: text.replaceAll('\n', ' '),
    })),
  );

const TEXTS = [
  ...CUES,
  ...textsOf(ES, 'es.ts'),
  ...textsOf(ES_WITH_ENGLISH_BLOCKS, 'es-english-blocks.ts'),
  ...FILES.flatMap((file) => {
    const table = JSON.parse(readFileSync(join(SRC, file), 'utf8')) as Record<string, unknown>;
    // More words to find a block by: what somebody may type, not what the site says.
    const { search: _search, ...said } = table;
    void _search;
    return textsOf(said, file);
  }),
];

/** Words that one country says, or that are rude in one, and what the site says instead. */
const NEVER: readonly (readonly [RegExp, string])[] = [
  [
    /\b(ordenador(es)?|vosotr[oa]s|vuestr[oa]s?|guay|aparcar|aparcamiento|vídeos?|ratón|mando)\b/iu,
    'said in Spain only',
  ],
  // "Una tarea vale más" is everybody's; "¡Vale!" for "all right" is Spain's.
  [/(^|[¡.,;] ?)vale\s*([!.,;]|$)/iu, 'said in Spain only, for all right'],
  [/\b(el|un|tu|su|del|al) móvil\b/iu, 'not how a phone is called there: un celular'],
  [/\b(coger?|coges?|cogió|cogido|pincha|pinchar)\b/iu, 'rude somewhere: tomar, agarrar, sujetar'],
  [/\b(usted(es)?|vos|tenés|podés|hacé|poné)\b/iu, 'not in the tú form'],
  [/\b(bienvenid[oa]s?|estás list[oa])\b/iu, 'a guess whether the reader is a boy or a girl'],
  [
    /\b(avanza|avanzar|sigue|va|ve|maneja|recorre) derecho\b/iu,
    'heard as right, for straight on: recto',
  ],
];

describe('the Spanish keeps to its rules (docs/translation/spanish.md)', () => {
  it('has the site’s Spanish to look at', () => {
    expect(TEXTS.length).toBeGreaterThan(6000);
    expect(CUES.length).toBeGreaterThan(300);
  });

  it('opens and closes every question and exclamation', () => {
    const count = (text: string, mark: string) => text.split(mark).length - 1;
    const wrong = TEXTS.filter(({ text }) => {
      const words = text.replace(/https?:\/\/\S+/g, '');
      return count(words, '¿') !== count(words, '?') || count(words, '¡') !== count(words, '!');
    });
    expect(wrong).toEqual([]);
  });

  it.each(NEVER.map(([words, why]) => [why, words] as const))(
    'says nothing that is %s',
    (_, rule) => {
      expect(TEXTS.filter(({ text }) => rule.test(text))).toEqual([]);
    },
  );

  it('writes a decimal with a point, and one space at a time', () => {
    expect(TEXTS.filter(({ text }) => /\d,\d/.test(text))).toEqual([]);
    expect(TEXTS.filter(({ text }) => /\S {2,}\S/.test(text))).toEqual([]);
  });

  it('puts no article before a slot that holds the name of a thing on the mat', () => {
    // "en el {zone}" is wrong for half of the names: casa, garaje (rule 9).
    const wrong = /\b(el|la|los|las|un|una|del|al) [“]?\{(zone|parcel|thing|object)\}/iu;
    expect(TEXTS.filter(({ text }) => wrong.test(text))).toEqual([]);
  });
});
