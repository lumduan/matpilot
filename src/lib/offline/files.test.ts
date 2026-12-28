import { describe, expect, it } from 'vitest';
import {
  contentTypeOf,
  COPY_CACHE_PREFIX,
  COPY_SETTINGS_CACHE,
  fileFor,
  HEADERS_PATH,
  isCopyCache,
  isLessonFile,
  isOfflineList,
  keepsOffline,
  LESSONS_FOLDER,
  LIST_PATH,
  listText,
  sizeText,
  WORKER_PATH,
  type OfflineFile,
  type OfflineHeader,
} from './files';

const PATHS = new Set([
  '/index.html',
  '/blocks.html',
  '/learn/first-moves-1.html',
  '/robot/__next.robot.txt',
  '/docs/index.html',
  '/404.html',
  '/vendor/ldraw/library/parts/45601.dat',
  '/a b.png',
]);

describe('fileFor (the server: try_files $uri $uri.html $uri/)', () => {
  it('finds a page by its address, as the server does', () => {
    expect(fileFor('/', PATHS)).toBe('/index.html');
    expect(fileFor('/blocks', PATHS)).toBe('/blocks.html');
    expect(fileFor('/learn/first-moves-1', PATHS)).toBe('/learn/first-moves-1.html');
    expect(fileFor('/docs', PATHS)).toBe('/docs/index.html');
    expect(fileFor('/docs/', PATHS)).toBe('/docs/index.html');
  });

  it('finds a file by its path, its name percent-encoded or not', () => {
    expect(fileFor('/vendor/ldraw/library/parts/45601.dat', PATHS)).toBe(
      '/vendor/ldraw/library/parts/45601.dat',
    );
    expect(fileFor('/robot/__next.robot.txt', PATHS)).toBe('/robot/__next.robot.txt');
    expect(fileFor('/a%20b.png', PATHS)).toBe('/a b.png');
  });

  it('finds nothing for an address the site does not have, or a broken one', () => {
    expect(fileFor('/nowhere', PATHS)).toBeNull();
    expect(fileFor('/%E0%A4%A', PATHS)).toBeNull();
    expect(fileFor('/docs/../blocks', PATHS)).toBeNull();
  });
});

describe('the offline copy’s caches (ADR 0024 D9)', () => {
  it('are every build’s files, never the setting nor any other of the site’s caches', () => {
    expect(isCopyCache(`${COPY_CACHE_PREFIX}0123456789abcdef`)).toBe(true);
    expect(isCopyCache(COPY_SETTINGS_CACHE)).toBe(false);
    // The lesson clips a person chose to keep (ADR 0030 D8, src/lib/learn/lessons/saved.ts).
    expect(isCopyCache('matpilot-lessons')).toBe(false);
    expect(isCopyCache('matpilot-files')).toBe(false);
  });
});

describe('the list', () => {
  it('keeps every file but the list, the worker, source maps and hidden files', () => {
    expect(keepsOffline('/index.html')).toBe(true);
    expect(keepsOffline('/__next.!KHNpdGUp.__PAGE__.txt')).toBe(true);
    expect(keepsOffline(LIST_PATH)).toBe(false);
    expect(keepsOffline(WORKER_PATH)).toBe(false);
    expect(keepsOffline(HEADERS_PATH)).toBe(false);
    expect(keepsOffline('/_next/static/chunks/a.js.map')).toBe(false);
    expect(keepsOffline('/vendor/.DS_Store')).toBe(false);
  });

  it('leaves the lesson clips out, but keeps their pictures on the map (ADR 0030)', () => {
    expect(keepsOffline('/lessons/u01-moves.th.mp4')).toBe(false);
    expect(keepsOffline('/lessons/u01-moves.th.vtt')).toBe(false);
    expect(keepsOffline('/lesson-thumbs/u01-moves.webp')).toBe(true);
    expect(isLessonFile(`${LESSONS_FOLDER}u00-build.en.mp4`)).toBe(true);
    expect(isLessonFile('/learn/moves-1')).toBe(false);
  });

  it("leaves a shared link's pictures out: only the site it is shared on asks for them", () => {
    expect(keepsOffline('/og-image.png')).toBe(false);
    expect(keepsOffline('/share/lane-keeping.jpg')).toBe(false);
    expect(keepsOffline('/learn-thumbs/lane-1.webp')).toBe(true);
  });

  it('hashes the same text whatever order the files come in', () => {
    const a: OfflineFile = ['/b.html', 'bb', 2];
    const b: OfflineFile = ['/a.html', 'aa', 1];
    const c: OfflineHeader = ['X-Frame-Options', 'DENY'];
    const d: OfflineHeader = ['Referrer-Policy', 'no-referrer'];
    const text = listText({ files: [a, b], headers: [c, d] });
    expect(text).toBe(
      '/a.html aa 1\n/b.html bb 2\nReferrer-Policy: no-referrer\nX-Frame-Options: DENY\n',
    );
    expect(listText({ files: [b, a], headers: [d, c] })).toBe(text);
  });

  it('reads a list and refuses anything else', () => {
    const hash = '0123456789abcdef0123456789abcdef';
    const list = {
      version: 'v1',
      built: '2026-12-06T12:00:00Z',
      bytes: 1,
      headers: [['X-Frame-Options', 'DENY']],
      files: [['/a', hash, 1]],
    };
    expect(isOfflineList(list)).toBe(true);
    expect(isOfflineList({ ...list, files: [['a', hash, 1]] })).toBe(false);
    expect(isOfflineList({ ...list, files: [['/a', hash]] })).toBe(false);
    expect(isOfflineList({ ...list, files: [['/a', 'not a hash', 1]] })).toBe(false);
    expect(isOfflineList({ ...list, files: [[`/a ${hash} 1\n/b`, hash, 1]] })).toBe(false);
    expect(isOfflineList({ ...list, headers: undefined })).toBe(false);
    expect(isOfflineList({ ...list, headers: [['X-A', 'one\ntwo']] })).toBe(false);
    expect(isOfflineList({ ...list, headers: [['/a', 'one']] })).toBe(false);
    expect(isOfflineList({ ...list, version: 1 })).toBe(false);
    expect(isOfflineList(null)).toBe(false);
  });

  it('answers each file with the type its name says', () => {
    expect(contentTypeOf('/learn/moves-1.html')).toBe('text/html; charset=utf-8');
    expect(contentTypeOf('/_next/static/chunks/a.b.js')).toBe('text/javascript; charset=utf-8');
    expect(contentTypeOf('/vendor/pdfjs/pdf.worker.min.mjs')).toMatch(/^text\/javascript/);
    expect(contentTypeOf('/vendor/micropython/micropython.wasm')).toBe('application/wasm');
    expect(contentTypeOf('/manifest.webmanifest')).toBe('application/manifest+json');
    expect(contentTypeOf('/vendor/rapier/LICENSE')).toBe('text/plain; charset=utf-8');
    expect(contentTypeOf('/a.folder/file.dat')).toBe('application/octet-stream');
    expect(contentTypeOf('/a.constructor')).toBe('application/octet-stream');
  });

  it('says a size as a person reads it', () => {
    expect(sizeText(31_971_302)).toBe('32.0 MB');
    expect(sizeText(215_948)).toBe('216 KB');
    expect(sizeText(12)).toBe('12 bytes');
  });
});
