import { describe, expect, it } from 'vitest';
import { DOC_PAGES } from '../../components/docs/pages';
import { PAGES } from '../../components/StudioNav';
import { GUIDE_PAGES, guidePage } from './own-guide';
import { ALL_LEVELS, PROJECTS, projectHref } from './projects';

describe('the pages a made guide’s steps may link to', () => {
  it('are the site’s own: the editors, every Docs page, the projects and every level', () => {
    const hrefs = GUIDE_PAGES.map((page) => page.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const page of PAGES) expect(hrefs, page.href).toContain(page.href);
    expect(hrefs.filter((href) => href.startsWith('/docs'))).toEqual(
      DOC_PAGES.map((page) => page.href),
    );
    for (const level of ALL_LEVELS) expect(hrefs).toContain(`/learn/${level.id}`);
    // A project's page and the list of them (ADR 0033: "one of MatPilot's own pages", D16).
    expect(hrefs).toContain('/learn/projects');
    for (const project of PROJECTS) expect(hrefs).toContain(projectHref(project));
    expect(hrefs.every((href) => href.startsWith('/') && !href.startsWith('//'))).toBe(true);
  });

  it('name one of them, or none', () => {
    expect(guidePage('/docs/robots')).toEqual({ href: '/docs/robots', label: 'Docs: Robots' });
    expect(guidePage('/learn/lane-2')).toEqual({
      href: '/learn/lane-2',
      label: 'Level P1-2 Smooth steering',
    });
    expect(guidePage('https://example.com')).toBeNull();
    expect(guidePage(null)).toBeNull();
  });
});
