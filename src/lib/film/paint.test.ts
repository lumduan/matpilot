import { describe, expect, it } from 'vitest';
import { paintFilm, type FilmEnd, type FilmPen } from './paint';
import { FILM } from './plan';

/** A pen that writes down what it is asked to draw; each letter is half as wide as it is high. */
function recorder() {
  const words: string[] = [];
  const pictures: { picture: unknown; alpha: number; at: number[] }[] = [];
  const plates: { colour: string; top: number; bottom: number; left: number; right: number }[] = [];
  let points: [number, number][] = [];
  let kept = 1;
  const pen = {
    fillStyle: '',
    font: '',
    globalAlpha: 1,
    textAlign: 'left',
    textBaseline: 'middle',
    beginPath: () => (points = []),
    moveTo: (x: number, y: number) => points.push([x, y]),
    lineTo: (x: number, y: number) => points.push([x, y]),
    arcTo: (x: number, y: number) => points.push([x, y]),
    closePath: () => {},
    fill: () => {
      const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
      plates.push({
        colour: pen.fillStyle,
        top: Math.min(...ys),
        bottom: Math.max(...ys),
        left: Math.min(...xs),
        right: Math.max(...xs),
      });
    },
    fillRect: () => {},
    fillText: (text: string) => words.push(text),
    measureText: (text: string) => ({
      width: (text.length * Number(/(\d+)px/.exec(pen.font)![1])) / 2,
    }),
    drawImage: (picture: unknown, ...at: number[]) =>
      pictures.push({ picture, alpha: pen.globalAlpha, at }),
    save: () => (kept = pen.globalAlpha),
    restore: () => (pen.globalAlpha = kept),
  };
  return { pen: pen as unknown as FilmPen, words, pictures, plates };
}

const VIEW = { name: 'the run' } as unknown as HTMLCanvasElement;
const DRAWING = { name: 'the drawing' } as unknown as HTMLCanvasElement;
const SIGN: FilmEnd = { kind: 'sign', title: 'Success!', stars: 2 };
const GREEN = '#15803d';

describe('paintFilm', () => {
  it('shows the run, and the site’s name: no more, while the robot drives at its own speed', () => {
    const { pen, words, pictures } = recorder();
    paintFilm(pen, VIEW, { speed: 1, after: 0, end: SIGN });
    expect(pictures).toEqual([{ picture: VIEW, alpha: 1, at: [0, 0, FILM.width, FILM.height] }]);
    expect(words).toEqual(['matpilot.org']);
  });

  it('says how much faster a long run plays', () => {
    const { pen, words } = recorder();
    paintFilm(pen, VIEW, { speed: 4, after: 0, end: SIGN });
    expect(words).toEqual(['×4', 'matpilot.org']);
  });

  it('ends on the drawing, whole, in the middle', () => {
    const { pen, pictures } = recorder();
    paintFilm(pen, VIEW, { speed: 1, after: 0.5, end: { kind: 'picture', picture: DRAWING } });
    expect(pictures[1]).toEqual({ picture: DRAWING, alpha: 0.5, at: [120, 0, 720, 720] });
    expect(pen.globalAlpha).toBe(1);
  });

  it('ends on the sign of a level that passed, with the stars it earned', () => {
    const { pen, words, plates } = recorder();
    paintFilm(pen, VIEW, { speed: 1, after: 1, end: SIGN });
    expect(words).toContain('Success!');
    expect(plates.filter((each) => each.colour === '#ffd84d')).toHaveLength(2);
    expect(plates.find((each) => each.colour === GREEN)!.bottom).toBeLessThan(FILM.height / 4);
  });

  it('keeps the sign off the robot, and off the site’s name', () => {
    const robot = { left: 400, right: 560, top: 60, bottom: 200 };
    const { pen, plates } = recorder();
    // As wide as it gets: the Spanish word.
    paintFilm(pen, VIEW, { speed: 1, after: 1, end: { ...SIGN, title: '¡Lo lograste!' }, robot });
    const sign = plates.find((each) => each.colour === GREEN)!;
    const name = plates[0]!;
    expect(sign.top).toBeGreaterThan(robot.bottom);
    expect(sign.bottom).toBeLessThan(name.top);
    expect(sign.left).toBeGreaterThan(0);
    // In the middle of the mat either side is free: the top, as on the page.
    const other = recorder();
    paintFilm(other.pen, VIEW, {
      speed: 1,
      after: 1,
      end: SIGN,
      robot: { left: 400, right: 560, top: 300, bottom: 420 },
    });
    expect(other.plates.find((each) => each.colour === GREEN)!.top).toBeLessThan(60);
  });
});
