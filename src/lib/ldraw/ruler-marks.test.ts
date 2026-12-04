import { describe, expect, it } from 'vitest';
import { rulerMarks, turnWords } from './ruler-marks';

describe('the ruler’s marks on the mat', () => {
  it('ticks every 100 mm, longer every 500, and writes the long ones and the end', () => {
    const { ticks, labels } = rulerMarks({ xMm: 0, yMm: 0 }, { xMm: 1200, yMm: 0 }, 0, null);
    expect(ticks.map((tick) => tick.xMm)).toEqual([
      100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100,
    ]);
    expect(ticks.filter((tick) => tick.major).map((tick) => tick.xMm)).toEqual([500, 1000]);
    expect(labels.map((label) => [label.kind, label.text, label.xMm])).toEqual([
      ['start', '0', 0],
      ['tick', '500 mm', 500],
      ['tick', '1000 mm', 1000],
      ['end', '1200 mm · 0°', 1200],
    ]);
  });

  it('leaves out a long tick’s distance near the end, and gives the angle with a minus sign', () => {
    const { labels } = rulerMarks({ xMm: 100, yMm: 450 }, { xMm: 915, yMm: 436 }, -1, null);
    expect(labels.map((label) => label.text)).toEqual(['0', '500 mm', '815 mm · −1°']);
    const near = rulerMarks({ xMm: 0, yMm: 0 }, { xMm: 0, yMm: 600 }, 90, null);
    expect(near.labels.map((label) => label.text)).toEqual(['0', '600 mm · 90°']);
    expect(near.ticks.at(-1)).toEqual({ xMm: 0, yMm: 500, major: true });
  });

  it('says the turn to face the end when it starts at the robot', () => {
    const { labels } = rulerMarks({ xMm: 0, yMm: 0 }, { xMm: 300, yMm: -60 }, -11, -11);
    expect(labels.at(-1)!.text).toBe('306 mm · turn right 11°');
    expect(turnWords(0.4)).toBe('straight ahead');
    expect(turnWords(90)).toBe('turn left 90°');
  });

  it('has no ticks on a short line', () => {
    expect(rulerMarks({ xMm: 0, yMm: 0 }, { xMm: 60, yMm: 0 }, 0, null).ticks).toEqual([]);
  });
});
