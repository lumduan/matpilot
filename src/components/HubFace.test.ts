import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DARK_LIGHTS, iconLights, IDLE_LIGHTS, LIT_COLOUR } from '@/lib/hub/lights';
import type { SimResult } from '@/lib/sim/runner';
import { HubFace, HubFaces, isPictureWords } from './HubFace';

const shown = vi.hoisted(() => ({ locale: 'en' as 'en' | 'th' }));
vi.mock('@/hooks/useLocale', async () => {
  const { wordsFor } = await import('@/lib/i18n/words');
  return { useWords: () => wordsFor(shown.locale, false) };
});

const HEART = iconLights('HEART')!;
const run = (hub?: SimResult['hub'], events: SimResult['events'] = []): SimResult => ({
  frames: [],
  events,
  end: { reason: 'finished' },
  timeMs: 1000,
  sensorsMissing: [],
  wallContacts: [],
  physics: null,
  programDrive: null,
  ...(hub ? { hub } : {}),
});
const LIT = run(
  {
    lights: [{ t: 100, lights: HEART }],
    button: [{ t: 0, turns: [{ colour: 'GREEN', ms: 0 }] }],
    endedAt: 1000,
  },
  [
    { t: 0, kind: 'light', text: 'Color.GREEN' },
    { t: 100, kind: 'display', text: 'a picture' },
  ],
);
const faces = (runs: SimResult[], time: number, running = false) =>
  renderToStaticMarkup(createElement(HubFaces, { runs, time, running }));
const lights = (html: string) =>
  [...html.matchAll(/data-lights="([^"]*)"/g)].map((match) => match[1]!.split(' ').map(Number));
const labels = (html: string) => [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);

describe('the hub’s face', () => {
  it('draws 25 lights and the button, the lit ones warm', () => {
    const html = renderToStaticMarkup(
      createElement(HubFace, { at: { lights: HEART, button: 'RED' } }),
    );
    expect(html.match(/hub-face-light/g)).toHaveLength(25);
    expect(html.match(new RegExp(LIT_COLOUR, 'g'))).toHaveLength(HEART.filter(Boolean).length);
    expect(html).toContain('fill:#e53935');
    // The words beside it say it to a screen reader.
    expect(html).toContain('aria-hidden="true"');
  });

  it('is there only when a program of the run used its lights', () => {
    expect(faces([run()], 500)).toBe('');
    expect(faces([LIT], 0)).toContain('hub-faces');
  });

  it('shows the lights of the moment, and the hub’s own picture once the program has ended', () => {
    expect(lights(faces([LIT], 0))).toEqual([[...DARK_LIGHTS]]);
    expect(lights(faces([LIT], 100))).toEqual([[...HEART]]);
    expect(lights(faces([LIT], 1000))).toEqual([[...IDLE_LIGHTS]]);
    expect(faces([LIT], 1000)).toContain('The program ended.');
    // Step by step, the last step is still the program's.
    expect(lights(faces([LIT], 1000, true))).toEqual([[...HEART]]);
  });

  it('says in words what it shows, in each language', () => {
    expect(labels(faces([LIT], 500))).toEqual([
      'The hub’s lights and button now: a picture, Color.GREEN',
    ]);
    shown.locale = 'th';
    expect(labels(faces([LIT], 1000))).toEqual(['ไฟและปุ่มของฮับตอนนี้: โปรแกรมจบแล้ว']);
    shown.locale = 'en';
  });

  it('gives each robot of a team its own, by its letter', () => {
    const html = faces([run(), LIT], 500);
    expect(lights(html)).toEqual([[...HEART]]);
    expect(html).toContain('data-robot="B"');
    expect(labels(html)[0]).toContain('Robot B’s hub');
  });

  it('says that the program has ended once, when every hub shown has', () => {
    const later = run({ ...LIT.hub!, endedAt: 2000 });
    expect(faces([LIT, later], 1500)).not.toContain('hub-faces-ended');
    expect(labels(faces([LIT, later], 1500))[0]).toContain('The program ended.');
    expect(faces([LIT, later], 2000).match(/hub-faces-ended/g)).toHaveLength(1);
  });

  it('knows the words that only say there is a picture', () => {
    expect(['a picture', 'Icon.ARROW_UP'].every(isPictureWords)).toBe(true);
    expect(['Hello', '42', 'off', 'light column 5 row 1 at 100 %'].some(isPictureWords)).toBe(
      false,
    );
  });
});
