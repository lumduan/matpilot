#!/usr/bin/env node
// Post-build guard for the static export (see docs/adr/0002-static-export-no-server-features.md).
//
// Fails (exit code 1) when:
//   1. out/index.html was not produced, or
//   2. any exported HTML or CSS file loads a resource from another origin
//      (MatPilot must make zero runtime requests to third-party origins), or
//   3. the self-hosted compiler binary (out/vendor/mpy-cross-v6.wasm, ADR 0006), Blockly's
//      self-hosted media (out/vendor/blockly-media/, ADR 0008), pdf.js's worker
//      (out/vendor/pdfjs/, ADR 0016), MicroPython (out/vendor/micropython/, ADR 0016), Rapier
//      (out/vendor/rapier/, ADR 0020) or the LDraw parts' sizes and shapes with their licence
//      (out/vendor/ldraw/, ADR 0017) is missing, or one of the examples that the Robots and Mats
//      pages' "Try an example" adds (out/vendor/learn/claw-bot.ldr, out/vendor/examples/
//      harbour-town.pdf) is missing, or a Learn robot's model in out/vendor/learn/ has no pack of
//      its own beside it (scripts/robot-packs.mjs, src/lib/learn/robot-pack.ts),
//      or
//   4. an exported page lacks the Content-Security-Policy meta tag, or its policy allows any
//      origin but the page's own. The exceptions are in connect-src: https://api.github.com, for
//      Save and Load on GitHub (docs/adr/0011-save-load-github.md), and the AI helper's providers
//      (docs/adr/0015-ai-helper.md; the same list as src/lib/ai/providers.ts, which a unit test
//      checks); and blob: in media-src, the page's own lesson clips held in memory
//      (docs/adr/0030-lesson-videos.md), which is no other origin, or
//   5. a page's connect-src lacks one of those origins, so the feature would fail in the browser,
//      or
//   6. a page's CSP lacks object-src 'none', base-uri 'self' or form-action 'none' (base-uri and
//      form-action do not fall back to default-src), or a page has a <meta http-equiv="refresh">
//      (a security review, 2026-12-04), or
//   7. the offline copy is wrong (docs/adr/0024-offline-app.md): out/offline-files.json must list
//      every file of out/ but itself and the service worker, each with its size and hash, and
//      every security header of docker/security-headers.conf, under the version that is the hash
//      of both; out/sw.js must be built for that version and
//      name no other origin; the web app manifest must open the site's root, standalone, with
//      icons that exist at the sizes it gives, or
//   8. out/_headers, the headers Cloudflare Pages sends (docs/adr/0032-cloudflare-pages.md D3), is
//      missing, is not what scripts/pages-headers.mjs makes from docker/security-headers.conf (so
//      the CSP header is src/lib/csp.ts's), or breaks Pages' limits, or
//   9. a page links to YouTube other than to MatPilot's own channel or a video on its list
//      (src/lib/videos.ts, docs/adr/0034-links-to-our-own-videos.md D3), or such a link does not
//      open a new tab with rel="noopener noreferrer", or
//  10. a file of out/ is larger than Cloudflare Pages' 25 MiB, or the Learn units' lesson clips
//      (docs/adr/0030-lesson-videos.md) are wrong: a unit's picture for the map is missing from
//      out/lesson-thumbs/, out/lessons/ holds a file that is not on
//      src/lib/learn/lessons/clips.json or differs from its size and SHA-256 there, a unit has no
//      captions in a language whose captions are in git (out/lesson-captions/), or the
//      offline copy lists one. A build without the clips is fine: CI's deploy job adds them
//      afterwards with scripts/lesson-clips.mjs, which checks the same, or
//  11. a script of out/ holds something the older browsers of package.json's `browserslist` cannot
//      read, so that nothing in it would run there (docs/compatibility.md, "How old a browser may
//      be"): a class's static block, or a regular expression that looks behind itself, which the
//      build cannot rewrite. pdf.js's worker must be the one made for them
//      (scripts/vendor-assets.mjs), or
//  12. a page does not name itself: its canonical address and its og:url must be its own address
//      on matpilot.org, and its link card needs a title, words and a picture that is in out/
//      (src/app/share.ts). Facebook takes every link with one og:url for one page: with the home
//      page's address on every page, a post with a project's link showed the home page's card, or
//  13. the pages' languages are wrong (docs/adr/0048-thai-addresses.md): a page under /th/ must be
//      built in Thai and one under /es/ in Spanish (docs/adr/0061-spanish.md), its words, title and
//      description too, and say so in <html lang>, and every other page in English; a page with
//      addresses in them (src/lib/i18n/addresses.ts) and those must all be there and name the same
//      addresses, themselves included, in the page and in
//      out/sitemap.xml, and no other page may name one. A search engine passes over an address
//      that only one of them names.
//
// The CSP is also sent as an HTTP header by the preview image (docker/security-headers.conf;
// src/lib/csp.test.ts keeps it equal to src/lib/csp.ts). This script cannot see the Web Workers'
// requests; the header is what holds them to the policy on that host.
//
// Plain links (<a href="https://...">) are allowed: they are not loaded unless the user clicks.
// Links to YouTube are held to check 9.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import {
  HASH_DIGITS,
  isLessonFile,
  isOfflineList,
  keepsOffline,
  LIST_PATH,
  listText,
  VERSION_DIGITS,
  WORKER_PATH,
} from '../src/lib/offline/files.ts';
import {
  addressIn,
  addressLocale,
  ADDRESS_LOCALES,
  inEveryLanguage,
  withoutLocale,
} from '../src/lib/i18n/addresses.ts';
import { SITE_URL } from '../src/lib/project.ts';
import {
  HEADERS_FILE,
  headersProblems,
  nginxHeaders,
  pagesHeaders,
} from '../src/lib/hosting/headers.ts';
import { youTubeLinkProblems } from '../src/lib/videos.ts';

const OUT_DIR = 'out';
const INDEX = join(OUT_DIR, 'index.html');
/** Cloudflare Pages' limit for one file (docs/adr/0032-cloudflare-pages.md D5). */
const PAGES_MAX_BYTES = 25 * 1024 * 1024;
/** The lesson clips' release and their sizes and hashes (docs/adr/0030-lesson-videos.md). */
const CLIP_LIST = join('src', 'lib', 'learn', 'lessons', 'clips.json');
const COMPILER_WASM = join(OUT_DIR, 'vendor', 'mpy-cross-v6.wasm');
const BLOCKLY_SPRITES = join(OUT_DIR, 'vendor', 'blockly-media', 'sprites.svg');
const PDFJS_WORKER = join(OUT_DIR, 'vendor', 'pdfjs', 'pdf.worker.min.js');
const MICROPYTHON = join(OUT_DIR, 'vendor', 'micropython', 'micropython.wasm');
const RAPIER = join(OUT_DIR, 'vendor', 'rapier', 'rapier.js');
const RAPIER_LICENCE = join(OUT_DIR, 'vendor', 'rapier', 'LICENSE');
/** The licences of what the site serves: NOTICE, and the vendored packages' own files. */
const LICENCES = [
  join(OUT_DIR, 'NOTICE.txt'),
  join(OUT_DIR, 'vendor', 'mpy-cross-v6.LICENSE.txt'),
  join(OUT_DIR, 'vendor', 'blockly-media', 'LICENSE'),
  join(OUT_DIR, 'vendor', 'micropython', 'LICENSE'),
  join(OUT_DIR, 'vendor', 'micropython', 'THIRD-PARTY.txt'),
];
const LDRAW_BOXES = join(OUT_DIR, 'vendor', 'ldraw', 'boxes.json');
const LDRAW_LICENCE = join(OUT_DIR, 'vendor', 'ldraw', 'CAreadme.txt');
const LDRAW_SHAPES = join(OUT_DIR, 'vendor', 'ldraw', 'shapes.json');
const LDRAW_COLOURS = join(OUT_DIR, 'vendor', 'ldraw', 'LDConfig.ldr');
const LDRAW_HUB = join(OUT_DIR, 'vendor', 'ldraw', 'library', 'parts', '45601.dat');
/** What "Try an example" adds on an empty page: src/lib/robots/example.ts, src/lib/mats/example.ts. */
const EXAMPLES = [
  join(OUT_DIR, 'vendor', 'learn', 'claw-bot.ldr'),
  join(OUT_DIR, 'vendor', 'examples', 'harbour-town.pdf'),
];

/**
 * Whether a URL in an attribute loads from another origin: a protocol-relative URL (`//host`), or
 * any scheme but data: and blob:. Browsers strip surrounding spaces and read `\` as `/`, so this
 * does too (`\\host` is `//host`).
 */
const isExternal = (raw) => {
  const url = raw.trim().replace(/\\/g, '/');
  if (url.startsWith('//')) return true;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url)?.[1]?.toLowerCase();
  return scheme !== undefined && scheme !== 'data' && scheme !== 'blob';
};

/** Elements whose src/href/srcset/poster/data attributes make the browser fetch something. */
const FETCHING_TAG =
  /<(script|link|img|iframe|source|video|audio|embed|object|track|image|use|base)\b[^>]*>/gi;
const CANONICAL = /^<link\b[^>]*\brel="canonical"/i;
const ALTERNATE = /^<link\b[^>]*\brel="alternate" hreflang="/i;
const META_REFRESH = /<meta\b[^>]*\bhttp-equiv\s*=\s*["']?refresh\b/i;
const FETCHING_ATTR =
  /\b(src|href|srcset|poster|data|xlink:href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
const CSS_URL = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
const CSS_IMPORT = /@import\s+(['"])([^'"]+)\1/gi;

/** The CSP sources each directive may list besides the keywords below (ADR 0011, ADR 0015). */
const CSP_EXTRA_SOURCES = {
  'img-src': ['data:'],
  // A lesson clip saved on this device, or fetched whole, plays from blob: addresses: this
  // site's own files in the page's memory (docs/adr/0030-lesson-videos.md D10, D11).
  'media-src': ['blob:'],
  'connect-src': [
    'https://api.github.com',
    // The AI helper's providers (ADR 0015).
    'https://api.anthropic.com',
    'https://api.openai.com',
    'https://api.deepseek.com',
  ],
};
const CSP_KEYWORDS = new Set(["'self'", "'none'", "'unsafe-inline'", "'wasm-unsafe-eval'"]);
/** Directives every page's CSP must have, exactly so. */
const CSP_REQUIRED = { 'object-src': "'none'", 'base-uri': "'self'", 'form-action': "'none'" };
const CSP_META = /<meta\b[^>]*\bhttp-equiv\s*=\s*["']Content-Security-Policy["'][^>]*>/gi;
const CSP_CONTENT = /\bcontent\s*=\s*"([^"]*)"/i;

const decodeEntities = (text) =>
  text
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

function cspProblems(html) {
  const metas = [...html.matchAll(CSP_META)];
  if (metas.length !== 1) {
    return [`has ${metas.length} Content-Security-Policy meta tags; expected exactly 1`];
  }
  const content = metas[0][0].match(CSP_CONTENT)?.[1];
  if (!content) return ['has a Content-Security-Policy meta tag without a policy'];
  const problems = [];
  const directives = new Map();
  for (const part of decodeEntities(content).split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) directives.set(name.toLowerCase(), sources);
  }
  if (directives.get('default-src')?.join(' ') !== "'self'") {
    problems.push("Content-Security-Policy default-src is not exactly 'self'");
  }
  for (const [name, value] of Object.entries(CSP_REQUIRED)) {
    if (directives.get(name)?.join(' ') !== value) {
      problems.push(`Content-Security-Policy ${name} is not exactly ${value}`);
    }
  }
  for (const [name, sources] of directives) {
    for (const source of sources) {
      if (CSP_KEYWORDS.has(source) || (CSP_EXTRA_SOURCES[name] ?? []).includes(source)) continue;
      problems.push(`Content-Security-Policy ${name} allows ${source}`);
    }
  }
  const connect = directives.get('connect-src') ?? [];
  for (const source of CSP_EXTRA_SOURCES['connect-src']) {
    if (!connect.includes(source)) {
      problems.push(`Content-Security-Policy connect-src lacks ${source}`);
    }
  }
  return problems;
}

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else files.push(path);
  }
  return files;
}

function externalUrlsInHtml(html) {
  const found = [];
  for (const [tag] of html.matchAll(FETCHING_TAG)) {
    // A page's own address and its twin's in another language, for search engines: nothing loads
    // them (checks 12 and 13 read them).
    if (CANONICAL.test(tag) || ALTERNATE.test(tag)) continue;
    for (const match of tag.matchAll(FETCHING_ATTR)) {
      const value = match[2] ?? match[3] ?? match[4] ?? '';
      // srcset holds a comma-separated list of "url descriptor" pairs.
      const urls =
        match[1].toLowerCase() === 'srcset'
          ? value.split(',').map((s) => s.trim().split(/\s+/)[0] ?? '')
          : [value];
      for (const url of urls) if (isExternal(url)) found.push(url);
    }
  }
  return found.concat(externalUrlsInCss(html));
}

function externalUrlsInCss(css) {
  const found = [];
  for (const match of css.matchAll(CSS_URL)) if (isExternal(match[2])) found.push(match[2]);
  for (const match of css.matchAll(CSS_IMPORT)) if (isExternal(match[2])) found.push(match[2]);
  return found;
}

const problems = [];

if (!existsSync(COMPILER_WASM)) {
  problems.push(
    `${COMPILER_WASM} is missing. Did scripts/vendor-assets.mjs run before next build?`,
  );
}

if (!existsSync(BLOCKLY_SPRITES)) {
  problems.push(
    `${BLOCKLY_SPRITES} is missing. Blockly's media must be self-hosted (ADR 0008); did scripts/vendor-assets.mjs run?`,
  );
}

if (!existsSync(PDFJS_WORKER)) {
  problems.push(
    `${PDFJS_WORKER} is missing. pdf.js's worker must be self-hosted (ADR 0016); did scripts/vendor-assets.mjs run?`,
  );
}

if (!existsSync(MICROPYTHON)) {
  problems.push(
    `${MICROPYTHON} is missing. MicroPython must be self-hosted (ADR 0016); did scripts/vendor-assets.mjs run?`,
  );
}

for (const file of LICENCES.filter((each) => !existsSync(each))) {
  problems.push(
    `${file} is missing. The site serves its third-party code with its licences; did scripts/vendor-assets.mjs run?`,
  );
}

if (![RAPIER, RAPIER_LICENCE].every((file) => existsSync(file))) {
  problems.push(
    `${RAPIER} or its LICENSE is missing. The physics engine must be self-hosted with its licence (ADR 0020); did scripts/vendor-assets.mjs run?`,
  );
}

if (
  ![LDRAW_BOXES, LDRAW_LICENCE, LDRAW_SHAPES, LDRAW_COLOURS, LDRAW_HUB].every((file) =>
    existsSync(file),
  )
) {
  problems.push(
    `out/vendor/ldraw/ is incomplete. The LEGO parts' sizes and shapes must be self-hosted with their colours and licence (ADR 0017); did scripts/vendor-assets.mjs run?`,
  );
}

for (const file of EXAMPLES.filter((each) => !existsSync(each))) {
  problems.push(
    `${file} is missing. The Robots and Mats pages' "Try an example" fetches it; did scripts/vendor-assets.mjs run?`,
  );
}
// Each of the course's robots in one file, made from the very model the site serves.
const LEARN_FILES = join(OUT_DIR, 'vendor', 'learn');
for (const name of existsSync(LEARN_FILES) ? readdirSync(LEARN_FILES) : []) {
  if (!name.endsWith('.ldr')) continue;
  const model = join(LEARN_FILES, name);
  const file = model.replace(/\.ldr$/, '.pack.json');
  const pack = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  if (pack?.file !== name || pack.text !== readFileSync(model, 'utf8')) {
    problems.push(
      `${file} is missing or is not made from ${name}. A Learn level reads its robot from it; did scripts/robot-packs.mjs run?`,
    );
  }
}
/** The claw robot's building guide, which Learn level 0-2 and the Docs link to (COURSE_GUIDE_URL). */
const BUILD_GUIDE = join(OUT_DIR, 'vendor', 'learn', 'claw-bot-build-guide.pdf');
if (!existsSync(BUILD_GUIDE)) {
  problems.push(
    `${BUILD_GUIDE} is missing. Learn level 0-2 and the Docs link to it; did scripts/vendor-assets.mjs run?`,
  );
}

if (!existsSync(INDEX)) {
  problems.push(`${INDEX} was not produced. Is \`output: 'export'\` still set in next.config.ts?`);
} else {
  for (const file of walk(OUT_DIR)) {
    const name = relative('.', file);
    if (file.endsWith('.html')) {
      const html = readFileSync(file, 'utf8');
      for (const url of externalUrlsInHtml(html)) {
        problems.push(`${name} loads a third-party resource: ${url}`);
      }
      for (const problem of cspProblems(html)) problems.push(`${name} ${problem}`);
      if (META_REFRESH.test(html)) problems.push(`${name} has a <meta http-equiv="refresh">`);
      // Check 9 (ADR 0034 D3).
      for (const problem of youTubeLinkProblems(html)) problems.push(`${name} ${problem}`);
      for (const problem of cardProblems(file, html)) problems.push(`${name} ${problem}`);
      for (const problem of languageProblems(file, html)) problems.push(`${name} ${problem}`);
    } else if (file.endsWith('.css')) {
      for (const url of externalUrlsInCss(readFileSync(file, 'utf8'))) {
        problems.push(`${name} loads a third-party resource: ${url}`);
      }
    }
  }
}

problems.push(...offlineProblems());
problems.push(...pagesHeadersProblems());
problems.push(...lessonProblems());
problems.push(...olderBrowserProblems());
problems.push(...sitemapProblems());

/** A built page's address, from the site's root: out/learn.html is /learn. */
function pagePath(file) {
  const path = `/${relative(OUT_DIR, file).split(sep).join('/')}`;
  return path.replace(/(?:\/?index)?\.html$/, '') || '/';
}

/** The page for a wrong address, which is nobody's own. */
function isNotFound(path) {
  return path === '/404' || path === '/_not-found';
}

/** An address of the site in full, as its pages and the sitemap write it. */
function fullAddress(path) {
  return `${SITE_URL}${path === '/' ? '' : path}`;
}

/** The addresses a page and its twins must name, by language; none for a page in English only. */
function languagesOf(path) {
  const page = withoutLocale(path);
  if (!inEveryLanguage(page)) return {};
  const english = fullAddress(page);
  const own = ADDRESS_LOCALES.map((locale) => [locale, fullAddress(addressIn(locale, page))]);
  return { en: english, ...Object.fromEntries(own), 'x-default': english };
}

/** The pairs of `<link rel="alternate" hreflang="…" href="…">` (and the sitemap's) in a text. */
function alternatesIn(text) {
  const links = text.matchAll(/rel="alternate" hreflang="([^"]*)" href="([^"]*)"/gi);
  return Object.fromEntries([...links].map((link) => [link[1], link[2]]));
}

function sameLanguages(found, expected) {
  const text = (languages) => JSON.stringify(Object.entries(languages).sort());
  return text(found) === text(expected);
}

/** The share of a text's letters that are Thai. */
function thaiShare(text) {
  const thai = text.match(/[\u0E00-\u0E7F]/g)?.length ?? 0;
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  return thai + latin === 0 ? 0 : thai / (thai + latin);
}

/** Words that a Spanish text cannot do without and an English one does not have, by their share. */
function spanishShare(text) {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const spanish = new Set(
    'de la el que en y los las un una con por para se del es no al lo su tu más o como cada'.split(
      ' ',
    ),
  );
  const english = new Set(
    'the of and to a in is it you that for on with your this are or'.split(' '),
  );
  const count = (set) => words.filter((word) => set.has(word)).length;
  const [es, en] = [count(spanish), count(english)];
  return es + en === 0 ? 0 : es / (es + en);
}

/** Check 13: a page's language, and its address in the others (ADR 0048). */
function languageProblems(file, html) {
  const path = pagePath(file);
  const locale = addressLocale(path) ?? 'en';
  const found = [];
  const lang = /<html lang="([^"]*)"/.exec(html)?.[1];
  if (lang !== locale) found.push(`says it is in "${lang}" (<html lang>), not "${locale}"`);
  if (isNotFound(path)) return found;
  const expected = languagesOf(path);
  if (locale !== 'en' && Object.keys(expected).length === 0) {
    found.push(`is built in ${locale}, but is not on the list of src/lib/i18n/addresses.ts`);
  }
  if (!sameLanguages(alternatesIn(html.replace(/<script\b[\s\S]*?<\/script>/g, '')), expected)) {
    found.push(`does not name its own address in each language: ${JSON.stringify(expected)}`);
  }
  for (const address of Object.values(expected)) {
    const other = address.slice(SITE_URL.length) || '/index';
    if (!existsSync(join(OUT_DIR, `${other}.html`))) {
      found.push(
        `names ${address}, which is not in ${OUT_DIR}/: does src/app/th/ (or es/) have its page?`,
      );
    }
  }
  // What a reader without scripts, a search engine or a chat app reads.
  const words = html
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/<head>[\s\S]*?<\/head>|<[^>]+>/g, ' ');
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
  const about = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
  if (locale === 'es') {
    if (spanishShare(words) < 0.85) {
      found.push(
        `is not in Spanish: ${Math.round(100 * spanishShare(words))} % of its small words are`,
      );
    }
    if (spanishShare(about) < 0.85) found.push(`has no Spanish description: "${about}"`);
  }
  if (locale === 'th') {
    // LEGO, SPIKE Prime, Pybricks and the blocks' own words stay English in a Thai page.
    if (thaiShare(words) < 0.6) {
      found.push(`is not in Thai: ${Math.round(100 * thaiShare(words))} % of its letters are`);
    }
    if (thaiShare(title) === 0) found.push(`has no Thai title: "${title}"`);
    if (thaiShare(about) === 0) found.push(`has no Thai description: "${about}"`);
  }
  return found;
}

/** Check 13: the sitemap lists every page that has a pair at each address, with that pair. */
function sitemapProblems() {
  const file = join(OUT_DIR, 'sitemap.xml');
  if (!existsSync(file)) return [`${file} is missing`];
  const found = [];
  const listed = new Set();
  for (const [, entry] of readFileSync(file, 'utf8').matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const address = /<loc>([^<]*)<\/loc>/.exec(entry)?.[1] ?? '';
    listed.add(address);
    if (!sameLanguages(alternatesIn(entry), languagesOf(address.slice(SITE_URL.length) || '/'))) {
      found.push(`${file} does not give ${address} its addresses in each language`);
    }
  }
  for (const page of walk(OUT_DIR).filter((name) => name.endsWith('.html'))) {
    const path = pagePath(page);
    if (inEveryLanguage(withoutLocale(path)) && !listed.has(fullAddress(path))) {
      found.push(`${file} does not list ${fullAddress(path)}`);
    }
  }
  return found;
}

/** Check 12: a page's own address and its link card. The page for a wrong address has none. */
function cardProblems(file, html) {
  const path = pagePath(file);
  if (isNotFound(path)) return [];
  const own = fullAddress(path);
  const meta = (name) =>
    new RegExp(`<meta property="og:${name}" content="([^"]*)"`).exec(html)?.[1] ?? '';
  const canonical = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1] ?? '';
  const found = [];
  if (canonical !== own) found.push(`names "${canonical}" as its canonical address, not ${own}`);
  if (meta('url') !== own) found.push(`names "${meta('url')}" as its og:url, not ${own}`);
  for (const name of ['title', 'description']) {
    if (!meta(name)) found.push(`has no og:${name}: a shared link to it says nothing`);
  }
  const picture = meta('image');
  const pictureFile = join(OUT_DIR, picture.slice(SITE_URL.length).split('?')[0]);
  if (!picture.startsWith(`${SITE_URL}/`) || !existsSync(pictureFile)) {
    found.push(`has no picture for a shared link: "${picture}" is not in ${OUT_DIR}/`);
  }
  return found;
}

/** Check 10: Pages' size for one file, and the lesson clips (ADR 0030). */
function lessonProblems() {
  const found = [];
  if (!existsSync(OUT_DIR)) return found;
  for (const file of walk(OUT_DIR)) {
    if (statSync(file).size > PAGES_MAX_BYTES) {
      found.push(`${relative('.', file)} is larger than Cloudflare Pages' 25 MiB for one file`);
    }
  }
  const clips = JSON.parse(readFileSync(CLIP_LIST, 'utf8'));
  const keys = [...new Set(clips.files.map(({ name }) => name.slice(0, name.indexOf('.'))))];
  for (const key of keys) {
    const thumb = join(OUT_DIR, 'lesson-thumbs', `${key}.webp`);
    if (!existsSync(thumb)) found.push(`${thumb} is missing: the Learn map shows it for ${key}`);
  }
  // The captions in git, for a language the clips do not speak: every unit's or none (D12).
  const captionsFolder = join(OUT_DIR, 'lesson-captions');
  const captions = existsSync(captionsFolder) ? readdirSync(captionsFolder) : [];
  for (const language of new Set(captions.map((name) => name.split('.')[1]))) {
    for (const key of keys.filter((each) => /^u\d\d-/.test(each))) {
      const name = `${key}.${language}.vtt`;
      if (!captions.includes(name)) found.push(`${join(captionsFolder, name)} is missing`);
    }
  }
  const folder = join(OUT_DIR, 'lessons');
  if (existsSync(folder)) {
    const listed = new Map(clips.files.map((file) => [file.name, file]));
    for (const file of walk(folder)) {
      const name = relative(folder, file).split(sep).join('/');
      const entry = listed.get(name);
      const content = readFileSync(file);
      if (!entry) {
        found.push(`${relative('.', file)} is not on ${CLIP_LIST}`);
      } else if (
        content.length !== entry.bytes ||
        createHash('sha256').update(content).digest('hex') !== entry.sha256
      ) {
        found.push(`${relative('.', file)} differs from its size and SHA-256 on ${CLIP_LIST}`);
      }
    }
  }
  const listFile = join(OUT_DIR, LIST_PATH);
  if (existsSync(listFile)) {
    const list = JSON.parse(readFileSync(listFile, 'utf8'));
    for (const [path] of isOfflineList(list) ? list.files : []) {
      if (isLessonFile(path)) found.push(`${listFile} lists the lesson clip ${path}`);
    }
  }
  return found;
}

/**
 * Check 11: what an older browser cannot read. The AI helper's SDKs hold one such expression of
 * their own (a path of dots); they are loaded only when the helper is used, so it is let be.
 */
function olderBrowserProblems() {
  const found = [];
  if (!existsSync(OUT_DIR)) return found;
  const SDK_EXPRESSION = '(?<=^|\\/)(?:\\.|%2e)';
  for (const file of walk(OUT_DIR).filter((name) => /\.m?js$/.test(name))) {
    const code = readFileSync(file, 'utf8').replaceAll(SDK_EXPRESSION, '');
    const name = relative('.', file);
    if (/\bstatic\s*\{/.test(code)) found.push(`${name} has a class with a static block`);
    const behind = /\(\?<[=!].{0,30}/.exec(code);
    if (behind) found.push(`${name} has an expression that looks behind itself: ${behind[0]}`);
  }
  const worker = join(OUT_DIR, 'vendor', 'pdfjs', 'pdf.worker.min.js');
  if (existsSync(worker) && !readFileSync(worker, 'utf8').includes('.withResolvers??=')) {
    found.push(`${worker} lacks src/lib/mats/older-browsers.ts`);
  }
  return found;
}

/** Check 8: the headers Cloudflare Pages sends (ADR 0032 D3). */
function pagesHeadersProblems() {
  const file = join(OUT_DIR, HEADERS_FILE);
  if (!existsSync(file)) return [`${file} is missing. Did scripts/pages-headers.mjs run?`];
  const text = readFileSync(file, 'utf8');
  const made = pagesHeaders(readFileSync(join('docker', 'security-headers.conf'), 'utf8'));
  const found = headersProblems(text).map((problem) => `${file}: ${problem}`);
  if (text !== made) found.push(`${file} is not what docker/security-headers.conf makes`);
  return found;
}

/** Check 7: the offline copy's list, the service worker and the manifest (ADR 0024). */
function offlineProblems() {
  const found = [];
  const listFile = join(OUT_DIR, LIST_PATH);
  const workerFile = join(OUT_DIR, WORKER_PATH);
  if (!existsSync(listFile) || !existsSync(workerFile)) {
    return [`${listFile} or ${workerFile} is missing. Did scripts/offline-files.mjs run?`];
  }
  const list = JSON.parse(readFileSync(listFile, 'utf8'));
  if (!isOfflineList(list)) return [`${listFile} is not a list of files and headers`];
  const version = createHash('sha256')
    .update(listText(list))
    .digest('hex')
    .slice(0, VERSION_DIGITS);
  if (list.version !== version) {
    found.push(`${listFile}'s version is not the hash of its files and headers`);
  }
  const conf = readFileSync(join('docker', 'security-headers.conf'), 'utf8');
  if (JSON.stringify(list.headers) !== JSON.stringify(nginxHeaders(conf))) {
    found.push(`${listFile} does not hold the headers of docker/security-headers.conf`);
  }
  const listed = new Map(list.files.map(([path, hash, size]) => [path, { hash, size }]));
  const bytes = list.files.reduce((sum, [, , size]) => sum + size, 0);
  if (list.bytes !== bytes)
    found.push(`${listFile} gives ${list.bytes} bytes; its files have ${bytes}`);
  const onDisk = new Set();
  for (const file of walk(OUT_DIR)) {
    const path = `/${relative(OUT_DIR, file).split(sep).join('/')}`;
    if (!keepsOffline(path)) continue;
    onDisk.add(path);
    const entry = listed.get(path);
    if (!entry) {
      found.push(`${path} is not in ${listFile}: it would be missing without the internet`);
      continue;
    }
    const content = readFileSync(file);
    const hash = createHash('sha256').update(content).digest('hex').slice(0, HASH_DIGITS);
    if (entry.hash !== hash || entry.size !== content.length) {
      found.push(`${path} differs from its entry in ${listFile}`);
    }
  }
  for (const path of listed.keys()) {
    if (!onDisk.has(path)) found.push(`${listFile} lists ${path}, which is not in ${OUT_DIR}`);
  }
  const worker = readFileSync(workerFile, 'utf8');
  if (!worker.includes(`"${list.version}"`)) {
    found.push(`${workerFile} is not built for version ${list.version}`);
  }
  if (/https?:\/\//i.test(worker)) found.push(`${workerFile} names another origin`);
  const manifestFile = join(OUT_DIR, 'manifest.webmanifest');
  if (!existsSync(manifestFile)) return [...found, `${manifestFile} is missing`];
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  if (manifest.start_url !== '/' || manifest.scope !== '/' || manifest.display !== 'standalone') {
    found.push(`${manifestFile} must open / in its own window (start_url, scope, display)`);
  }
  for (const icon of manifest.icons ?? []) {
    const file = join(OUT_DIR, icon.src);
    if (!existsSync(file)) {
      found.push(`${manifestFile}'s icon ${icon.src} is missing`);
      continue;
    }
    // A PNG's width and height are the two big-endian numbers at bytes 16 to 24.
    const png = readFileSync(file);
    const size = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
    if (size !== icon.sizes)
      found.push(`${manifestFile}'s icon ${icon.src} is ${size}, not ${icon.sizes}`);
  }
  if (!(manifest.icons ?? []).some((icon) => icon.purpose === 'maskable')) {
    found.push(`${manifestFile} has no maskable icon`);
  }
  return found;
}

if (problems.length > 0) {
  console.error('Static export verification failed:');
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(
  `Static export verified: ${INDEX} exists, no exported HTML/CSS loads a third-party origin, every page's CSP allows only its own origin (plus, in connect-src, GitHub's API and the AI helper's providers), the offline copy lists every file with its hash, and the security headers, out/_headers carries the security headers for Cloudflare Pages, every link to YouTube is to MatPilot's own videos, in a new tab, no file is over Pages' 25 MiB, the lesson clips present are those on their list, outside the offline copy, no script holds what the older browsers it is built for cannot read, and every page under /th/ is in Thai and paired with its English.`,
);
