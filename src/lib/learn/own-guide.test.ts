import { describe, expect, it } from 'vitest';
import { DOC_PAGES } from '../../components/docs/pages';
import { PAGES } from '../../components/StudioNav';
import { LEVELS } from './course';
import { GUIDE_PAGES, guidePage } from './own-guide';

describe('the pages a made guide’s steps may link to', () => {
  it('are the site’s own: the editors, every Docs page, and every course level', () => {
    const hrefs = GUIDE_PAGES.map((page) => page.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const page of PAGES) expect(hrefs, page.href).toContain(page.href);
    expect(hrefs.filter((href) => href.startsWith('/docs'))).toEqual(
      DOC_PAGES.map((page) => page.href),
    );
    for (const level of LEVELS) expect(hrefs).toContain(`/learn/${level.id}`);
    expect(hrefs.every((href) => href.startsWith('/') && !href.startsWith('//'))).toBe(true);
  });

  it('name one of them, or none', () => {
    expect(guidePage('/docs/robots')).toEqual({ href: '/docs/robots', label: 'Docs: Robots' });
    expect(guidePage('https://example.com')).toBeNull();
    expect(guidePage(null)).toBeNull();
  });
});
