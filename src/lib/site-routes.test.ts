/**
 * The site's page addresses. A static export writes each page's data beside it as `<page>.txt`
 * (and the page as `<page>.html`), so a page at the top level must not take the name of a file
 * the web reads there: /robots made /robots.txt the Robots page's data until 2026-12-07.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MOVED_PAGES, movedTo } from './moved';

/** Files the web reads at a site's top level, by the name before their extension. */
const RESERVED = ['robots', 'sitemap', 'humans', 'ads', 'app-ads', 'llms', 'security', 'favicon'];

/** The top-level page folders of src/app, through its (groups). */
function topLevelPages(): string[] {
  const app = join(process.cwd(), 'src/app');
  const out: string[] = [];
  for (const entry of readdirSync(app)) {
    if (!statSync(join(app, entry)).isDirectory()) continue;
    if (entry.startsWith('(')) {
      for (const inner of readdirSync(join(app, entry))) {
        if (statSync(join(app, entry, inner)).isDirectory()) out.push(inner);
      }
    } else {
      out.push(entry);
    }
  }
  return out;
}

describe('the site’s page addresses', () => {
  it('keep the names of files the web reads free', () => {
    const pages = topLevelPages();
    expect(pages).toContain('robot');
    expect(pages.filter((page) => RESERVED.includes(page))).toEqual([]);
  });

  it('send an old address on to where the page is now', () => {
    expect(movedTo('/robots')).toBe('/robot');
    expect(movedTo('/robots/')).toBe('/robot');
    expect(movedTo('/robot')).toBeNull();
    expect(movedTo('/')).toBeNull();
    // A Thai address that somebody made up leads to the page's own (ADR 0048).
    expect(movedTo('/th/blocks')).toBe('/blocks');
    expect(movedTo('/th/learn/moves-1/')).toBe('/learn/moves-1');
    expect(movedTo('/th/robots')).toBe('/robot');
    // Every page moved to is one the site has.
    for (const to of Object.values(MOVED_PAGES)) {
      expect(topLevelPages()).toContain(to.slice(1));
    }
  });
});
