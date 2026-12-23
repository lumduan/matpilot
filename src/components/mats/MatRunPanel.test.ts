/**
 * Run and Stop on the Mats page (ADR 0016, amendment of 2026-12-23), as they are drawn: Stop is
 * always there, off with a reason while nothing is being worked out, and Run waits after a run.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RunButtons } from './MatRunPanel';

const shown = vi.hoisted(() => ({ locale: 'en' as 'en' | 'th' }));

vi.mock('@/hooks/useLocale', async () => {
  const { wordsFor } = await import('@/lib/i18n/words');
  return { useWords: () => wordsFor(shown.locale, false) };
});

/** The two buttons: whether each is off, its class, its tooltip and the words it shows. */
function buttons(props: { running: boolean; disabled: boolean }) {
  const markup = renderToStaticMarkup(
    createElement(RunButtons, {
      ...props,
      className: 'button button-primary',
      label: 'Run on the mat',
      onRun: () => {},
      onStop: () => {},
      runTestId: 'run',
      stopTestId: 'stop',
    }),
  );
  return [...markup.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(([, tag, inside]) => ({
    id: /data-testid="([^"]*)"/.exec(tag!)?.[1],
    off: / disabled=""/.test(tag!),
    red: /button-stop/.test(tag!),
    title: /title="([^"]*)"/.exec(tag!)?.[1],
    // The words of the label that shows (SwapLabel keeps the others for the button's size).
    text: inside!
      .replace(/<span class="swap-label-off">.*?<\/span>/g, '')
      .replace(/<[^>]*>/g, '')
      .trim(),
  }));
}

describe('Run and Stop on the Mats page', () => {
  it('shows Stop before a run, off, with the reason', () => {
    expect(buttons({ running: false, disabled: false })).toEqual([
      { id: 'run', off: false, red: false, title: undefined, text: 'Run on the mat' },
      {
        id: 'stop',
        off: true,
        red: false,
        title: 'Nothing is running. Stop ends a run that is still being worked out.',
        text: 'Stop',
      },
    ]);
  });

  it('turns Stop on, in red, the moment a run is being worked out, and Run off', () => {
    const [run, stop] = buttons({ running: true, disabled: false });
    expect(run).toMatchObject({ off: true, text: 'Running…' });
    expect(stop).toMatchObject({
      off: false,
      red: true,
      text: 'Stop',
      title: 'The run is still being worked out. Stop ends it.',
    });
  });

  it('keeps Run off while it waits after a run or after Stop', () => {
    const [run, stop] = buttons({ running: false, disabled: true });
    expect(run).toMatchObject({ off: true, text: 'Run on the mat' });
    expect(stop).toMatchObject({ off: true });
  });

  it('says it in Thai too', () => {
    shown.locale = 'th';
    const [, stop] = buttons({ running: false, disabled: false });
    expect(stop).toMatchObject({ off: true, text: 'หยุด' });
    expect(stop!.title).toMatch(/^ตอนนี้ไม่มีการรันอยู่/);
    shown.locale = 'en';
  });
});
