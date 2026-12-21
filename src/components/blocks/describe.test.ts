/**
 * What the Load dialog says once a program file is open (./describe.ts): who saved it and when,
 * as far as the file says, in English and Thai, the time written in the language shown, not the
 * browser's (2026-12-21), as is GitHub's time to try again. A file saved without a name (a
 * program saved before a name was set in GitHub's settings, or Learn's hand-over,
 * ../../lib/learn/to-blocks.ts) has a time but an empty `savedBy`: its time must not be read as a
 * name.
 */
import { describe, expect, it } from 'vitest';
import { MAIN_TAB_NAME, parseProgramFile, serializeProgramFile } from '@/lib/blocks/program-file';
import { GitHubError } from '@/lib/github/client';
import { describeGitHubError, describeSavedAt, openedSaid, sayIn } from './describe';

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
  en: sayIn('en', openedSaid(file, fromGitHub, 'en')),
  th: sayIn('th', openedSaid(file, fromGitHub, 'th')),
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
    const when = { en: describeSavedAt(AT, 'en'), th: describeSavedAt(AT, 'th') };
    expect(when.en).toMatch(/\d/);
    expect(say(opened('', AT), false).en).toBe(
      `Opened “ep1-1 Measure” (saved on ${when.en}). Press Undo to go back to the blocks you had.`,
    );
    expect(say(opened('  ', AT), true).th).toBe(
      `เปิด “ep1-1 Measure” จาก GitHub แล้ว (บันทึกเมื่อ ${when.th}) กดเลิกทำเพื่อกลับไปใช้บล็อกที่มีก่อนหน้านี้`,
    );
  });

  it('writes the time in the language shown, not the browser’s, in the browser’s time zone', () => {
    // A Thai page in an English browser said "Dec 16, 02:18 PM" inside a Thai sentence.
    const local = new Date(AT);
    const clock = `${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}`;
    const en = describeSavedAt(AT, 'en');
    const th = describeSavedAt(AT, 'th');
    expect(en).toBe(`${local.getDate()} Dec, ${clock}`);
    expect(th).toBe(`${local.getDate()} ธ.ค. ${clock}`);
    for (const each of [en, th]) expect(each).not.toMatch(/AM|PM|น\./);
    expect(th).not.toContain('Dec');
    // Every place the Load dialog's message names the time.
    expect(say(opened('Ploy', AT), false).th).toContain(`(บันทึกโดย Ploy, ${th})`);
    expect(say(opened('Ploy', AT), true).en).toContain(`(saved by Ploy, ${en})`);
    expect(say(opened('', AT), false).th).toContain(`(บันทึกเมื่อ ${th})`);
    expect(say(opened('', AT), false).en).toContain(`(saved on ${en})`);
    for (const savedAt of ['', 'not a time']) {
      expect(describeSavedAt(savedAt, 'en')).toBe('');
      expect(describeSavedAt(savedAt, 'th')).toBe('');
    }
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

describe('describeGitHubError', () => {
  it('writes when GitHub allows requests again in the language shown', () => {
    const local = new Date(AT);
    const clock = `${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}`;
    const error = new GitHubError('rate-limit', { key: 'github.rateNoToken' }, 403, local);
    const en = describeGitHubError(error, 'en');
    const th = describeGitHubError(error, 'th');
    expect(en).toContain(`(GitHub allows it again at ${clock}.)`);
    expect(th).toContain(`(GitHub ให้ใช้ได้อีกตอน ${clock})`);
    for (const each of [en, th]) expect(each).not.toMatch(/AM|PM|น\./);
  });
});
