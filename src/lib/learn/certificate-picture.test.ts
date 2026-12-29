import { describe, expect, it } from 'vitest';
import {
  CERTIFICATE_WIDTH,
  certificateHeight,
  drawCertificate,
  linesOf,
  type CertificateWords,
  type Pen,
} from './certificate-picture';

/** Notes each text and picture where it is put; a letter is half as wide as its size. */
function recorder() {
  const texts: { text: string; x: number; y: number; width: number }[] = [];
  const pictures: { x: number; y: number; width: number; height: number }[] = [];
  const size = () => Number(/(\d+)px/.exec(String(pen.font))![1]);
  const widthOf = (text: string) => [...text].length * size() * 0.5;
  const pen = {
    font: '10px x',
    fillText: (text: string, x: number, y: number) =>
      texts.push({ text, x, y, width: widthOf(text) }),
    measureText: (text: string) => ({ width: widthOf(text) }),
    drawImage: (_: unknown, x: number, y: number, width: number, height: number) =>
      pictures.push({ x, y, width, height }),
    fillRect: () => undefined,
    strokeRect: () => undefined,
  } as unknown as Pen;
  return { pen, texts, pictures };
}

const WORDS: CertificateWords = {
  brand: 'MATPILOT · LEARN',
  title: 'Certificate',
  says: 'This certificate says that',
  name: 'Mali',
  finished: 'finished',
  what: 'Unit 1: First moves',
  about: 'Drive in millimetres, turn in degrees, and push a parcel home.',
  stars: '★★★★★ 33 of 33 stars in 11 levels',
  date: '30 December 2026',
  site: 'matpilot.org',
};
const picture = {} as CanvasImageSource;
const parts = (count: number) =>
  Array.from({ length: count }, (_, n) => ({ label: `1-${n + 1} A level’s name`, picture }));

describe('a certificate as a picture', () => {
  for (const count of [3, 5, 11, 12])
    for (const name of ['Mali', ''])
      it(`keeps every word and picture of ${count} levels inside its frame${name ? '' : ', with no name'}`, () => {
        const { pen, texts, pictures } = recorder();
        drawCertificate(pen, { ...WORDS, name }, picture, parts(count));
        const height = certificateHeight(count, name !== '');
        expect(pictures).toHaveLength(count + 1);
        expect(texts.map((each) => each.text)).toContain('Unit 1: First moves');
        for (const { text, x, y, width } of texts) {
          expect(x - width / 2, text).toBeGreaterThan(40);
          expect(x + width / 2, text).toBeLessThan(CERTIFICATE_WIDTH - 40);
          expect(y, text).toBeLessThan(height - 50);
        }
        for (const each of pictures) {
          expect(each.x).toBeGreaterThan(40);
          expect(each.x + each.width).toBeLessThan(CERTIFICATE_WIDTH - 40);
          // The date and the site's name have their own place under the last row.
          expect(each.y + each.height).toBeLessThan(height - 150);
        }
      });

  it('makes a long name and a long title smaller, never cut', () => {
    const { pen, texts } = recorder();
    const name = 'ก'.repeat(40);
    drawCertificate(pen, { ...WORDS, name, what: 'x'.repeat(90) }, null, parts(3));
    for (const { width } of texts) expect(width).toBeLessThanOrEqual(CERTIFICATE_WIDTH - 180);
    expect(texts.map((each) => each.text)).toContain(name);
  });

  it('puts a level’s long name on two lines, under its own picture', () => {
    const { pen, texts, pictures } = recorder();
    const label = '2-4 Where does the loop end?';
    drawCertificate(pen, WORDS, null, [{ label, picture }]);
    const name = texts.filter(({ text }) => label.includes(text));
    expect(name).toHaveLength(2);
    for (const line of name) {
      expect(line.width).toBeLessThanOrEqual(pictures[0]!.width);
      expect(line.y).toBeGreaterThan(pictures[0]!.y + pictures[0]!.height);
    }
  });

  it('breaks a line at its spaces only', () => {
    const { pen } = recorder();
    expect(linesOf(pen, 'aa bb cc', 26)).toEqual(['aa bb', 'cc']);
    expect(linesOf(pen, 'aaaaaaaaaaaa b', 20)).toEqual(['aaaaaaaaaaaa', 'b']);
    expect(linesOf(pen, '', 20)).toEqual([]);
  });
});
