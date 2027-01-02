import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTENT_TYPES } from './files';

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
const source = read('scripts/school/serve.py');

/** A `NAME = {…}` table of texts in serve.py. */
function table(name: string): Record<string, string> {
  const body = new RegExp(`^${name} = \\{\\n([^}]*)^\\}`, 'm').exec(source)?.[1];
  if (body === undefined) throw new Error(`serve.py has no ${name}`);
  return JSON.parse(`{${body.trim().replace(/,$/, '')}}`) as Record<string, string>;
}

// scripts/school/serve.py gives the built site to a room (ADR 0057). With nosniff, a browser does
// not run a script that comes with another type, so its list must be the site's own.
describe('the copy for a school', () => {
  it('sends each file with the type the site sends it with', () => {
    const { mp4, vtt, ...types } = table('TYPES');
    expect(types).toEqual(CONTENT_TYPES);
    // The lesson clips' (docker/nginx.conf), which the offline copy leaves out.
    expect(mp4).toBe('video/mp4');
    expect(vtt).toMatch(/^text\/vtt/);
  });
});

/** The jobs of .github/workflows/ci.yml: what each waits for, and its lines. */
function jobs() {
  const [, body = ''] = read('.github/workflows/ci.yml').split(/^jobs:\n/m);
  return new Map(
    body.split(/^ {2}(?=[a-z]+:$)/m).flatMap((job) => {
      const name = /^([a-z]+):\n/.exec(job)?.[1];
      const needs = /^ {4}needs: \[?([^\]\n]*)/m.exec(job)?.[1]?.split(', ') ?? [];
      return name === undefined ? [] : [[name, { needs, lines: job }] as const];
    }),
  );
}

describe('the copy for a school with Windows, which needs python.org', () => {
  it('is checked before a merge, and a deploy never waits for it', () => {
    const all = jobs();
    const waitsFor = (name: string): string[] =>
      (all.get(name)?.needs ?? []).flatMap((each) => [each, ...waitsFor(each)]);
    const asking = [...all].filter(([, { lines }]) => lines.includes(' --windows '));
    expect(asking.map(([name]) => name)).toEqual(['windows']);
    expect(waitsFor('all')).toContain('windows');
    expect(waitsFor('deploy')).toContain('ci');
    expect(waitsFor('deploy')).not.toContain('windows');
  });
});
