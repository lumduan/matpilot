import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HEADER_CONTENT_SECURITY_POLICY } from '../csp';
import { HEADERS_PATH } from '../offline/files';
import {
  DEV_SITE_HOST,
  HEADERS_FILE,
  headersProblems,
  LDRAW_TEXT_PATHS,
  LDRAW_TEXT_TYPE,
  nginxHeaders,
  PAGES_CACHE,
  pagesHeaders,
  STATIC_CACHE,
} from './headers';

const security = readFileSync('docker/security-headers.conf', 'utf8');
const nginx = readFileSync('docker/nginx.conf', 'utf8');
const text = pagesHeaders(security);

/** The headers a path gets, as Pages works them out: every matching rule's, in order. */
function headersFor(path: string): Map<string, string> {
  const got = new Map<string, string>();
  let matches = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('https://')) {
      // A rule for another host (the dev site's address): not this site's paths.
      matches = false;
    } else if (line.startsWith('/')) {
      const pattern = line.endsWith('*') ? line.slice(0, -1) : line;
      matches = line.endsWith('*') ? path.startsWith(pattern) : path === line;
    } else if (matches && line.startsWith('  ! ')) {
      got.delete(line.slice(4));
    } else if (matches && line.startsWith('  ')) {
      const at = line.indexOf(': ');
      const name = line.slice(2, at);
      const value = line.slice(at + 2);
      const before = got.get(name);
      got.set(name, before ? `${before}, ${value}` : value);
    }
  }
  return got;
}

describe('the headers Cloudflare Pages sends (ADR 0032 D3)', () => {
  it('sends the same Content-Security-Policy as the preview image, frame-ancestors too', () => {
    expect(headersFor('/learn').get('Content-Security-Policy')).toBe(
      HEADER_CONTENT_SECURITY_POLICY,
    );
  });

  it('sends every header nginx sends, on pages and on Next’s files', () => {
    const sent = nginxHeaders(security);
    expect(sent.map(([name]) => name)).toEqual(
      expect.arrayContaining([
        'Content-Security-Policy',
        'X-Content-Type-Options',
        'X-Frame-Options',
        'Referrer-Policy',
        'Permissions-Policy',
        'Cross-Origin-Opener-Policy',
      ]),
    );
    for (const path of ['/', '/learn/moves-1', '/vendor/rapier/rapier.js', '/_next/static/a.js']) {
      const got = headersFor(path);
      for (const [name, value] of sent) expect(got.get(name)).toBe(value);
    }
  });

  it('caches as nginx does: pages never without asking, Next’s hashed files for a year', () => {
    expect(nginxHeaders(nginx)).toEqual(
      expect.arrayContaining([
        ['Cache-Control', PAGES_CACHE],
        ['Cache-Control', STATIC_CACHE],
      ]),
    );
    expect(headersFor('/learn').get('Cache-Control')).toBe(PAGES_CACHE);
    expect(headersFor('/sw.js').get('Cache-Control')).toBe(PAGES_CACHE);
    expect(headersFor('/_next/static/chunks/a.js').get('Cache-Control')).toBe(STATIC_CACHE);
    // The lesson clips (ADR 0030) keep their names when a clip is made again: asked about each time,
    // as nginx's location /lessons/ sends them.
    expect(headersFor('/lessons/u01-moves.mp4').get('Cache-Control')).toBe(PAGES_CACHE);
  });

  it('sends the LDraw part files as text, so they go out compressed, with every other header', () => {
    for (const path of ['/vendor/ldraw/library/p/stud.dat', '/vendor/ldraw/LDConfig.ldr']) {
      const got = headersFor(path);
      expect(got.get('Content-Type')).toBe('text/plain; charset=utf-8');
      expect(got.get('X-Content-Type-Options')).toBe('nosniff');
      expect(got.get('Cache-Control')).toBe(PAGES_CACHE);
      for (const [name, value] of nginxHeaders(security)) expect(got.get(name)).toBe(value);
    }
    // Every other file's type is the host's own: the robots' models stay downloads.
    for (const path of ['/', '/vendor/learn/claw-bot.ldr', '/vendor/ldraw/shapes.json']) {
      expect(headersFor(path).has('Content-Type')).toBe(false);
    }
    // nginx sends the same type for the same files.
    const place = /location ~ (\S+) \{[^}]*types \{ \}\s*default_type "([^"]+)";/.exec(nginx);
    expect(place?.[2]).toBe(LDRAW_TEXT_TYPE);
    for (const path of LDRAW_TEXT_PATHS) expect(path).toMatch(new RegExp(place![1]!));
    expect('/vendor/learn/claw-bot.ldr').not.toMatch(new RegExp(place![1]!));
  });

  it('keeps to Pages’ limits', () => {
    expect(headersProblems(text)).toEqual([]);
    expect(headersProblems(`/*\n  X: ${'a'.repeat(2001)}\n`)).toHaveLength(1);
  });

  it('keeps the dev site’s own address out of search results, and only it', () => {
    const lines = text.split('\n');
    const at = lines.indexOf(`https://${DEV_SITE_HOST}/*`);
    expect(DEV_SITE_HOST).toBe('dev.matpilot.org');
    expect(at).toBeGreaterThan(0);
    expect(lines[at + 1]).toBe('  X-Robots-Tag: noindex');
    // matpilot.org's own paths get no such header: the site stays in search results.
    expect(headersFor('/').has('X-Robots-Tag')).toBe(false);
    expect(headersFor('/_next/static/x.js').has('X-Robots-Tag')).toBe(false);
    // A rule written as a whole address counts against Pages' limit like a path's.
    expect(headersProblems(`${'https://a.example/*\n  X: y\n'.repeat(101)}`)).toHaveLength(1);
  });

  it('is left out of the offline copy, which Pages would not serve it to', () => {
    expect(HEADERS_PATH).toBe(`/${HEADERS_FILE}`);
  });

  it('refuses a headers file without the policy', () => {
    expect(() => pagesHeaders('add_header X-Frame-Options "DENY" always;')).toThrow();
  });
});
