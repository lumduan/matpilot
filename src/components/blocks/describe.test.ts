/**
 * What the Load dialog says once a program file is open (./describe.ts): who saved it and when,
 * as far as the file says, in English and Thai. A file saved without a name (a program saved
 * before a name was set in GitHub's settings, or Learn's hand-over, ../../lib/learn/to-blocks.ts)
 * has a time but an empty `savedBy`: its time must not be read as a name.
 */
import { describe, expect, it } from 'vitest';
import { MAIN_TAB_NAME, parseProgramFile, serializeProgramFile } from '@/lib/blocks/program-file';
import { describeSavedAt, openedSaid, sayIn } from './describe';

const AT = '2026-12-16T14:18:35.316Z';

/** A program file as the page writes it, read back as the Load dialog reads it. */
function opened(savedBy: string, savedAt: string) {
  const text = serializeProgramFile({
    name: 'ep1-1 Measure',
    tabs: [{ name: MAIN_TAB_NAME, workspace: {} }],
    savedBy,
    savedAt,
    robot: null,
    python: [],
  });
  const file = parseProgramFile(text, 'ignored');
  if (!file.ok) throw new Error(file.message);
  return file;
}

const say = (file: ReturnType<typeof opened>, fromGitHub: boolean) => ({
  en: sayIn('en', openedSaid(file, fromGitHub)),
  th: sayIn('th', openedSaid(file, fromGitHub)),
});

describe('openedSaid', () => {
  it('names only the time when the file has no name', () => {
    for (const fromGitHub of [false, true]) {
      const { en, th } = say(opened('', AT), fromGitHub);
      expect(en).not.toContain('saved by');
      expect(en).toMatch(/\(saved on [^)]*\d[^)]*\)\. Press Undo/);
      expect(th).not.toContain('บันทึกโดย');
      expect(th).toMatch(/\(บันทึกเมื่อ [^)]*\d[^)]*\) กดเลิกทำ/);
      expect(en.includes('from GitHub')).toBe(fromGitHub);
    }
    const when = describeSavedAt(AT);
    expect(when).toMatch(/\d/);
    expect(say(opened('', AT), false).en).toBe(
      `Opened “ep1-1 Measure” (saved on ${when}). Press Undo to go back to the blocks you had.`,
    );
    expect(say(opened('  ', AT), true).th).toBe(
      `เปิด “ep1-1 Measure” จาก GitHub แล้ว (บันทึกเมื่อ ${when}) กดเลิกทำเพื่อกลับไปใช้บล็อกที่มีก่อนหน้านี้`,
    );
  });

  it('names who saved it, and when, as before', () => {
    const file = opened('Ploy', AT);
    const { en, th } = say(file, false);
    expect(en).toMatch(/^Opened “ep1-1 Measure” \(saved by Ploy, [^)]*\d[^)]*\)\. Press Undo/);
    expect(th).toMatch(/^เปิด “ep1-1 Measure” แล้ว \(บันทึกโดย Ploy, [^)]*\d[^)]*\) กดเลิกทำ/);
    expect(say(file, true).en).toMatch(/^Opened “ep1-1 Measure” from GitHub \(saved by Ploy, /);
  });

  it('names who saved it when the file has no time', () => {
    const { en, th } = say(opened('Ploy', ''), false);
    expect(en).toBe(
      'Opened “ep1-1 Measure” (saved by Ploy). Press Undo to go back to the blocks you had.',
    );
    expect(th).toContain('(บันทึกโดย Ploy)');
  });

  it('has no parenthesis when the file names neither', () => {
    for (const savedAt of ['', 'not a time']) {
      for (const fromGitHub of [false, true]) {
        const { en, th } = say(opened('', savedAt), fromGitHub);
        expect(en).not.toContain('(');
        expect(th).not.toContain('(');
      }
    }
    expect(say(opened('', ''), false).en).toBe(
      'Opened “ep1-1 Measure”. Press Undo to go back to the blocks you had.',
    );
  });
});
