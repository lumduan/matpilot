import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COURSE_ROBOT_FILE, courseRobot } from '../learn/course-robot';
import { realBoxTable } from '../ldraw/test-models';
import {
  EXAMPLE_LINE_RGB,
  EXAMPLE_LINE_WIDTH_MM,
  EXAMPLE_MAT_FILE,
  EXAMPLE_MAT_NAME,
  EXAMPLE_MAT_URL,
  EXAMPLE_ROAD_RGB,
  EXAMPLE_START_HEADING_DEG,
  exampleLine,
  exampleMat,
} from './example';
import { pickLine } from './lines';
import { chosenLine, cleanMatName, matData, readMat, serializeMatFile, parseMatFile } from './mat';
import { MM_PER_PT } from './pdf-box';
import { areaPolygon, matPolygon, robotInside } from './pose';
import { testPicture } from './test-picture';

const MAT_DIR = join(process.cwd(), 'scripts/docs-pictures/readme-mat');
const svg = readFileSync(join(MAT_DIR, 'harbour-town.svg'), 'utf8');
const pdf = readFileSync(join(MAT_DIR, 'harbour-town.pdf'));

/** The PDF's page size in mm, from its MediaBox (it has no TrimBox: the page is the mat). */
function pdfSize() {
  const box = /\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(
    pdf.toString('latin1'),
  );
  if (!box) throw new Error('harbour-town.pdf has no MediaBox');
  const [x0, y0, x1, y1] = box.slice(1, 5).map(Number) as [number, number, number, number];
  return { widthMm: (x1 - x0) * MM_PER_PT, heightMm: (y1 - y0) * MM_PER_PT };
}
const size = { ...pdfSize(), sizeFrom: 'page' as const };
const robot = courseRobot(
  readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOT_FILE), 'utf8'),
  realBoxTable(),
)!;

const hex = ([r, g, b]: readonly number[]) =>
  `#${[r, g, b].map((each) => each!.toString(16).padStart(2, '0')).join('')}`;

describe('the Mats page’s example mat', () => {
  it('is Harbour Town’s PDF, at the size of a competition table', () => {
    expect(EXAMPLE_MAT_URL).toBe(`/vendor/examples/${EXAMPLE_MAT_FILE}`);
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(size.widthMm).toBeCloseTo(2362, 0);
    expect(size.heightMm).toBeCloseTo(1143, 0);
    expect(svg).toContain('viewBox="0 0 2362 1143"');
  });

  it('marks the places make_mat.py draws, in the Mats page’s frame (y up)', () => {
    const mat = exampleMat(size, 1, null);
    const area = (name: string) => mat.areas.find((each) => each.name === name)!;
    // y up: the drawing's y down from the top, turned round with its height (1143 mm).
    const flip = (y: number, h: number) => 1143 - y - h;

    // The garage, where the robot starts.
    expect(svg).toContain('<rect x="40" y="800" width="330" height="303" fill="url(#stripes)"/>');
    expect(area('Garage')).toMatchObject({ kind: 'start', xMm: 40, yMm: flip(800, 303) });
    expect(area('Garage')).toMatchObject({ widthMm: 330, heightMm: 303 });

    // The four houses' delivery pads, in the colours the colour sensor knows.
    const pads = [
      ...svg.matchAll(
        /<rect x="([\d.]+)" y="260" width="130" height="130" fill="(#[0-9a-f]{6})"\/>/g,
      ),
    ];
    expect(pads.map((pad) => [Number(pad[1]), pad[2]])).toEqual([
      [405, '#e4312b'],
      [755, '#ffd23f'],
      [1365, '#2fa84f'],
      [1715, '#2367c9'],
    ]);
    const targets = mat.areas.filter((each) => each.kind === 'target');
    // Short names, by the pads' colours: a label longer than the gap between pads runs into the
    // next one on a phone.
    expect(targets.map((each) => each.name)).toEqual(['Red', 'Yellow', 'Green', 'Blue']);
    targets.forEach((target, index) => {
      expect(target).toMatchObject({
        xMm: Number(pads[index]![1]),
        yMm: flip(260, 130),
        widthMm: 130,
        heightMm: 130,
      });
    });

    // The pond to keep out of: the rectangle round its ellipse.
    const pond = /<ellipse cx="(\d+)" cy="(\d+)" rx="(\d+)" ry="(\d+)" fill="url\(#pond\)"\/>/.exec(
      svg,
    )!;
    const [cx, cy, rx, ry] = pond.slice(1, 5).map(Number) as [number, number, number, number];
    expect(area('Pond')).toMatchObject({
      kind: 'avoid',
      xMm: cx - rx,
      yMm: flip(cy - ry, 2 * ry),
      widthMm: 2 * rx,
      heightMm: 2 * ry,
    });

    // Every area is on the mat.
    for (const each of mat.areas) {
      expect(each.xMm).toBeGreaterThanOrEqual(0);
      expect(each.yMm).toBeGreaterThanOrEqual(0);
      expect(each.xMm + each.widthMm).toBeLessThanOrEqual(size.widthMm);
      expect(each.yMm + each.heightMm).toBeLessThanOrEqual(size.heightMm);
    }
  });

  it('has the black line along the roads, as picking it on the picture gives it', () => {
    // make_mat.py: the roads are white bands, with the black line along their middle.
    expect(svg).toContain(`stroke="${hex(EXAMPLE_ROAD_RGB)}" stroke-width="110"`);
    expect(svg).toContain(
      `stroke="${hex(EXAMPLE_LINE_RGB)}" stroke-width="${EXAMPLE_LINE_WIDTH_MM}"`,
    );
    // A road 110 mm wide with the line along its middle, picked on the line.
    const road = testPicture(400, 300, [
      { x: 0, y: 95, w: 400, h: 110, rgb: [...EXAMPLE_ROAD_RGB] },
      { x: 0, y: 140, w: 400, h: 20, rgb: [...EXAMPLE_LINE_RGB] },
    ]);
    const picked = pickLine(road, { x: 200, y: 150 });
    if (!picked.ok) throw new Error(picked.message);
    const { id, ...line } = exampleLine();
    expect(id).not.toBe('');
    // The width is the one drawn; measured on the picture, it is within a millimetre of it.
    expect({ ...line, widthMm: null }).toEqual({ ...picked.line, widthMm: null });
    expect(Math.abs(line.widthMm! - picked.line.widthMm!)).toBeLessThanOrEqual(1);
    expect(line.estimate.onMat - line.estimate.onLine).toBeGreaterThan(80);
    const mat = exampleMat(size, 1, null);
    expect(chosenLine(mat)?.name).toBe('Black line');
  });

  it('puts the robot in the garage, facing the road, when there is one', () => {
    expect(exampleMat(size, 1, null).placement).toBeNull();
    const mat = exampleMat(size, 1, robot);
    const garage = mat.areas.find((each) => each.kind === 'start')!;
    expect(mat.placement).toMatchObject({
      robotId: robot.id,
      headingDeg: EXAMPLE_START_HEADING_DEG,
    });
    expect(robotInside(robot, mat.placement!, areaPolygon(garage))).toBe(true);
    expect(robotInside(robot, mat.placement!, matPolygon(mat))).toBe(true);
  });

  it('says it is an example, and is kept and saved like any mat', () => {
    const mat = exampleMat(size, 1, robot);
    expect(mat.name).toBe(EXAMPLE_MAT_NAME);
    expect(mat.name.startsWith('Example')).toBe(true);
    // The name is kept as it is when stored and read back (a colon would be dropped).
    expect(cleanMatName(mat.name)).toBe(mat.name);
    expect(mat.source).toEqual({
      kind: 'pdf',
      fileName: EXAMPLE_MAT_FILE,
      page: 1,
      pageCount: 1,
      sizeFrom: 'page',
    });
    expect(readMat(matData(mat))).toEqual(mat);
    const parsed = parseMatFile(serializeMatFile(mat, pdf.toString('base64'), 'application/pdf'));
    expect(parsed.ok && parsed.mat).toEqual(mat);
    // A new mat each time.
    expect(exampleMat(size, 1, null).id).not.toBe(mat.id);
  });
});
