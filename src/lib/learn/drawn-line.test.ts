import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Frame } from '../sim/engine';
import { drawDrawing, drawingPlace, DRAWING_PX, type DrawingPen } from './drawing-picture';
import { drawnBy, hasLine, inkAt, INKS, LINE_MM, lineOf, RAINBOW_MM, readInk } from './drawn-line';
import { dotsOf, paperTiles, type Paper } from './paper-picture';

const frame = (t: number, xMm: number, yMm: number, headingDeg = 0): Frame => ({
  t,
  pose: { xMm, yMm, headingDeg },
});
/** Right 100 mm, a turn on the spot with a little wobble, then up 50 mm. */
const FRAMES = [
  frame(0, 100, 100),
  frame(20, 150, 100),
  frame(40, 200, 100),
  frame(60, 200.1, 100.1, 45),
  frame(80, 200, 100.2, 90),
  frame(100, 200, 150, 90),
];

describe('the line the robot draws (ADR 0059)', () => {
  it('goes where the point between the wheels went, and a turn on the spot is a sharp corner', () => {
    const line = lineOf(FRAMES);
    expect(line.map(({ xMm, yMm, t }) => [xMm, yMm, t])).toEqual([
      [100, 100, 0],
      [150, 100, 20],
      [200, 100, 40],
      [200, 150, 100],
    ]);
    expect(line.map((point) => point.alongMm)).toEqual([0, 50, 100, 150]);
  });

  it('is there as far as the robot has come', () => {
    const line = lineOf(FRAMES);
    expect([0, 19, 20, 99, 100, 5000].map((time) => drawnBy(line, time))).toEqual([
      1, 1, 2, 3, 4, 4,
    ]);
  });

  it('is no drawing when the robot only stood or turned', () => {
    expect(hasLine(lineOf([]))).toBe(false);
    expect(hasLine(lineOf([frame(0, 5, 5)]))).toBe(false);
    expect(hasLine(lineOf([frame(0, 5, 5), frame(20, 5.2, 5, 90)]))).toBe(false);
    expect(hasLine(lineOf(FRAMES))).toBe(true);
  });

  it('has one colour, or goes through the rainbow and begins again', () => {
    expect(inkAt('blue', 0)).toBe(inkAt('blue', 321));
    expect(inkAt('rainbow', 0)).toBe(inkAt('red', 0));
    expect(inkAt('rainbow', RAINBOW_MM / 6)).toBe(inkAt('orange', 0));
    expect(inkAt('rainbow', RAINBOW_MM)).toBe(inkAt('rainbow', 0));
    expect(inkAt('rainbow', RAINBOW_MM / 12)).not.toBe(inkAt('red', 0));
  });

  it('reads the colour kept, and nothing that is not one', () => {
    for (const ink of INKS) expect(readInk(ink)).toBe(ink);
    for (const wrong of [null, 'grey', 'pink', 3]) expect(readInk(wrong)).toBe('rainbow');
  });
});

/** A canvas that notes what is drawn on it. */
function recorder() {
  const calls: string[] = [];
  const say =
    (name: string) =>
    (...given: unknown[]) =>
      void calls.push(
        [name, ...given.map((each) => (typeof each === 'number' ? Math.round(each) : each))].join(
          ' ',
        ),
      );
  const pen = {
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 0,
    lineCap: '',
    lineJoin: '',
    font: '',
    textAlign: '',
    textBaseline: '',
    beginPath: () => undefined,
    fill: () => undefined,
    arc: say('dot'),
    moveTo: say('from'),
    lineTo: say('to'),
    stroke: say('stroke'),
    clearRect: say('clear'),
    fillRect: say('paper'),
    fillText: say('text'),
    save: () => undefined,
    restore: () => undefined,
    rect: say('only'),
    clip: () => undefined,
  };
  return { calls, pen };
}

describe('the paper on the mat', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** The tiles of a mat 600 mm wide, and what is painted on each as the time and the paper change. */
  function paper(frames: readonly Frame[]) {
    const pens: ReturnType<typeof recorder>[] = [];
    vi.stubGlobal('document', {
      createElement: () => {
        const made = recorder();
        pens.push(made);
        return { width: 0, height: 0, getContext: () => made.pen };
      },
    });
    const now = { time: 0, paper: { ink: 'blue', shape: null } as Paper };
    const tiles = paperTiles(
      { widthMm: 600, heightMm: 300 },
      frames,
      () => now.time,
      () => now.paper,
    );
    const paint = (time: number, change: Partial<Paper> = {}) => {
      now.time = time;
      now.paper = { ...now.paper, ...change };
      for (const { calls } of pens) calls.length = 0;
      return tiles.map((tile, k) => (tile.repaint() ? [...pens[k]!.calls] : null));
    };
    return { tiles, paint };
  }

  it('has no line before a run, only the dots of a picture to try', () => {
    const { tiles, paint } = paper([frame(0, 100, 100)]);
    expect(tiles).toHaveLength(1);
    expect(paint(0)).toEqual([null]);
    const [dots] = paint(0, { shape: 'square' });
    // Four sides of 200 mm, a dot every 15 mm or so.
    expect(dots!.filter((call) => call.startsWith('dot'))).toHaveLength(4 * 13);
    expect(paint(0)).toEqual([null]);
    expect(paint(0, { shape: null })[0]!.map((call) => call.split(' ')[0])).toEqual(['clear']);
  });

  it('paints only what is new, on the tile it is on, and starts again when the time goes back', () => {
    const { paint } = paper(FRAMES);
    expect(paint(0)).toEqual([null, null, null]);
    // 2 pixels a millimetre, the rows counted from the top.
    expect(paint(20)).toEqual([null, ['from 200 400', 'to 300 400', 'stroke'], null]);
    expect(paint(30)).toEqual([null, null, null]);
    expect(paint(100)).toEqual([
      null,
      ['from 300 400', 'to 400 400', 'to 400 300', 'stroke'],
      null,
    ]);
    expect(paint(20)[1]).toEqual(['clear 0 0 602 600', 'from 200 400', 'to 300 400', 'stroke']);
    // Another colour: the whole line again.
    expect(paint(20, { ink: 'red' })[1]!.filter((call) => call === 'stroke')).toHaveLength(1);
  });

  it('puts a line that crosses from one tile to the next on both', () => {
    const { paint } = paper([frame(0, 280, 100), frame(20, 320, 100), frame(40, 400, 100)]);
    const [, first, second] = paint(40);
    expect(first).toEqual(['from 560 400', 'to 640 400', 'stroke']);
    expect(second).toEqual(['from -40 400', 'to 40 400', 'to 200 400', 'stroke']);
  });

  it('puts a dot on every corner, and one at the end of an open picture', () => {
    expect(
      dotsOf([
        [0, 0],
        [30, 0],
        [30, 15],
      ]),
    ).toEqual([
      [0, 0],
      [15, 0],
      [30, 0],
      [30, 15],
    ]);
  });
});

describe('the picture to keep', () => {
  const mat = { widthMm: 1200, heightMm: 900 };

  it('is the drawing in the middle, as big as fits', () => {
    const line = lineOf([frame(0, 200, 200), frame(20, 800, 200), frame(40, 800, 500)]);
    const { place, scale } = drawingPlace(line, mat);
    expect(place({ xMm: 200, yMm: 200 })[0]).toBeCloseTo(90);
    expect(place({ xMm: 800, yMm: 200 })[0]).toBeCloseTo(DRAWING_PX - 90);
    expect(scale).toBeCloseTo((DRAWING_PX - 180) / 600);
    // Up on the mat is up in the picture.
    expect(place({ xMm: 800, yMm: 500 })[1]).toBeLessThan(place({ xMm: 800, yMm: 200 })[1]);
  });

  it('does not blow up a small drawing, nor make its line thicker than a pen’s', () => {
    const { scale, lineWidth } = drawingPlace(
      lineOf([frame(0, 200, 200), frame(20, 220, 200)]),
      mat,
    );
    expect(scale * 20).toBeLessThan(DRAWING_PX / 8);
    expect(lineWidth).toBeLessThanOrEqual(28);
  });

  it('shows only what is on the mat, on white, with the site’s name', () => {
    const { calls, pen } = recorder();
    const line = lineOf([frame(0, 600, 450), frame(20, 2100, 450)]);
    drawDrawing(pen as unknown as DrawingPen, line, mat, 'green', 'matpilot.org');
    expect(calls[0]).toBe(`paper 0 0 ${DRAWING_PX} ${DRAWING_PX}`);
    // The mat's right edge, where the line leaves it, is at the picture's right margin.
    const [, left, , width] = calls[1]!.split(' ');
    expect(calls[1]).toMatch(/^only/);
    expect(Number(left) + Number(width)).toBe(DRAWING_PX - 90);
    expect(calls.at(-1)).toMatch(/^text matpilot.org /);
    expect(LINE_MM).toBeGreaterThan(0);
  });
});
