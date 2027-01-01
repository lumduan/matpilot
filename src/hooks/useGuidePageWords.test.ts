// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import { chooseLocaleHere } from '@/lib/i18n/store';
import { GUIDE_PAGES } from '@/lib/learn/own-guide';
import { useGuidePageWords } from './useGuidePageWords';

const LINKS = [
  // Level 0-3's own link, then the same page as a made guide lists it.
  { href: '/docs/get-started', label: 'Get started' },
  ...GUIDE_PAGES.filter(({ href }) => !href.startsWith('/learn/') && !href.startsWith('http')),
];

function Page() {
  const says = useGuidePageWords();
  return LINKS.map((link) => createElement('p', { key: link.label }, says(link)));
}

const shown = (locale: Locale) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  chooseLocaleHere(locale);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  act(() => root.render(createElement(Page)));
  const said = [...host.querySelectorAll('p')].map((each) => each.textContent ?? '');
  act(() => root.unmount());
  host.remove();
  return said;
};

it('calls a page by its English name in English', () => {
  expect(shown('en')).toEqual(LINKS.map(({ label }) => label));
});

it('calls every page by its Thai name in Thai', () => {
  const said = shown('th');
  expect(said[0]).toBe('เริ่มต้นใช้งาน');
  expect(said).toContain('คู่มือ: เริ่มต้นใช้งาน');
  expect(said.filter((each) => !/[ก-๙]/.test(each))).toEqual([]);
});
