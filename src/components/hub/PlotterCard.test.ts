/**
 * What an empty Plotter says (./PlotterView.tsx): on the Blocks page, which block to use and the
 * category it is in, as the blocks are shown; on the Program and Monitor page, how to print
 * numbers in Python.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_HINTS } from '@/lib/blocks/fields/hints';
import { sensorsFlyout } from '@/lib/blocks/simple-toolbox';
import { PlotterCard } from './PlotterCard';

/** The site's language, and whether the blocks are in it. */
const shown = vi.hoisted(() => ({ locale: 'en' as 'en' | 'th', translated: false }));

vi.mock('@/hooks/useLocale', async () => {
  const { wordsFor } = await import('@/lib/i18n/words');
  return { useWords: () => wordsFor(shown.locale, shown.translated) };
});

const draw = (variant: 'card' | 'pane') =>
  renderToStaticMarkup(
    createElement(PlotterCard, {
      variant,
      series: [],
      paused: false,
      onPausedChange: () => {},
      onClear: () => {},
    }),
  );

beforeEach(() => {
  shown.locale = 'en';
  shown.translated = false;
});

describe('an empty Plotter', () => {
  it('names the block to use on the Blocks page, and no Python', () => {
    const page = draw('pane');
    expect(page).toContain('Put a “plot” block (in Sensors) in your program, then press Run.');
    expect(page).not.toContain('print(');
  });

  it('names it in Thai as the blocks are shown', () => {
    shown.locale = 'th';
    expect(draw('pane')).toContain('ใส่บล็อก “plot” (หมวด Sensors) ในโปรแกรม แล้วกด Run');
    shown.translated = true;
    expect(draw('pane')).toContain('ใส่บล็อก “วาดกราฟ” (หมวดเซนเซอร์) ในโปรแกรม แล้วกด Run');
  });

  it('keeps the Python example on the Program and Monitor page', () => {
    const page = draw('card');
    expect(page).toContain('print(x, y, z)');
    expect(page).not.toContain('“plot”');
  });

  it('names the category that holds the block', () => {
    expect(JSON.stringify(sensorsFlyout({ hints: NO_HINTS, movement: null }))).toContain(
      '"mp_plot"',
    );
  });
});
