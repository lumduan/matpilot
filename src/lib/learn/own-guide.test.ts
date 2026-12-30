import { describe, expect, it } from 'vitest';
import { DOC_PAGES } from '../../components/docs/pages';
import { PAGES } from '../../components/StudioNav';
import { GUIDE_PAGES, guidePage, guidePagesNow } from './own-guide';
import { ALL_LEVELS, PROJECTS, projectHref } from './cards';
import { videoAt } from '../videos';

describe('the pages a made guide’s steps may link to', () => {
  it('are the site’s own: the editors, every Docs page, the projects and every level', () => {
    const hrefs = GUIDE_PAGES.map((page) => page.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const page of PAGES) expect(hrefs).toContain(page.href);
    // Videos is offered once an episode is out (ADR 0044 D6), and kept where a step has it already.
    const offered = (linked: string | null) => guidePagesNow(0, linked).map((page) => page.href);
    expect(offered(null)).toEqual(hrefs.filter((href) => href !== '/videos' && href[0] === '/'));
    expect(offered('/videos')).toContain('/videos');
    expect(hrefs.filter((href) => href.startsWith('/docs'))).toEqual(
      DOC_PAGES.map((page) => page.href),
    );
    for (const level of ALL_LEVELS) expect(hrefs).toContain(`/learn/${level.id}`);
    // A project's page and the list of them (ADR 0033: "one of MatPilot's own pages", D16).
    expect(hrefs).toContain('/learn/projects');
    for (const project of PROJECTS) expect(hrefs).toContain(projectHref(project));
    // MatPilot's own: its pages, or its own videos from their list (ADR 0034 D5).
    expect(
      hrefs.every(
        (href) => (href.startsWith('/') && !href.startsWith('//')) || videoAt(href) !== null,
      ),
    ).toBe(true);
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
