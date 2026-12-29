/**
 * Watch how to pass (./WatchToPass.tsx, 2026-12-17) as it is drawn: the panel, given a level and
 * its pass's playback, puts nothing of the program in the page, in its words or in what a screen
 * reader says, and put away it is its button only. Drawn here for every level that shows it, in
 * English and Thai.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PassRunState } from '@/hooks/useWatchToPass';
import { IDLE_LIGHTS } from '@/lib/hub/lights';
import { ALL_LEVELS } from '@/lib/learn/projects';
import type { BlockState } from '@/lib/learn/program';
import { passRun, showsHowToPass } from '@/lib/learn/watch';
import { newRobot } from '@/lib/robots/profile';
import type { SimResult } from '@/lib/sim/runner';
import { WatchPanel, WatchToPass } from './WatchToPass';

/** The language the panel is drawn in. */
const shown = vi.hoisted(() => ({ locale: 'en' as 'en' | 'th' }));

vi.mock('@/hooks/useLocale', async () => {
  const { wordsFor } = await import('@/lib/i18n/words');
  return {
    useWords: () => wordsFor(shown.locale, false),
    useLocale: () => ({ locale: shown.locale, translated: false }),
    useHoldWords: () => {},
  };
});

/** A pass's playback: the robot driving a little way, as a run's frames give it. */
const RESULT: SimResult = {
  frames: [
    { t: 0, pose: { xMm: 100, yMm: 100, headingDeg: 0 } },
    { t: 500, pose: { xMm: 200, yMm: 100, headingDeg: 0 } },
  ],
  events: [],
  end: { reason: 'finished' },
  timeMs: 500,
  sensorsMissing: [],
  wallContacts: [],
  physics: null,
  programDrive: null,
  // Its hub is lit: a picture over the view, with nothing to say (../HubFace.tsx).
  hub: {
    lights: [{ t: 0, lights: IDLE_LIGHTS }],
    button: [{ t: 0, turns: [{ colour: 'GREEN', ms: 0 }] }],
    endedAt: 0,
  },
};

/** Every block type of a program, however deep. */
function blockTypes(blocks: readonly BlockState[]): string[] {
  const found = new Set<string>();
  const walk = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      const block = value as { type?: unknown };
      if (typeof block.type === 'string') found.add(block.type);
      Object.values(value).forEach(walk);
    }
  };
  walk(blocks);
  return [...found];
}

/**
 * All the panel says, in each language: its title, its Pause button, its close button (a ×, with
 * its words for a screen reader) and its view's name.
 */
const SAYS = {
  en: 'Watch how to pass Pause × Close Watch how to pass The robot passing this level, in 3D',
  th: 'ดูวิธีผ่านด่าน หยุดชั่วคราว × ปิด ดูวิธีผ่านด่าน หุ่นกำลังผ่านด่านนี้ แบบ 3D',
} as const;

const draw = (state: PassRunState, level = ALL_LEVELS[0]!) =>
  renderToStaticMarkup(
    createElement(WatchPanel, {
      state,
      level,
      robot: newRobot(),
      table: null,
      time: 0,
      playing: true,
      onToggle: () => {},
      onClose: () => {},
      versions: null,
    }),
  );

/** The page's text and every name a screen reader is given, in one line, without the markup. */
function said(html: string): string {
  const names = [...html.matchAll(/aria-label="([^"]*)"/g)].map((match) => match[1]);
  return [html.replace(/<[^>]+>/g, ' '), ...names].join(' ').replace(/\s+/g, ' ').trim();
}

describe('Watch how to pass, as drawn', () => {
  it.each(['en', 'th'] as const)(
    'shows the robot and its button, never the program, on every level (%s)',
    (locale) => {
      shown.locale = locale;
      const levels = ALL_LEVELS.filter(showsHowToPass);
      expect(levels.length).toBeGreaterThan(0);
      for (const level of levels) {
        const html = draw({ status: 'ready', run: passRun(RESULT) }, level);
        expect(html, level.id).toContain('data-testid="learn-watch"');
        expect(html, level.id).toContain('<canvas');
        expect(html, level.id).toContain('data-testid="hub-face"');
        // What it says and what a screen reader is told: its own words, nothing else.
        expect(said(html), level.id).toBe(SAYS[locale]);
        // Nor anywhere in the markup: no block, no Python.
        const types = [
          ...blockTypes(level.solution),
          ...(level.partner ? blockTypes(level.partner.solution) : []),
          ...blockTypes(level.solutionDefines ?? []),
        ];
        expect(types.length, level.id).toBeGreaterThan(0);
        for (const type of types) expect(html, `${level.id}: ${type}`).not.toContain(type);
        for (const python of ['pybricks', 'import ', 'def ', 'drive_base', 'mp_']) {
          expect(html, `${level.id}: ${python}`).not.toContain(python);
        }
      }
    },
  );

  it('names the view and the button only by what they are', () => {
    shown.locale = 'en';
    const html = draw({ status: 'ready', run: passRun(RESULT) });
    expect([...html.matchAll(/aria-label="([^"]*)"/g)].map((match) => match[1])).toEqual([
      'The robot passing this level, in 3D',
    ]);
    expect(said(html)).toBe(SAYS.en);
  });

  it('waits with its words while the pass is worked out, and is gone when it cannot be', () => {
    shown.locale = 'th';
    expect(said(draw({ status: 'working' }))).toBe('ดูวิธีผ่านด่าน หยุดชั่วคราว × ปิด ดูวิธีผ่านด่าน กำลังเตรียม…');
    expect(draw({ status: 'none' })).toBe('');
  });

  it.each([
    ['en', 'Watch how to pass'],
    ['th', 'ดูวิธีผ่านด่าน'],
  ] as const)('is its button only when it is put away (%s)', (locale, words) => {
    shown.locale = locale;
    const html = renderToStaticMarkup(
      createElement(WatchToPass, {
        level: ALL_LEVELS.find((each) => each.id === 'moves-5')!,
        course: { status: 'loading' },
        ready: true,
        open: false,
        onOpen: () => {},
        holdStill: false,
        versions: 1,
        firstVersion: 'The mat',
      }),
    );
    expect(html).toContain('data-testid="learn-watch-open"');
    expect(html).not.toContain('<canvas');
    expect(said(html)).toBe(words);
  });
});
