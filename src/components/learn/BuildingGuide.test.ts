import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BuildingGuide } from './BuildingGuide';

/** The language the link is drawn in. */
const shown = vi.hoisted(() => ({ locale: 'en' as 'en' | 'th' }));

vi.mock('@/hooks/useLocale', async () => {
  const { wordsFor } = await import('@/lib/i18n/words');
  return { useWords: () => wordsFor(shown.locale, false) };
});

function drawn(locale: 'en' | 'th'): string {
  shown.locale = locale;
  return renderToStaticMarkup(createElement(BuildingGuide));
}

describe('the building guide', () => {
  it('opens the PDF in a tab of its own, and says what it is', () => {
    const html = drawn('en');
    expect(html).toContain('href="/vendor/learn/claw-bot-build-guide.pdf"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('Building guide');
    expect(html).toContain('PDF, 49 pages');
    expect(drawn('th')).toContain('PDF 49 หน้า');
  });

  it('shows a picture the site has', () => {
    const picture = '/learn-thumbs/building-guide.webp';
    expect(decodeURIComponent(drawn('en'))).toContain(picture);
    expect(existsSync(join(process.cwd(), 'public', picture))).toBe(true);
  });
});
