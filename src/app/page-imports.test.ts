/**
 * What a page loads before anything is pressed (the 2026-12-14 review, P2). A module a page
 * imports, and everything that module imports, is in the scripts the page loads first; a module
 * reached only through `import()` loads when it is asked for. So:
 *
 * - no page reaches Blockly (645 KB) or three.js by a static import: the block editor
 *   (src/lib/blocks/editor.ts) and the 3D views (src/lib/ldraw/view3d.ts) load them on demand.
 *   Until 2026-12-15 the Learn map, the Mats page and every Learn level page reached Blockly
 *   through four block-type names (now src/lib/blocks/names.ts), and the English-first flash on
 *   a slow laptop (U7) lasted as long as Blockly took to load;
 * - no page loads the site's words in another language than English, 72 KB of Thai: they come
 *   when the language is shown (src/lib/i18n/tables.ts);
 * - no page loads the Learn course's 180 levels or the projects', with their solutions and hints:
 *   the Blocks and Mats pages need none of them (src/lib/learn/from-learn.ts), the Learn pages read
 *   their cards (src/lib/learn/cards.ts), and a level's page gets its own level when it is built;
 * - the Videos page's programs are files, fetched when one is opened (ADR 0044 D4);
 * - the simulation's Web Worker, a new one for every run, does not load the words of the site
 *   (570 KB in two languages): what it says, it says as a key (src/lib/i18n/phrase-key.ts).
 *
 * The walk reads the source as the bundler does, by its value imports: `import type` and
 * `export type` leave nothing in a bundle.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..');
const APP = __dirname;

const STATEMENT =
  /^\s*(import|export)\b([^;'"]*?)\bfrom\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm;

/** The modules a file imports for their values: a path in src/, or a package's name. */
function valueImports(file: string): string[] {
  const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const found: string[] = [];
  for (const match of text.matchAll(STATEMENT)) {
    const [, kind, what = '', from, bare] = match;
    if (bare) {
      found.push(resolve(bare, file));
      continue;
    }
    const names = what.trim();
    if (/^type\b/.test(names)) continue;
    const braces = /^\{([\s\S]*)\}$/.exec(names);
    const listed = braces?.[1]
      ?.split(',')
      .map((name) => name.trim())
      .filter(Boolean);
    if (listed?.length && listed.every((name) => name.startsWith('type '))) continue;
    if (kind === 'export' && !names) continue;
    found.push(resolve(from!, file));
  }
  return found;
}

function resolve(spec: string, from: string): string {
  const base = spec.startsWith('@/')
    ? join(SRC, spec.slice(2))
    : spec.startsWith('.')
      ? join(dirname(from), spec)
      : null;
  if (base === null) return spec;
  for (const file of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
    if (existsSync(file) && statSync(file).isFile()) return file;
  }
  throw new Error(`${relative(SRC, from)}: cannot find ${spec}`);
}

/** Every module a file reaches by static imports, each with the chain that reaches it. */
function reach(entry: string): Map<string, string[]> {
  const chains = new Map<string, string[]>([[entry, [entry]]]);
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.shift()!;
    if (!/\.tsx?$/.test(file)) continue;
    for (const next of valueImports(file)) {
      if (chains.has(next)) continue;
      chains.set(next, [...chains.get(file)!, next]);
      if (next.startsWith(SRC)) queue.push(next);
    }
  }
  return chains;
}

/** The chains from `entry` to anything `banned` says yes to, written out for a failure. */
function reached(entry: string, banned: (module: string) => boolean): string[] {
  return [...reach(entry)]
    .filter(([module]) => banned(module))
    .map(([, chain]) => chain.map((file) => relative(SRC, file)).join(' -> '));
}

const pages = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return /^(page|layout|not-found)\.tsx$/.test(name) ? [path] : [];
  });

const isPackage = (name: string) => (module: string) =>
  module === name || module.startsWith(`${name}/`);

const page = (path: string) => join(APP, path);

describe('what a page loads before anything is pressed (the 2026-12-14 review, P2)', () => {
  const all = pages(APP);

  it('finds the pages', () => {
    expect(all.map((file) => relative(APP, file))).toEqual(
      expect.arrayContaining([
        'layout.tsx',
        '(studio)/learn/page.tsx',
        '(studio)/learn/[level]/page.tsx',
        '(studio)/mats/page.tsx',
        '(studio)/blocks/page.tsx',
        '(site)/page.tsx',
      ]),
    );
  });

  it.each(all.map((file) => [relative(APP, file), file]))(
    '%s reaches neither Blockly nor three.js by a static import',
    (_name, file) => {
      expect(reached(file, isPackage('blockly'))).toEqual([]);
      expect(reached(file, isPackage('three'))).toEqual([]);
    },
  );

  it.each(all.map((file) => [relative(APP, file), file]))(
    '%s loads the site’s words in English only (src/lib/i18n/tables.ts)',
    (_name, file) => {
      const i18n = join(SRC, 'lib', 'i18n');
      const others = new Set([
        join(i18n, 'thai.ts'),
        join(i18n, 'th.ts'),
        join(i18n, 'th-english-blocks.ts'),
        join(SRC, 'lib', 'blocks', 'texts', 'th-quotes.json'),
        join(i18n, 'spanish.ts'),
        join(i18n, 'es.ts'),
        join(i18n, 'es-english-blocks.ts'),
        join(SRC, 'lib', 'blocks', 'texts', 'es-quotes.json'),
      ]);
      expect(reached(file, (module) => others.has(module))).toEqual([]);
    },
  );

  it('a language loads its own words and no other language’s', () => {
    const i18n = join(SRC, 'lib', 'i18n');
    const texts = join(SRC, 'lib', 'learn', 'texts');
    const docs = join(SRC, 'components', 'docs');
    const parts = (locale: string, other: string) =>
      [
        join(i18n, locale === 'th' ? 'thai.ts' : 'spanish.ts'),
        join(texts, `${locale}.ts`),
        join(docs, locale, 'every-block-texts.ts'),
      ].flatMap((entry) =>
        reached(
          entry,
          (module) =>
            [
              join(i18n, `${other}.ts`),
              join(texts, `${other}.ts`),
              join(docs, other, 'every-block.json'),
            ].includes(module) || module.startsWith(join(texts, other, '/')),
        ),
      );
    expect(parts('es', 'th')).toEqual([]);
    expect(parts('th', 'es')).toEqual([]);
  });

  it.each(['(studio)/blocks/page.tsx', '(site)/page.tsx', '(studio)/learn/page.tsx'])(
    '%s does not load the videos’ list (ADR 0044): only which episodes are out',
    (path) => {
      const list = join(SRC, 'lib', 'video-programs', 'list.ts');
      expect(reached(page(path), (module) => module === list)).toEqual([]);
    },
  );

  it('the Blocks page does not load what reads a made level (ADR 0042): 29 KB it has no use for', () => {
    const level = [
      join(SRC, 'lib', 'learn', 'own-file.ts'),
      join(SRC, 'lib', 'share', 'level-link.ts'),
    ];
    const chains = reached(page('(studio)/blocks/page.tsx'), (module) => level.includes(module));
    expect(chains).toEqual([]);
  });

  it('what makes a picture of a program comes when its button is pressed (ADR 0042 D18)', () => {
    const makers = [
      join(SRC, 'lib', 'blocks', 'picture.ts'),
      join(SRC, 'lib', 'share', 'picture.ts'),
      join(SRC, 'lib', 'share', 'picture-draw.ts'),
    ];
    for (const entry of [
      page('(studio)/blocks/page.tsx'),
      join(SRC, 'lib', 'blocks', 'editor.ts'),
    ]) {
      expect(reached(entry, (module) => makers.includes(module))).toEqual([]);
    }
  });

  it('the simulation’s worker loads no words of the site', () => {
    const worker = join(SRC, 'lib', 'sim', 'sim.worker.ts');
    const words = ['en.ts', 'th.ts', 'words.ts'].map((name) => join(SRC, 'lib', 'i18n', name));
    expect(reached(worker, (module) => words.includes(module))).toEqual([]);
  });

  // A page or layout is made when the site is built: what it reads itself stays there. What a page
  // brings to the browser starts at a component that says 'use client'.
  const client = (file: string) =>
    [...reach(file).keys()].filter(
      (module) => /\.tsx?$/.test(module) && /^\s*'use client'/.test(readFileSync(module, 'utf8')),
    );
  const course = join(SRC, 'lib', 'learn', 'course.ts');
  const projects = join(SRC, 'lib', 'learn', 'projects.ts');
  const units = join(SRC, 'lib', 'learn', 'units');
  // What the early units' mats are made of: a depot, a flag, the mat's size. No level.
  const pieces = join(units, 'town.ts');

  it.each(all.map((file) => [relative(APP, file), file]))(
    '%s brings no level but its own to the browser: not the course, nor its projects (ADR 0033)',
    (_name, file) => {
      const chains = client(file).flatMap((entry) =>
        reached(
          entry,
          (module) =>
            module === course ||
            module === projects ||
            (module.startsWith(units) && module !== pieces) ||
            module.startsWith(join(SRC, 'lib', 'learn', 'projects')),
        ),
      );
      expect([...new Set(chains)]).toEqual([]);
    },
  );

  it('sees a chain when there is one (a level’s page reads the course as it is built)', () => {
    expect(client(page('(studio)/learn/[level]/page.tsx'))).toContain(
      join(SRC, 'components', 'learn', 'LevelPage.tsx'),
    );
    expect(reached(page('(studio)/learn/[level]/page.tsx'), (m) => m === course)).not.toEqual([]);
  });
});
