import { describe, expect, it } from 'vitest';
import { EN, type WordKey } from '../i18n/en';
import { LOCALES } from '../i18n/locales';
import { wordsFor } from '../i18n/words';
import { ALL_LEVELS } from '../learn/projects';
import { levelTextsAsBlocksShown, shownLevel } from '../learn/texts';
import { TH_LABELS, TH_LEVELS } from '../learn/texts/th';
import {
  LONGEST_PART,
  SIGNS_FOR_TESTS,
  languageOf,
  languagesNeeded,
  sentences,
  spokenWords,
  toSay,
} from './spoken';

const both = () => true;
const thaiOnly = (language: string) => language === 'th';

describe('what a voice says for a text (ADR 0043)', () => {
  it('says numbers with units as words, one and many', () => {
    expect(spokenWords('Drive 450 mm, turn 90° and wait 1 s.', 'en')).toBe(
      'Drive 450 millimetres, turn 90 degrees and wait 1 second.',
    );
    expect(spokenWords('100 mm (10 cm) across', 'en')).toBe(
      '100 millimetres, 10 centimetres, across',
    );
    expect(spokenWords('under 300 mm/s, at 40 %', 'en')).toBe(
      'under 300 millimetres per second, at 40 percent',
    );
    expect(spokenWords('timer (ms) < 6000', 'en')).toBe('timer, milliseconds, is less than 6000');
    expect(spokenWords('1.5 s, 1 mm, 1°, 2 m', 'en')).toBe(
      '1.5 seconds, 1 millimetre, 1 degree, 2 metres',
    );
    expect(spokenWords('ไปทางขวา 300 มม. แล้วเลี้ยวขวา 90° (10 ซม.)', 'th')).toBe(
      'ไปทางขวา 300 มิลลิเมตร แล้วเลี้ยวขวา 90 องศา, 10 เซนติเมตร',
    );
    expect(spokenWords('เร็ว 100 มม./วินาที รอ 0.5 s ที่ 40 %', 'th')).toBe(
      'เร็ว 100 มิลลิเมตรต่อวินาที รอ 0.5 วินาที ที่ 40 เปอร์เซ็นต์',
    );
  });

  it('takes no word for a unit', () => {
    expect(spokenWords('repeat 4 more steps, 5 seconds, 3 sides', 'en')).toBe(
      'repeat 4 more steps, 5 seconds, 3 sides',
    );
  });

  it('says signs as words', () => {
    expect(spokenWords('Press ⊕, then “A ↻ and B ↺”.', 'en')).toBe(
      'Press plus, then, A clockwise and B counterclockwise.',
    );
    expect(spokenWords('720 ÷ 5 = 144, (D − 50) × gain → stop', 'en')).toBe(
      '720 divided by 5 equals 144, D minus 50, times gain then stop',
    );
    expect(spokenWords('x ≥ 900, by −100, 2½ lines, slowly (½×)', 'en')).toBe(
      'x is at least 900, by minus 100, 2 and a half lines, slowly, half speed',
    );
    expect(spokenWords('กด ⊕ แล้วใส่ “A ↻ และ B ↺”', 'th')).toBe(
      'กด บวก แล้วใส่, A ตามเข็มนาฬิกา และ B ทวนเข็มนาฬิกา',
    );
    expect(spokenWords('มุม −90 และ 720 ÷ 5 = 144', 'th')).toBe('มุม ลบ 90 และ 720 หาร 5 เท่ากับ 144');
  });

  it('says a level’s number, a minus and a dash', () => {
    expect(spokenWords('Go round, as in 1-4; then turn -90.', 'en')).toBe(
      'Go round, as in 1 dash 4. then turn minus 90.',
    );
    expect(spokenWords('เหมือนด่าน 1-4', 'th')).toBe('เหมือนด่าน 1 ขีด 4');
    expect(spokenWords('the D-pad and go_round, 2–3 times', 'en')).toBe(
      'the D-pad and go round, 2 to 3 times',
    );
  });

  it('says MatPilot’s name as its films do', () => {
    expect(spokenWords('เปิด MatPilot ที่ matpilot.org', 'th')).toBe(
      'เปิด แมทไพลอท ที่ แมทไพลอทดอทโออาร์จี',
    );
    expect(spokenWords('Open MatPilot.', 'en')).toBe('Open Mat Pilot.');
  });

  it('lets no markup and no unknown sign through', () => {
    const said = spokenWords(
      '<speak version="1.0"><audio src="https://example.org/a.mp3"/>Go</speak> <b>on</b> & \u{1F916} {n} #3',
      'en',
    );
    expect(said).toBe('Go on and n 3');
  });

  it('reads a quote in the other language with that language’s voice, if there is one', () => {
    const text = 'ลอง “move forward for 425 mm” แล้ว “turn left 45°”';
    expect(toSay([text], 'th', both)).toEqual([
      { language: 'th', text: 'ลอง' },
      { language: 'en', text: 'move forward for 425 millimetres' },
      { language: 'th', text: 'แล้ว' },
      { language: 'en', text: 'turn left 45 degrees' },
    ]);
    expect(toSay([text], 'th', thaiOnly)).toEqual([
      {
        language: 'th',
        text: 'ลอง, move forward for 425 มิลลิเมตร, แล้ว, turn left 45 องศา',
      },
    ]);
    // Blocks in Thai: one voice, one piece.
    expect(toSay(['ลอง “เดินหน้า 425 mm”'], 'th', both)).toEqual([
      { language: 'th', text: 'ลอง, เดินหน้า 425 มิลลิเมตร' },
    ]);
  });

  it('goes by the text’s own language, which a made level’s words may keep', () => {
    expect(languageOf('ลอง “move forward for 425 mm”', 'en')).toBe('th');
    expect(languageOf('หยุดที่ zone A', 'en')).toBe('th');
    expect(languageOf('The robot stopped in the บ้าน.', 'en')).toBe('en');
    expect(languageOf('find; “if x < 6000” ทำ lamp; home', 'th')).toBe('th');
    expect(languageOf('Stop at the tree.', 'th')).toBe('en');
    expect(languageOf('“move forward”', 'th')).toBe('en');
    expect(languageOf('123', 'th')).toBe('th');
    expect(languagesNeeded(['ลองอีกครั้ง', 'Stop at the tree.'], 'th')).toEqual(['th', 'en']);
  });

  it('cuts a text into sentences, and a long one at its pauses', () => {
    expect(sentences('Stop at 1.5 metres. Then turn! Why? ')).toEqual([
      'Stop at 1.5 metres.',
      'Then turn!',
      'Why?',
    ]);
    const long = Array.from({ length: 40 }, (_, i) => `part number ${i}`).join(', ');
    const cut = sentences(long);
    expect(cut.length).toBeGreaterThan(2);
    for (const each of cut) expect(each.length).toBeLessThanOrEqual(LONGEST_PART);
    expect(cut.join(' ')).toBe(long);
    expect(sentences('ก'.repeat(450)).map((each) => each.length)).toEqual([200, 200, 50]);
    expect(sentences(' . , ')).toEqual([]);
  });

  it('has the same signs in every language', () => {
    for (const locale of LOCALES) {
      expect(Object.keys(SIGNS_FOR_TESTS[locale].signs)).toEqual(
        Object.keys(SIGNS_FOR_TESTS.en.signs),
      );
    }
  });
});

describe('every goal, hint and check on a level’s page', () => {
  /** Signs that are a pause, or nothing: any other has to have its word. */
  const PAUSES = /[\p{L}\p{M}\p{N}\s.,:;!?'’“”()…_/{}-]/gu;
  // ("why.both" is two slots, and Python's own words, "why.technical", are never read.)
  const check =
    /^(check|result|judge|lists)\.|^why\.(?!both$|technical$)|^level\.(goal|hint|hintN|chose|stopped\w*|success)$/;
  const shown = [
    ['English', 'en', null, false],
    ['Thai, English blocks', 'th', levelTextsAsBlocksShown(TH_LEVELS, 'th', false), false],
    ['Thai, Thai blocks', 'th', TH_LEVELS, true],
  ] as const;

  it.each(shown)('%s: is said in words only, in short pieces', (_, locale, table, translated) => {
    const words = wordsFor(locale, translated);
    const labels = new Set(locale === 'th' ? Object.values(TH_LABELS) : []);
    const texts = [
      ...ALL_LEVELS.flatMap((level) => {
        const { goal, hints, ai } = shownLevel(level, table);
        return [goal, ...hints, ...(ai ? [ai.why] : [])];
      }),
      ...(Object.keys(EN) as WordKey[]).filter((key) => check.test(key)).map((key) => words(key)),
      ...labels,
    ];
    expect(texts.length).toBeGreaterThan(700);
    const { signs, units } = SIGNS_FOR_TESTS[locale];
    const known = new Set([...Object.keys(signs), ...Object.keys(units)]);
    for (const text of texts) {
      // No sign is dropped in silence: a new one needs its word.
      const strange = [...text.replace(PAUSES, '')].filter((sign) => !known.has(sign));
      expect(strange, text).toEqual([]);
      for (const has of [both, thaiOnly]) {
        const parts = toSay([text], locale, has);
        expect(parts.length, text).toBeGreaterThan(0);
        for (const part of parts) {
          expect(part.text.length, text).toBeLessThanOrEqual(LONGEST_PART);
          expect(part.text, text).toMatch(/^[\p{L}\p{M}\p{N}\s.,:!?'-]+$/u);
          // No unit is left as letters after its number.
          expect(part.text, text).not.toMatch(/\d ?(mm|cm|ms|s|มม\.|ซม\.)(?![A-Za-z])/);
        }
      }
      // The site's own texts are in the page's language, whatever they quote; a name on a mat
      // ("A") is only ever part of one.
      if (!labels.has(text)) expect(languageOf(text, locale), text).toBe(locale);
    }
  });
});
