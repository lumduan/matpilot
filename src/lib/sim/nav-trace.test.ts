import { describe, expect, it } from 'vitest';
import { NAV_LINE_PREFIX } from '../blocks/navigator';
import type { Frame } from './engine';
import { NAV_PREFIX, ghostAt, isNavLine, navErrors, navSummary, navTrace } from './nav-trace';

const print = (t: number, text: string) => ({ t, kind: 'print', text });

/** A robot that drives along +x at 100 mm/s from (0, 0). */
const frames: Frame[] = Array.from({ length: 51 }, (_, i) => ({
  t: i * 20,
  pose: { xMm: i * 2, yMm: 0, headingDeg: 0 },
}));

describe('the navigator’s lines read back', () => {
  it('use the generator’s prefix', () => {
    expect(NAV_PREFIX).toBe(NAV_LINE_PREFIX);
  });

  it('read where it thought it was, its corrections and the crossings it ignored', () => {
    const trace = navTrace([
      print(0, '@nav 0 0 0'),
      print(100, 'hello'),
      { t: 150, kind: 'sound', text: 'beep' },
      print(200, '@nav 25 0 0'),
      print(300, '@nav fix x 30 4 31 0'),
      print(350, '@nav far 80 3'),
      print(400, '@nav 41 0 359'),
      print(500, '@navigator 1 2 3'),
      print(600, '@nav fix z 1 2 3 4'),
    ]);
    expect(trace).toEqual({
      points: [
        { t: 0, xMm: 0, yMm: 0, headingDeg: 0 },
        { t: 200, xMm: 25, yMm: 0, headingDeg: 0 },
        { t: 400, xMm: 41, yMm: 0, headingDeg: 359 },
      ],
      fixes: [{ t: 300, axis: 'x', atMm: 30, shiftMm: 4, xMm: 31, yMm: 0 }],
      far: [{ t: 350, xMm: 80, yMm: 3 }],
    });
    expect(isNavLine('@nav 1 2 3')).toBe(true);
    expect(isNavLine('@navigator')).toBe(false);
    expect(navTrace([print(0, 'no navigator here')])).toBeNull();
  });

  it('place the ghost between two lines, the shorter way round, and not before it starts', () => {
    const trace = navTrace([print(100, '@nav 0 0 350'), print(300, '@nav 20 10 10')])!;
    expect(ghostAt(trace, 50)).toBeNull();
    const middle = ghostAt(trace, 200)!;
    expect(middle.xMm).toBeCloseTo(10);
    expect(middle.yMm).toBeCloseTo(5);
    expect(middle.headingDeg).toBeCloseTo(360);
    expect(ghostAt(trace, 900)).toEqual({ xMm: 20, yMm: 10, headingDeg: 10 });
  });

  it('say how far the robot was from where it thought', () => {
    // It thinks it is 3 mm ahead at 200 ms, 8 mm at 600 ms, then a line puts it right.
    const trace = navTrace([
      print(0, '@nav 0 0 0'),
      print(200, '@nav 23 0 0'),
      print(600, '@nav 68 0 0'),
      print(700, '@nav fix x 70 -8 62 0'),
      print(800, '@nav 81 0 0'),
      print(900, '@nav far 95 0'),
    ])!;
    expect(navErrors(trace, frames).map((each) => Math.round(each.mm))).toEqual([0, 3, 8, 1]);
    expect(navSummary(trace, frames)).toEqual({
      typicalMm: 1,
      worstMm: 8,
      worstT: 600,
      endMm: 1,
      fixes: 1,
      far: 1,
    });
  });
});
