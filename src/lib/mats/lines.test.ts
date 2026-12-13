import { describe, expect, it } from 'vitest';
import { lineSetting, pickLine, readLine, tooClose, withReading, type MatLine } from './lines';
import { matData, readMat } from './mat';
import { testPicture as picture } from './test-picture';

const BLACK_LINE = { x: 0, y: 100, w: 400, h: 20, rgb: [20, 20, 20] };
const YELLOW_LINE = { x: 0, y: 200, w: 400, h: 20, rgb: [250, 230, 140] };
const pixels = picture(400, 300, [BLACK_LINE, YELLOW_LINE]);

describe('picking a line on the mat’s picture', () => {
  it('takes the line’s colour and the mat’s beside it, with the sensor’s estimate', () => {
    const picked = pickLine(pixels, { x: 200, y: 110 });
    expect(picked.ok).toBe(true);
    if (!picked.ok) return;
    expect(picked.line.name).toBe('Black line');
    expect(picked.line.lineRgb).toEqual([20, 20, 20]);
    expect(picked.line.matRgb).toEqual([255, 255, 255]);
    // reflection(): the average of red, green and blue, 255 → 1024 (../sim/sensors.ts).
    expect(picked.line.estimate.onLine).toBeCloseTo(7.8, 1);
    expect(picked.line.estimate.onMat).toBe(100);
    expect(tooClose(picked.line.estimate)).toBe(false);
    // The line is 20 mm wide, measured across it on the picture.
    expect(picked.line.widthMm).toBeGreaterThanOrEqual(19);
    expect(picked.line.widthMm).toBeLessThanOrEqual(21);
  });

  it('names a light line by its colour, and says when the sensor may not tell it from the mat', () => {
    const picked = pickLine(pixels, { x: 200, y: 210 });
    expect(picked.ok && picked.line.name).toBe('Yellow line');
    expect(picked.ok && tooClose(picked.line.estimate)).toBe(true);
  });

  it('refuses a tap where there is only one colour', () => {
    const picked = pickLine(pixels, { x: 200, y: 40 });
    expect(picked).toEqual({
      ok: false,
      message: expect.stringContaining('Tap on the line') as string,
      said: { key: 'lines.oneColour' },
    });
  });
});

describe('a line’s readings', () => {
  const line: MatLine = {
    id: 'l-1',
    name: 'Black line',
    lineRgb: [20, 20, 20],
    matRgb: [255, 255, 255],
    estimate: { onLine: 7.8, onMat: 100 },
    readings: [],
    widthMm: 20,
  };
  const reading = {
    robotId: 'r-1',
    robotName: 'Rover',
    port: 'C' as const,
    onLine: 12,
    onMat: 88,
    date: '2026-11-30',
  };

  it('are the estimate until this robot measures them; then the measured ones, for it only', () => {
    expect(lineSetting(null, 'r-1')).toMatchObject({ onLine: 10, onMat: 90, source: 'guess' });
    expect(lineSetting(line, 'r-1')).toMatchObject({ onLine: 7.8, onMat: 100, source: 'estimate' });
    const measured = withReading(line, reading);
    expect(lineSetting(measured, 'r-1')).toMatchObject({
      onLine: 12,
      onMat: 88,
      source: 'measured',
    });
    expect(lineSetting(measured, 'r-2').source).toBe('estimate');
    // Measuring again replaces this robot's readings.
    expect(withReading(measured, { ...reading, onLine: 14 }).readings).toHaveLength(1);
  });

  it('are saved with the mat and read back strictly', () => {
    const mat = readMat({
      id: 'm-1',
      name: 'Practice',
      widthMm: 2000,
      heightMm: 1000,
      source: { kind: 'image', fileName: 'mat.png', page: 1, pageCount: 1, sizeFrom: 'typed' },
      areas: [],
      lines: [withReading(line, reading), { name: 'no colours' }],
      lineId: 'l-1',
    })!;
    expect(mat.lines).toHaveLength(1);
    expect(readMat(matData(mat))).toEqual(mat);
    // A mat saved before lines existed has none.
    const old = readMat({ ...matData(mat), lines: undefined, lineId: undefined })!;
    expect(old.lines).toEqual([]);
    expect(old.lineId).toBeNull();
    expect(readLine({ ...line, estimate: { onLine: 300, onMat: 90 } })).toBeNull();
  });
});
