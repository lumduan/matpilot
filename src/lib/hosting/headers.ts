/**
 * The headers file Cloudflare Pages reads, `out/_headers` ([ADR 0032](../../../docs/adr/0032-cloudflare-pages.md)
 * D3): the headers the preview image's nginx sends, from the same file
 * (docker/security-headers.conf, which src/lib/csp.test.ts keeps equal to ../csp.ts), and
 * docker/nginx.conf's Cache-Control rules. Pages adds the headers of every rule a path matches,
 * joining a repeated one with a comma, so the rule for Next's hashed files first takes off the
 * pages' `no-cache` (`! Cache-Control`). The LDraw part files also get their type here
 * (`LDRAW_TEXT_PATHS`). Pages never serves the file itself.
 *
 * Imports nothing: scripts/pages-headers.mjs and scripts/verify-export.mjs run it after
 * `next build`.
 */

/** The file's name in the export, at the site's root. */
export const HEADERS_FILE = '_headers';

/** Cache-Control for pages and every other file, as nginx's `location /` sends it. */
export const PAGES_CACHE = 'no-cache';

/** Cache-Control for Next's hashed files, as nginx's `location /_next/static/` sends it. */
export const STATIC_CACHE = 'public, max-age=31536000, immutable';

/**
 * The LDraw library's part files and colours (docs/adr/0017-lego-part-builder.md), which are plain
 * text, with their type. By their names (.dat, .ldr) a host takes them for unknown bytes and sends
 * them as application/octet-stream, which Cloudflare does not compress; text/plain it does, to about a
 * quarter ("Headers defined in the _headers file override what Cloudflare ordinarily sends",
 * developers.cloudflare.com/pages/configuration/headers; the types it compresses:
 * developers.cloudflare.com/speed/optimization/content/compression; both read 2026-12-23). nginx's
 * location for them sends the same type. The robots' own models (/vendor/learn/*.ldr) keep
 * theirs: a link on level 0-2 downloads one, and as text it would open in the tab instead.
 */
export const LDRAW_TEXT_PATHS = ['/vendor/ldraw/library/*', '/vendor/ldraw/LDConfig.ldr'] as const;
export const LDRAW_TEXT_TYPE = 'text/plain; charset=utf-8';

/**
 * The dev site's own address (ADR 0032 D6): a custom domain on the `dev` branch's alias, which the
 * maintainer set up in Cloudflare's dashboard on 2026-12-18 (its CNAME `dev` proxied, pointing at
 * dev.matpilot.pages.dev). Pages keeps *.pages.dev out of search results by itself (it sends
 * `X-Robots-Tag: noindex` there) but not a custom domain, so this rule does it for the dev site,
 * and matpilot.org stays indexed. A rule may match an absolute URL by its host: "Using absolute
 * URLs is supported" (developers.cloudflare.com/pages/configuration/headers, read 2026-12-18).
 */
export const DEV_SITE_HOST = 'dev.matpilot.org';

/** Pages' limits for the file (developers.cloudflare.com/pages/platform/limits, 2026-12-15). */
export const MAX_RULES = 100;
export const MAX_LINE = 2000;

/** The `add_header Name "value"` lines of an nginx file, in order. */
export function nginxHeaders(conf: string): [name: string, value: string][] {
  const found: [string, string][] = [];
  for (const match of conf.matchAll(
    /^\s*add_header\s+([A-Za-z-]+)\s+"([^"]*)"(?:\s+always)?;\s*$/gm,
  )) {
    const [, name, value] = match;
    if (name !== undefined && value !== undefined) found.push([name, value]);
  }
  return found;
}

/** The `_headers` text for Pages, from docker/security-headers.conf's text. */
export function pagesHeaders(securityConf: string): string {
  const security = nginxHeaders(securityConf);
  if (!security.some(([name]) => name === 'Content-Security-Policy')) {
    throw new Error('docker/security-headers.conf has no Content-Security-Policy');
  }
  return [
    '# Made by scripts/pages-headers.mjs from docker/security-headers.conf (ADR 0032 D3).',
    '/*',
    ...security.map(([name, value]) => `  ${name}: ${value}`),
    `  Cache-Control: ${PAGES_CACHE}`,
    '',
    '/_next/static/*',
    '  ! Cache-Control',
    `  Cache-Control: ${STATIC_CACHE}`,
    '',
    ...LDRAW_TEXT_PATHS.flatMap((path) => [path, `  Content-Type: ${LDRAW_TEXT_TYPE}`, '']),
    `https://${DEV_SITE_HOST}/*`,
    '  X-Robots-Tag: noindex',
    '',
  ].join('\n');
}

/** What is wrong with a `_headers` text by Pages' limits (none when it is fine). */
export function headersProblems(text: string): string[] {
  const lines = text.split('\n');
  const problems: string[] = [];
  const rules = lines.filter((line) => line.startsWith('/') || line.startsWith('https://')).length;
  if (rules > MAX_RULES) problems.push(`${rules} rules, more than Pages' ${MAX_RULES}`);
  lines.forEach((line, index) => {
    if (line.length > MAX_LINE) {
      problems.push(`line ${index + 1} has ${line.length} characters, more than ${MAX_LINE}`);
    }
  });
  return problems;
}
