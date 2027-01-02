/**
 * What a voice says for a text on the page (ADR 0043): the shown words, with what is written as a
 * sign said as a word ("450 mm" is "450 millimetres", "↻" is "clockwise"), cut into sentences.
 *
 * - **Quoted words.** A text quotes the blocks (“move forward for 450 mm”), and a Thai text quotes
 *   them in English until the blocks are translated (src/lib/i18n/block-words.ts). A quote in the
 *   other language is a part of its own, read by that language's voice where the device has one;
 *   else the text's own voice reads it all. A quote in the text's language only gets a short pause
 *   on each side, so a child hears where the block's words begin and end.
 * - **Nothing but words reaches the voice.** Every other sign is said by its word or is dropped, so
 *   no markup does either: a voice may read a text that is SSML as marked up
 *   (https://webaudio.github.io/web-speech-api/#dom-speechsynthesisutterance-text), and a made
 *   level's words are anybody's.
 *
 * Framework-agnostic and pure.
 */
import type { Locale } from '../i18n/locales';

/** One piece for the voice: a sentence, or a part of a long one. */
export interface SpokenPart {
  readonly language: Locale;
  readonly text: string;
}

/**
 * The longest piece. The specification allows a browser to refuse more than 32,767 characters, but
 * a long piece is also one that cannot be cut short cleanly, and that some engines stop in.
 */
export const LONGEST_PART = 200;

/** What a sign is called, in each language. */
interface SignWords {
  readonly signs: Readonly<Record<string, string>>;
  /** A unit after a number, or on its own ("the speed in mm/s"): one, and many. */
  readonly units: Readonly<Record<string, readonly [string, string]>>;
  /** Between the two numbers of a level's number, "1-4", and between two numbers with a dash. */
  readonly dash: string;
  readonly to: string;
  readonly names: readonly (readonly [RegExp, string])[];
}

const WORDS: Readonly<Record<Locale, SignWords>> = {
  en: {
    signs: {
      '+': 'plus',
      '−': 'minus',
      '×': 'times',
      '÷': 'divided by',
      '=': 'equals',
      '<': 'is less than',
      '>': 'is more than',
      '≤': 'is at most',
      '≥': 'is at least',
      '±': 'plus or minus',
      '½': 'a half',
      '¼': 'a quarter',
      '¾': 'three quarters',
      '↻': 'clockwise',
      '↺': 'counterclockwise',
      '→': 'then',
      '←': 'left',
      '↑': 'up',
      '↓': 'down',
      '▲': 'up',
      '▼': 'down',
      '◀': 'left',
      '▶': 'right',
      '⊕': 'plus',
      '✓': 'tick',
      '✗': 'cross',
      '★': 'star',
      '&': 'and',
      '@': 'at',
    },
    units: {
      'mm/s': ['millimetre per second', 'millimetres per second'],
      mm: ['millimetre', 'millimetres'],
      cm: ['centimetre', 'centimetres'],
      ms: ['millisecond', 'milliseconds'],
      m: ['metre', 'metres'],
      s: ['second', 'seconds'],
      '°/s': ['degree per second', 'degrees per second'],
      '°': ['degree', 'degrees'],
      '%': ['percent', 'percent'],
    },
    dash: 'dash',
    to: 'to',
    names: [
      [/matpilot\.org/gi, 'Mat Pilot dot org'],
      [/matpilot/gi, 'Mat Pilot'],
      [/½×/g, 'half speed'],
      [/(\d)½/g, '$1 and a half'],
    ],
  },
  th: {
    signs: {
      '+': 'บวก',
      '−': 'ลบ',
      '×': 'คูณ',
      '÷': 'หาร',
      '=': 'เท่ากับ',
      '<': 'น้อยกว่า',
      '>': 'มากกว่า',
      '≤': 'ไม่เกิน',
      '≥': 'อย่างน้อย',
      '±': 'บวกลบ',
      '½': 'ครึ่ง',
      '¼': 'เศษหนึ่งส่วนสี่',
      '¾': 'เศษสามส่วนสี่',
      '↻': 'ตามเข็มนาฬิกา',
      '↺': 'ทวนเข็มนาฬิกา',
      '→': 'แล้วไปที่',
      '←': 'ซ้าย',
      '↑': 'ขึ้น',
      '↓': 'ลง',
      '▲': 'ขึ้น',
      '▼': 'ลง',
      '◀': 'ซ้าย',
      '▶': 'ขวา',
      '⊕': 'บวก',
      '✓': 'เครื่องหมายถูก',
      '✗': 'กากบาท',
      '★': 'ดาว',
      '&': 'และ',
      '@': 'แอท',
    },
    units: {
      'มม./วินาที': ['มิลลิเมตรต่อวินาที', 'มิลลิเมตรต่อวินาที'],
      'mm/s': ['มิลลิเมตรต่อวินาที', 'มิลลิเมตรต่อวินาที'],
      'มม.': ['มิลลิเมตร', 'มิลลิเมตร'],
      'ซม.': ['เซนติเมตร', 'เซนติเมตร'],
      mm: ['มิลลิเมตร', 'มิลลิเมตร'],
      cm: ['เซนติเมตร', 'เซนติเมตร'],
      ms: ['มิลลิวินาที', 'มิลลิวินาที'],
      m: ['เมตร', 'เมตร'],
      s: ['วินาที', 'วินาที'],
      '°/s': ['องศาต่อวินาที', 'องศาต่อวินาที'],
      '°': ['องศา', 'องศา'],
      '%': ['เปอร์เซ็นต์', 'เปอร์เซ็นต์'],
    },
    dash: 'ขีด',
    to: 'ถึง',
    names: [
      // The name as the maintainer's own films say it.
      [/matpilot\.org/gi, 'แมทไพลอทดอทโออาร์จี'],
      [/matpilot/gi, 'แมทไพลอท'],
      [/½×/g, 'ความเร็วครึ่งเดียว'],
      [/(\d)½/g, '$1 ครึ่ง'],
    ],
  },
  es: {
    signs: {
      '+': 'más',
      '−': 'menos',
      '×': 'por',
      '÷': 'dividido entre',
      '=': 'igual a',
      '<': 'menor que',
      '>': 'mayor que',
      '≤': 'como máximo',
      '≥': 'como mínimo',
      '±': 'más o menos',
      '½': 'un medio',
      '¼': 'un cuarto',
      '¾': 'tres cuartos',
      '↻': 'en sentido horario',
      '↺': 'en sentido antihorario',
      '→': 'luego',
      '←': 'izquierda',
      '↑': 'arriba',
      '↓': 'abajo',
      '▲': 'arriba',
      '▼': 'abajo',
      '◀': 'izquierda',
      '▶': 'derecha',
      '⊕': 'más',
      '✓': 'correcto',
      '✗': 'cruz',
      '★': 'estrella',
      '&': 'y',
      '@': 'arroba',
    },
    units: {
      'mm/s': ['milímetro por segundo', 'milímetros por segundo'],
      '°/s': ['grado por segundo', 'grados por segundo'],
      mm: ['milímetro', 'milímetros'],
      cm: ['centímetro', 'centímetros'],
      ms: ['milisegundo', 'milisegundos'],
      m: ['metro', 'metros'],
      s: ['segundo', 'segundos'],
      '°': ['grado', 'grados'],
      '%': ['por ciento', 'por ciento'],
    },
    dash: 'guion',
    to: 'a',
    names: [
      [/matpilot\.org/gi, 'Mat Pilot punto org'],
      [/matpilot/gi, 'Mat Pilot'],
      [/½×/g, 'media velocidad'],
      [/(\d)½/g, '$1 y medio'],
    ],
  },
};

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** Each language's units: after a number, and the ones that are plain without a number too. */
const UNITS: Readonly<Record<Locale, { readonly after: RegExp; readonly alone: RegExp }>> = (() => {
  const made = (locale: Locale) => {
    const all = Object.keys(WORDS[locale].units);
    // The longest first: "mm/s" before "mm", "ms" before "m".
    const any = (units: readonly string[]) =>
      [...units]
        .sort((a, b) => b.length - a.length)
        .map(escaped)
        .join('|');
    // A Latin unit ends where its word does; "5 s" but not "5 steps".
    const end = '(?![A-Za-z])';
    return {
      after: new RegExp(`(\\d+(?:\\.\\d+)?)\\s?(${any(all)})${end}`, 'g'),
      // "m" and "s" alone are letters.
      alone: new RegExp(
        `(^|[^A-Za-z])(${any(all.filter((unit) => unit !== 'm' && unit !== 's'))})${end}`,
        'g',
      ),
    };
  };
  return { en: made('en'), th: made('th'), es: made('es') };
})();

/** A text's words in `language`, for the voice: on one line, with only words, digits and pauses. */
export function spokenWords(text: string, language: Locale): string {
  const { signs, units, dash, to, names } = WORDS[language];
  let said = text
    // A tag, if a made level's words have one: not its name read out.
    .replace(/<\/?[a-z][^<>]*>/gi, ' ')
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, '')
    .replace(/’/g, "'")
    .replace(/\n+/g, '. ');
  for (const [name, words] of names) said = said.replace(name, words);
  said = said
    .replace(
      UNITS[language].after,
      (_, n: string, unit: string) => `${n} ${units[unit]![Number(n) === 1 ? 0 : 1]}`,
    )
    .replace(
      UNITS[language].alone,
      (_, before: string, unit: string) => `${before}${units[unit]![1]}`,
    )
    // "level 1-4"; "2–3"; "-90", with a keyboard's minus.
    .replace(/(\d)-(?=\d)/g, `$1 ${dash} `)
    .replace(/(\d)\s?–\s?(?=\d)/g, `$1 ${to} `)
    .replace(/(^|[\s(“"])-(?=\d)/g, '$1−')
    // A dash between words is a pause; one inside a word is the word's ("D-pad").
    .replace(/\s-\s/g, ', ')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, (sign) => {
      const word = Object.hasOwn(signs, sign) ? signs[sign] : undefined;
      if (word !== undefined) return ` ${word} `;
      // What a voice pauses or changes its tune at, and what is inside words: "robot's", "1.5".
      if (/[.,:!?'-]/.test(sign)) return sign;
      if (sign === ';') return '. ';
      if (/[…“”"«»()[\]–—·•]/.test(sign)) return ', ';
      return ' ';
    });
  return tidy(said);
}

/** One space at most, and one pause where several came together. */
function tidy(text: string): string {
  return (
    text
      .replace(/\s+/g, ' ')
      .replace(/ (?=[.,:!?])/g, '')
      // Pauses together: the strongest of them, a sentence's end before a colon before a comma.
      .replace(/[.,:!?](?:\s*[.,:!?])+/g, (all) => {
        // "1.5" and "…" are not here: digits stand between, and "…" is a comma by now.
        const ending = /[?!.]/.exec(all);
        return ending ? ending[0] : all.includes(':') ? ':' : ',';
      })
      .replace(/^[\s.,:!?]+/, '')
      .replace(/[\s,:]+$/, '')
      .trim()
  );
}

const THAI = /[\u0e01-\u0e5b]/g;
const LATIN = /[A-Za-z]/g;
const QUOTE = /“[^“”]*”/g;

/**
 * The language a text is written in, by its letters outside its quotes, or by them all when it is
 * only quotes; `shown`, the page's, when it has none. The site's own words are in the page's
 * language, but a made level's are in its maker's (ADR 0023).
 *
 * The Thai is full of Latin names (ports, variables, a child's own blocks: “if …” ทำ lamp), so on
 * a Thai page any Thai letter makes the text Thai. On an English page the more letters decide.
 * Spanish and English share their letters, so a text without Thai is in the page's own language: a
 * Spanish page's is read by the Spanish voice, its English block names too.
 */
export function languageOf(text: string, shown: Locale): Locale {
  for (const part of [text.replace(QUOTE, ' '), text]) {
    const thai = part.match(THAI)?.length ?? 0;
    const latin = part.match(LATIN)?.length ?? 0;
    if (thai + latin === 0) continue;
    if (thai > latin || (shown === 'th' && thai > 0)) return 'th';
    return shown === 'es' ? 'es' : 'en';
  }
  return shown;
}

/** A text in pieces no longer than `LONGEST_PART`: at a sentence's end, else a pause, else a space. */
export function sentences(text: string): string[] {
  const parts: string[] = [];
  for (const sentence of text.replace(/([.!?])\s+/g, '$1\n').split('\n')) {
    let rest = sentence.trim();
    while (rest.length > LONGEST_PART) {
      const start = rest.slice(0, LONGEST_PART);
      const pause = Math.max(start.lastIndexOf(', '), start.lastIndexOf(': ')) + 1;
      const at = pause > LONGEST_PART / 4 ? pause : start.lastIndexOf(' ');
      const cut = at > 0 ? at : LONGEST_PART;
      parts.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    parts.push(rest);
  }
  return parts.filter((part) => /[\p{L}\p{N}]/u.test(part));
}

/**
 * The pieces a voice reads for `texts`, in order. `has` says which languages the device has a voice
 * for: a quote in one it lacks is read with the text around it.
 */
export function toSay(
  texts: readonly string[],
  shown: Locale,
  has: (language: Locale) => boolean,
): SpokenPart[] {
  return texts.flatMap((text) => {
    const language = languageOf(text, shown);
    const parts: { language: Locale; text: string }[] = [];
    let from = 0;
    for (const match of text.matchAll(QUOTE)) {
      const own = languageOf(match[0], language);
      if (own === language || !has(own)) continue;
      parts.push({ language, text: text.slice(from, match.index) });
      parts.push({ language: own, text: match[0] });
      from = match.index + match[0].length;
    }
    parts.push({ language, text: text.slice(from) });
    return parts.flatMap((part) =>
      sentences(spokenWords(part.text, part.language)).map((each) => ({
        language: part.language,
        text: each,
      })),
    );
  });
}

/** The languages a voice is needed for: each text's own (a quote's is only used if it is there). */
export const languagesNeeded = (texts: readonly string[], shown: Locale): Locale[] => [
  ...new Set(texts.map((text) => languageOf(text, shown))),
];

/** The signs that are said as words, for the tests. */
export const SIGNS_FOR_TESTS = WORDS;
