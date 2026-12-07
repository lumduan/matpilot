/**
 * The Mats page's example mat, for a visitor with no mat file ("Try an example"): MatPilot's own
 * mat "Harbour Town" (scripts/docs-pictures/readme-mat/: make_mat.py draws it from plain shapes,
 * readme_pictures.py prints it to harbour-town.pdf at 2362 × 1143 mm, the size of a common
 * competition table). The site serves that PDF (scripts/vendor-assets.mjs copies it), and the page
 * adds it as it adds a PDF a child picks: its size comes from the file. What a child would mark on
 * it by hand comes with it: the garage to start in, the four houses' delivery pads, the pond to
 * keep out of, and the black line along the roads.
 */
import type { PageSize } from './pdf-box';
import { newLineId, reflectionOfColor, type MatLine, type Rgb } from './lines';
import { newAreaId, newMatId, type AreaKind, type Mat, type MatArea } from './mat';
import { poseInArea } from './pose';
import type { RobotProfile } from '../robots/profile';

/** Where the site serves the example's PDF. */
export const EXAMPLE_MAT_URL = '/vendor/examples/harbour-town.pdf';
export const EXAMPLE_MAT_FILE = 'harbour-town.pdf';

/** Its name: a file name may not hold a colon, so a dash (./mat.ts, cleanMatName). */
export const EXAMPLE_MAT_NAME = 'Example – Harbour Town';

/** The drawing's height (make_mat.py's H, mm): its places are given with y down from the top. */
const DRAWN_HEIGHT_MM = 1143;

/**
 * The places make_mat.py draws, in its own frame (x right, y DOWN from the top, mm): GARAGE,
 * the pads (PADS' centres, PAD_TOP, PAD_SIZE) and the pond's ellipse (its centre 1750, 900 and its
 * radii 185, 110, as the rectangle round it). src/lib/mats/example.test.ts reads them in
 * harbour-town.svg.
 */
export const EXAMPLE_PLACES: readonly {
  readonly name: string;
  readonly kind: AreaKind;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}[] = [
  { name: 'Garage', kind: 'start', x: 40, y: 800, w: 330, h: 303 },
  { name: 'Red', kind: 'target', x: 405, y: 260, w: 130, h: 130 },
  { name: 'Yellow', kind: 'target', x: 755, y: 260, w: 130, h: 130 },
  { name: 'Green', kind: 'target', x: 1365, y: 260, w: 130, h: 130 },
  { name: 'Blue', kind: 'target', x: 1715, y: 260, w: 130, h: 130 },
  { name: 'Pond', kind: 'avoid', x: 1565, y: 790, w: 370, h: 220 },
];

/** The black line along the roads (make_mat.py: LINE, 20 mm of #151515 on a white road). */
export const EXAMPLE_LINE_RGB: Rgb = [0x15, 0x15, 0x15];
export const EXAMPLE_ROAD_RGB: Rgb = [0xff, 0xff, 0xff];
export const EXAMPLE_LINE_WIDTH_MM = 20;

/** Which way the robot faces in the garage: up the mat, to the road (as the README's pictures). */
export const EXAMPLE_START_HEADING_DEG = 90;

/** The areas in the Mats page's frame (y up from the bottom). */
export function exampleAreas(): MatArea[] {
  return EXAMPLE_PLACES.map((place) => ({
    id: newAreaId(),
    name: place.name,
    kind: place.kind,
    xMm: place.x,
    yMm: DRAWN_HEIGHT_MM - place.y - place.h,
    widthMm: place.w,
    heightMm: place.h,
  }));
}

/**
 * The black line, as picking it on the mat's picture gives it (./lines.ts, pickLine): its colour,
 * the road's beside it, and the colour sensor's estimate from them; its width as drawn (measured
 * on the picture, it comes within a millimetre).
 */
export function exampleLine(): MatLine {
  const reading = ([r, g, b]: Rgb) => reflectionOfColor({ r, g, b });
  return {
    id: newLineId(),
    name: 'Black line',
    lineRgb: EXAMPLE_LINE_RGB,
    matRgb: EXAMPLE_ROAD_RGB,
    estimate: { onLine: reading(EXAMPLE_LINE_RGB), onMat: reading(EXAMPLE_ROAD_RGB) },
    readings: [],
    widthMm: EXAMPLE_LINE_WIDTH_MM,
  };
}

/**
 * The example mat, from its PDF's size (as for any PDF), with its areas and its line; `robot`,
 * when given, stands in the garage facing the road.
 */
export function exampleMat(
  size: Pick<PageSize, 'widthMm' | 'heightMm' | 'sizeFrom'>,
  pageCount: number,
  robot: RobotProfile | null,
): Mat {
  const areas = exampleAreas();
  const garage = areas.find((area) => area.kind === 'start')!;
  return {
    id: newMatId(),
    name: EXAMPLE_MAT_NAME,
    widthMm: size.widthMm,
    heightMm: size.heightMm,
    source: {
      kind: 'pdf',
      fileName: EXAMPLE_MAT_FILE,
      page: 1,
      pageCount,
      sizeFrom: size.sizeFrom,
    },
    rulesId: null,
    areas,
    placement: robot ? poseInArea(robot, garage, EXAMPLE_START_HEADING_DEG) : null,
    lines: [exampleLine()],
    lineId: null,
    walls: true,
  };
}
