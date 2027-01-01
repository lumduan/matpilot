import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTENT_TYPES } from './files';

const source = readFileSync(new URL('../../../scripts/school/serve.py', import.meta.url), 'utf8');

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
