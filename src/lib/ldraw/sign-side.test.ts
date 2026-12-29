import { describe, expect, it } from 'vitest';
import { signSide } from './sign-side';

const view = { width: 860, height: 224 };
const sign = { width: 404, height: 70 };
/** Level 1-1 on a small laptop: the robot stopped just before the house, near the view's top. */
const nearTop = { left: 380, right: 470, top: 50, bottom: 105 };

describe('signSide', () => {
  it('goes under a robot near the view’s top', () => {
    expect(signSide(view, sign, nearTop)).toBe('bottom');
  });

  it('stays at the top where the robot is lower down, or beside it', () => {
    expect(signSide(view, sign, { ...nearTop, top: 120, bottom: 180 })).toBe('top');
    expect(signSide(view, sign, { ...nearTop, left: 20, right: 110 })).toBe('top');
    expect(signSide(view, sign, null)).toBe('top');
  });

  it('stays at the top when the robot fills the view', () => {
    expect(signSide(view, sign, { left: 200, right: 700, top: 10, bottom: 210 })).toBe('top');
  });

  it('never covers the hub’s lights at the bottom', () => {
    const hub = { left: 780, right: 850, top: 120, bottom: 214 };
    expect(signSide(view, sign, nearTop, hub)).toBe('bottom');
    const phone = { width: 360, height: 300 };
    const robot = { left: 120, right: 220, top: 60, bottom: 120 };
    const low = { left: 290, right: 350, top: 200, bottom: 290 };
    expect(signSide(phone, { width: 336, height: 80 }, robot, low)).toBe('top');
  });
});
