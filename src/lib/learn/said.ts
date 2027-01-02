/**
 * What a run's check says, in any language (ADR 0029, D5 step 2b): a sentence is a key of the
 * word tables (../i18n/en.ts, `check.*`) with its slots, so the page can say it in the language
 * shown. `say` with the default namer is the English the check has always written (./check.ts
 * keeps it as `message`, and its tests read it).
 */
import type { Locale } from '../i18n/locales';
import { translate, type WordKey } from '../i18n/words';

/** A slot's value: words as they are, or something said in the language of the sentence. */
export type SaidValue =
  | string
  | number
  /** A thing on the mat, by its English name: named in the sentence's language. */
  | { readonly label: string }
  /** A distance: whole millimetres, or centimetres from 100 mm. */
  | { readonly mm: number }
  /** A time: seconds with one decimal. */
  | { readonly ms: number }
  /** A sentence inside the sentence. */
  | { readonly said: Said };

export interface Said {
  readonly key: WordKey;
  readonly values?: Readonly<Record<string, SaidValue>>;
  /**
   * In a level with two robots (ADR 0026), the robot a sentence about "the robot" is about: "The
   * robot stopped …" becomes "Robot B stopped …".
   */
  readonly who?: 'A' | 'B';
  /** On a level with versions of its mat: the version it happened on, by its place and name. */
  readonly version?: SaidVersion;
  /** The other versions it happened on too, when it is said once for them all. */
  readonly also?: readonly SaidVersion[];
}

export interface SaidVersion {
  readonly index: number;
  readonly label: string;
}

/** How a language names what the sentences talk about. */
export interface Namer {
  readonly locale: Locale;
  /** A thing on the mat, from its English name (which it keeps when the language lacks one). */
  readonly label: (english: string) => string;
  /** A version of the mat, from its place (0 the first) and English name. */
  readonly version: (index: number, english: string) => string;
}

export const ENGLISH: Namer = {
  locale: 'en',
  label: (english) => english,
  version: (_, english) => english,
};

/**
 * A language's namer that keeps every name as written: a made level's things and versions (ADR
 * 0023), which are its maker's own words (ADR 0029 step 2d).
 */
export const plainNamer = (locale: Locale): Namer =>
  locale === 'en' ? ENGLISH : { locale, label: (name) => name, version: (_, name) => name };

/** "The robot" at the start of a sentence, in each language, and a robot's name. */
const SUBJECT: Record<Locale, { readonly the: RegExp; readonly named: (who: string) => string }> = {
  en: { the: /^The robot\b/, named: (who) => `Robot ${who}` },
  th: { the: /^หุ่น(ยนต์)?/, named: (who) => `หุ่น ${who} ` },
  es: { the: /^El robot\b/, named: (who) => `El robot ${who}` },
};

function value(value: SaidValue, namer: Namer): string | number {
  if (typeof value === 'string' || typeof value === 'number') return value;
  if ('label' in value) return namer.label(value.label);
  if ('mm' in value) {
    return value.mm < 100
      ? translate(namer.locale, 'check.mm', { n: Math.max(1, Math.round(value.mm)) })
      : translate(namer.locale, 'check.cm', { n: Math.round(value.mm / 10) });
  }
  if ('ms' in value) {
    return translate(namer.locale, 'check.seconds', { n: (value.ms / 1000).toFixed(1) });
  }
  return say(value.said, namer);
}

/** A name that ends in a digit or a Latin letter ("ธง 1") straight before a Thai one. */
const TIGHT = /([0-9A-Za-z])(?=[\u0e01-\u0e30\u0e32\u0e33\u0e40-\u0e46])/g;

/** A sentence in the namer's language (English by default). */
export function say(said: Said, namer: Namer = ENGLISH): string {
  const values: Record<string, string | number> = {};
  for (const [name, each] of Object.entries(said.values ?? {})) values[name] = value(each, namer);
  let text = translate(namer.locale, said.key, values);
  // Thai writes a name straight before the next word, but a space after digits
  // (docs/translation/thai.md): "หุ่นผ่านธง 1 แล้ว".
  if (namer.locale === 'th') text = text.replace(TIGHT, '$1 ');
  if (said.who) {
    const subject = SUBJECT[namer.locale];
    text = text.replace(subject.the, subject.named(said.who));
  }
  if (said.version) {
    // Between two names a dot: a name can have a comma in it ("Green card, robot 2").
    const names = [said.version, ...(said.also ?? [])]
      .map(({ index, label }) => namer.version(index, label))
      .join(' · ');
    text = `${names}: ${text}`;
  }
  return text;
}

/** Several sentences, one after the other. */
export const sayAll = (saids: readonly Said[], namer: Namer = ENGLISH): string =>
  saids.map((said) => say(said, namer)).join(' ');
