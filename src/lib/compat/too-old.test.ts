import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TOO_OLD_SCRIPT } from './too-old';

const NOTE = readFileSync('public/too-old.js', 'utf8');

/** What the head script fetches in a browser that has, or lacks, what the site needs. */
function fetched(has: { hasOwn?: boolean; structuredClone?: boolean }): string[] {
  const added: { src?: string }[] = [];
  const page = {
    createElement: () => ({}),
    head: { appendChild: (made: { src?: string }) => void added.push(made) },
  };
  const fakeObject = has.hasOwn === false ? {} : { hasOwn: () => true };
  const fakeWindow = has.structuredClone === false ? {} : { structuredClone: () => {} };
  // The script is the string the root layout puts in <head>: run it, as the browser does.
  new Function('Object', 'window', 'document', TOO_OLD_SCRIPT)(fakeObject, fakeWindow, page);
  return added.map(({ src }) => src ?? '');
}

/** The note public/too-old.js puts on a page in `lang`, its body there already or still to come. */
function note(lang: string, bodyThere: boolean): string[] {
  const notes: string[] = [];
  const body = {
    appendChild: (made: { textContent: string }) => void notes.push(made.textContent),
  };
  const ready: (() => void)[] = [];
  const page = {
    documentElement: { lang },
    body: bodyThere ? body : null,
    createElement: () => ({ id: '', textContent: '', setAttribute: () => {} }),
    addEventListener: (_: string, run: () => void) => void ready.push(run),
  };
  new Function('document', NOTE)(page);
  page.body = body;
  for (const run of ready) run();
  return notes;
}

describe('a browser too old for the site', () => {
  it('fetches the note only where something every page needs is missing', () => {
    expect(fetched({})).toEqual([]);
    expect(fetched({ hasOwn: false })).toEqual(['/too-old.js']);
    expect(fetched({ structuredClone: false })).toEqual(['/too-old.js']);
  });

  it('says so once, in the language shown', () => {
    for (const there of [true, false]) {
      expect(note('en', there)).toEqual([expect.stringContaining('too old for MatPilot')]);
      expect(note('th', there)).toEqual([expect.stringContaining('เก่าเกินไปสำหรับ MatPilot')]);
      expect(note('es', there)).toEqual([
        expect.stringContaining('demasiado antiguo para MatPilot'),
      ]);
      expect(note('fr', there)).toEqual(note('en', there));
    }
  });

  it('is written in words the oldest browsers can read', () => {
    const code = NOTE.replace(/^\/\*[\s\S]*?\*\//, '');
    for (const script of [TOO_OLD_SCRIPT, code]) {
      expect(script).not.toMatch(/=>|`|\blet\b|\bconst\b|\?\.|\?\?|\.\.\./);
    }
    expect(TOO_OLD_SCRIPT).not.toContain('<');
  });
});
