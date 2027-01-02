/**
 * What is said about a program on a Thai page while its blocks are English (`sentenceText`,
 * ADR 0029, "What is wrong, in the page's language"): Thai, naming each block as the child sees it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { fetchWords } from '../i18n/tables';
import { hardwareWarnings } from './hardware';
import { generateSaved } from './headless';
import { blockText, loadBlockTexts, sentenceText, setPageTexts, type BlockTexts } from './language';
import { ENGLISH_BLOCKS, applyBlockLanguage, loadBlockLanguage } from './register';

let thai: BlockTexts;
let spanish: BlockTexts;
beforeAll(async () => {
  await fetchWords('th');
  await fetchWords('es');
  thai = (await loadBlockTexts('th'))!;
  spanish = (await loadBlockTexts('es'))!;
});
afterEach(() => {
  setPageTexts('th', null);
  applyBlockLanguage(ENGLISH_BLOCKS);
});

const THAI = /[\u0e00-\u0e7f]/;
const quotes = (text: string) => [...text.matchAll(/“([^“”]*)”/g)].map((found) => found[1]!);

/** Every sentence the blocks' code says with `sentenceText`, or puts in a problem in English. */
function sentences(): string[] {
  const found = new Set<string>();
  const files = ['.', 'from-python'].flatMap((folder) =>
    readdirSync(join(import.meta.dirname, folder)).map((file) => join(folder, file)),
  );
  for (const file of files) {
    if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue;
    const code = readFileSync(join(import.meta.dirname, file), 'utf8');
    // The Python editor's help is written in vocabulary.ts, and said by python-editor.ts.
    if (!code.includes('sentenceText(') && !file.endsWith('vocabulary.ts')) continue;
    // Each text but those on a block itself, which `blockText` says.
    for (const [, on, text] of code.matchAll(/(blockText\(\s*)?'((?:[^'\\\n]|\\.)*)'/g)) {
      if (!on && text && / /.test(text) && thai.words[text]) found.add(text);
    }
  }
  return [...found];
}

const LOOSE = {
  blocks: {
    blocks: [
      { type: 'mp_program', x: 0, y: 0 },
      { type: 'mp_forever', x: 300, y: 300 },
    ],
  },
};

describe('what is said about a program, on a Thai page with English blocks', () => {
  it('is Thai, and names the block as it reads', () => {
    setPageTexts('th', thai);
    const [loose] = generateSaved([{ name: 'main', workspace: LOOSE }], null).loose;
    expect(loose!.message).toMatch(/^“repeat forever.*” ไม่ได้/);
    expect(loose!.message).toContain('“when the program starts”');
  });

  it('is English on an English page, and Thai with Thai names once the blocks are Thai', async () => {
    const said = () => generateSaved([{ name: 'main', workspace: LOOSE }], null).loose[0]!.message;
    expect(said()).not.toMatch(THAI);
    applyBlockLanguage(await loadBlockLanguage('th'));
    setPageTexts('th', thai);
    expect(said()).toContain('“เมื่อโปรแกรมเริ่ม”');
    expect(said()).not.toMatch(/[a-z]/);
  });

  it('says what the hub lacks in Thai, the device in the sentence too', () => {
    setPageTexts('th', thai);
    const what = sentenceText('the robot “{robot}” (its {side} wheel)', {
      robot: 'Claw',
      side: sentenceText('right'),
    });
    const [warning] = hardwareWarnings(
      [{ port: 'A', device: 'Motor', blockId: null, tabId: 'main', what }],
      { A: null },
    );
    expect(warning!.message).toMatch(THAI);
    expect(warning!.message.replace(/“Claw”|พอร์ต A|\bA\b/g, '')).not.toMatch(/[A-Za-z]/);
  });

  it('leaves the blocks’ own words English', () => {
    setPageTexts('th', thai);
    expect(blockText('when the program starts')).toBe('when the program starts');
  });

  it('quotes no block in Thai: each quoted block has its English (./texts/th-quotes.json)', () => {
    setPageTexts('th', thai);
    const all = sentences();
    expect(all.length).toBeGreaterThan(200);
    const said = all.map((english) => sentenceText(english));
    expect(said.filter((each) => quotes(each).some((quote) => THAI.test(quote)))).toEqual([]);
  });
});

describe('what is said about a program, on a Spanish page (ADR 0061)', () => {
  const said = () => generateSaved([{ name: 'main', workspace: LOOSE }], null).loose[0]!.message;

  it('is Spanish, and names the block as it reads: English first, Spanish once translated', async () => {
    setPageTexts('es', spanish);
    const first = said();
    expect(quotes(first)).toContain('when the program starts');
    applyBlockLanguage(await loadBlockLanguage('es'));
    setPageTexts('es', spanish);
    const then = said();
    expect(quotes(then)).toContain('cuando empieza el programa');
    // The same sentence, but for what the blocks are called.
    const around = (text: string) => text.replace(/“[^“”]*”/g, '“”');
    expect(around(then)).toBe(around(first));
    setPageTexts('es', null);
    applyBlockLanguage(ENGLISH_BLOCKS);
    expect(around(first)).not.toBe(around(said()));
  });

  it('has every sentence in Spanish, and quotes no block in Spanish while the blocks are English', () => {
    setPageTexts('es', spanish);
    const all = sentences();
    expect(all.filter((english) => !spanish.words[english])).toEqual([]);
    const own = new Set(Object.values(spanish.words));
    const left = all
      .flatMap((english) => quotes(sentenceText(english)))
      .filter((quote) => own.has(quote) && !(quote in spanish.words));
    expect(left).toEqual([]);
  });
});
