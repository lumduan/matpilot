/**
 * A Learn level's mat (ADR 0022): MatPilot's own practice mats, drawn from a few shapes instead of
 * a PDF. Coloured zones (a house to deliver to, a place to keep out of), black roads the colour
 * sensor can follow, parcels the robot pushes or carries, and fixed blocks in the way. In the MAT
 * frame (ADR 0016 section 2): the origin at the bottom-left corner, +x right, +y up, millimetres.
 *
 * The same shapes make the picture the robot's colour sensor reads (`scenePixels`, 1 pixel per
 * mm, as ../sim/sensors.ts reads a mat) and the mat the simulation and the 3D view take
 * (`sceneMat`), so what a child sees is what the robot finds.
 */
import type { Mat, MatArea, MatPlacement } from '../mats/mat';
import type { MatPixels } from '../sim/sensors';

export type SceneColour = 'green' | 'red' | 'blue' | 'yellow' | 'grey' | 'orange' | 'purple';

/**
 * The zones' colours on the picture, as RGB. Bright, plain colours, far apart from each other and
 * from the white mat and the black roads.
 */
export const SCENE_RGB: Readonly<Record<SceneColour, readonly [number, number, number]>> = {
  green: [46, 164, 79],
  red: [214, 48, 49],
  blue: [41, 98, 216],
  yellow: [247, 201, 40],
  grey: [170, 176, 184],
  orange: [240, 128, 34],
  purple: [133, 77, 186],
};

/** The mat's own colour, the roads', and the grid's. */
export const MAT_RGB: readonly [number, number, number] = [250, 250, 247];
export const ROAD_RGB: readonly [number, number, number] = [24, 24, 27];
export const GRID_RGB: readonly [number, number, number] = [222, 225, 221];
export const GRID_MM = 100;

/** How the grid is drawn: its lines' width, mm, and colour. */
export interface GridLine {
  readonly widthMm: number;
  readonly rgb: readonly [number, number, number];
}
/** On the mat, and so what the robot's sensors read: a hair line. */
const GRID_LINE: GridLine = { widthMm: 1, rgb: GRID_RGB };
/**
 * In the 3D view, where a hair line on a mat over a metre wide is lost: a child counts its squares
 * (level 1-1's first hint). Only for the eye, never for the robot's sensors.
 */
export const GRID_LINE_SEEN: GridLine = { widthMm: 3, rgb: [198, 205, 212] };

/**
 * `goal`: a place to reach or to deliver to. `keep-out`: the robot must not drive over it.
 * `start`: where the robot starts. `plain`: only a colour on the mat.
 */
export type ZoneKind = 'goal' | 'keep-out' | 'start' | 'plain';

/** A coloured rectangle on the mat, square to its edges: (x, y) is its bottom-left corner. */
export interface Zone {
  readonly id: string;
  /** Its name in the level's words, drawn on the mat: "Green house". */
  readonly label: string;
  readonly kind: ZoneKind;
  readonly colour: SceneColour;
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  /**
   * Not drawn: a place a goal checks, such as "just before the red line", that is not a colour on
   * the mat.
   */
  readonly hidden?: boolean;
  /** Its name is in its top-right corner, not its top-left: where the robot would stand on it. */
  readonly labelRight?: true;
}

/** A black line, `widthMm` wide, through `points` (round at its ends and corners). */
export interface Road {
  readonly points: readonly (readonly [number, number])[];
  readonly widthMm: number;
}

/** A box on the mat the robot can push or carry: (x, y) is its middle. */
export interface Parcel {
  readonly id: string;
  readonly label: string;
  readonly colour: SceneColour;
  readonly xMm: number;
  readonly yMm: number;
  /** Its side, seen from above. */
  readonly sizeMm: number;
  readonly heightMm: number;
  readonly massG: number;
}

/** A block that does not move (a wall piece, a building): (x, y) is its middle. */
export interface Obstacle {
  readonly id: string;
  readonly label: string;
  readonly xMm: number;
  readonly yMm: number;
  readonly lengthMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
}

/**
 * A floor of square tiles for the robot to clean (project 6, ADR 0033), `columns` across and
 * `rows` up from its bottom-left corner. A `clean` goal counts the tiles cleaned (./tiles.ts); the
 * page shows them dusty until the robot has been there.
 */
export interface TileFloor {
  readonly xMm: number;
  readonly yMm: number;
  readonly columns: number;
  readonly rows: number;
  readonly sizeMm: number;
}

export interface Scene {
  readonly widthMm: number;
  readonly heightMm: number;
  /** The mat lies against walls, as on a competition table. */
  readonly walls: boolean;
  /** Faint lines every 100 mm, to count distances by (for the first units). */
  readonly grid?: boolean;
  /** Tiles to clean, their edges drawn as faint lines, as the grid's. */
  readonly tiles?: TileFloor;
  readonly zones: readonly Zone[];
  readonly roads: readonly Road[];
  readonly parcels: readonly Parcel[];
  readonly obstacles: readonly Obstacle[];
}

const AREA_KIND: Readonly<Record<ZoneKind, MatArea['kind']>> = {
  goal: 'target',
  'keep-out': 'avoid',
  start: 'start',
  plain: 'other',
};

/** The mat the simulation and the 3D view take, with the robot standing at `start`. */
export function sceneMat(id: string, name: string, scene: Scene, start: MatPlacement): Mat {
  const zones: MatArea[] = scene.zones.map((zone) => ({
    id: zone.id,
    name: zone.label,
    kind: AREA_KIND[zone.kind],
    xMm: zone.xMm,
    yMm: zone.yMm,
    widthMm: zone.widthMm,
    heightMm: zone.heightMm,
  }));
  const parcels: MatArea[] = scene.parcels.map((parcel) => ({
    id: parcel.id,
    name: parcel.label,
    kind: 'object',
    xMm: parcel.xMm - parcel.sizeMm / 2,
    yMm: parcel.yMm - parcel.sizeMm / 2,
    widthMm: parcel.sizeMm,
    heightMm: parcel.sizeMm,
    solid: { shape: 'box', heightMm: parcel.heightMm, massG: parcel.massG, fixed: false },
  }));
  const obstacles: MatArea[] = scene.obstacles.map((block) => ({
    id: block.id,
    name: block.label,
    kind: 'object',
    xMm: block.xMm - block.lengthMm / 2,
    yMm: block.yMm - block.widthMm / 2,
    widthMm: block.lengthMm,
    heightMm: block.widthMm,
    solid: { shape: 'box', heightMm: block.heightMm, massG: null, fixed: true },
  }));
  return {
    id,
    name,
    widthMm: scene.widthMm,
    heightMm: scene.heightMm,
    source: { kind: 'image', fileName: `${id}.png`, page: 1, pageCount: 1, sizeFrom: 'typed' },
    rulesId: null,
    areas: [...zones, ...parcels, ...obstacles],
    placement: start,
    lines: [],
    lineId: null,
    walls: scene.walls,
  };
}

/** The distance from (px, py) to the segment a-b. */
function segmentDistance(
  px: number,
  py: number,
  a: readonly [number, number],
  b: readonly [number, number],
): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length2 = dx * dx + dy * dy;
  const t =
    length2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / length2));
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}

/** How much of its colour a faded zone keeps (a flag the robot has passed): about 2 in 5. */
export const FADED_SHARE = 0.4;

/** A zone's colour faded: `FADED_SHARE` of it over the mat's white. */
export function fadedRgb(colour: SceneColour): readonly [number, number, number] {
  const rgb = SCENE_RGB[colour];
  const mix = (k: 0 | 1 | 2) => Math.round(MAT_RGB[k] + (rgb[k] - MAT_RGB[k]) * FADED_SHARE);
  return [mix(0), mix(1), mix(2)];
}

/**
 * The part of the mat a zone covers, as a mat of its own with the zone's bottom-left corner at
 * the origin: every zone and road moved with it, so its picture (`scenePixels`) is the mat's
 * picture there. No grid: the zone covers it.
 */
export function sceneUnder(scene: Scene, zone: Zone): Scene {
  return {
    ...scene,
    widthMm: zone.widthMm,
    heightMm: zone.heightMm,
    grid: false,
    zones: scene.zones.map((each) => ({
      ...each,
      xMm: each.xMm - zone.xMm,
      yMm: each.yMm - zone.yMm,
    })),
    roads: scene.roads.map((road) => ({
      ...road,
      points: road.points.map(([x, y]) => [x - zone.xMm, y - zone.yMm] as const),
    })),
  };
}

const NONE: ReadonlySet<string> = new Set();

/**
 * The mat's picture, `perMm` pixels per millimetre, row 0 at the mat's top: white, then the
 * zones, then the roads over them. Each pixel takes the colour at its middle. Parcels and blocks
 * are not drawn: they stand on the mat. The zones whose ids are in `faded` are drawn faded
 * (`fadedRgb`): only for the eye, never for the robot's sensors.
 */
export function scenePixels(
  scene: Scene,
  perMm = 1,
  faded: ReadonlySet<string> = NONE,
  grid: GridLine = GRID_LINE,
): MatPixels {
  const width = Math.max(1, Math.round(scene.widthMm * perMm));
  const height = Math.max(1, Math.round(scene.heightMm * perMm));
  const data = new Uint8ClampedArray(width * height * 4);
  const paint = (col: number, row: number, rgb: readonly [number, number, number]) => {
    const i = (row * width + col) * 4;
    data[i] = rgb[0];
    data[i + 1] = rgb[1];
    data[i + 2] = rgb[2];
    data[i + 3] = 255;
  };
  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width; col += 1) paint(col, row, MAT_RGB);
  }
  /** The pixels whose middles fall in x0..x1, y0..y1 (mm), as columns and rows. */
  const span = (x0: number, x1: number, y0: number, y1: number) => ({
    c0: Math.max(0, Math.ceil(x0 * perMm - 0.5)),
    c1: Math.min(width - 1, Math.floor(x1 * perMm - 0.5)),
    r0: Math.max(0, Math.ceil((scene.heightMm - y1) * perMm - 0.5)),
    r1: Math.min(height - 1, Math.floor((scene.heightMm - y0) * perMm - 0.5)),
  });
  if (scene.grid) {
    const half = grid.widthMm / 2;
    for (let mm = GRID_MM; mm < Math.max(scene.widthMm, scene.heightMm); mm += GRID_MM) {
      const across = span(mm - half, mm + half, 0, scene.heightMm);
      for (let row = across.r0; row <= across.r1; row += 1) {
        for (let col = across.c0; col <= across.c1; col += 1) paint(col, row, grid.rgb);
      }
      const along = span(0, scene.widthMm, mm - half, mm + half);
      for (let row = along.r0; row <= along.r1; row += 1) {
        for (let col = along.c0; col <= along.c1; col += 1) paint(col, row, grid.rgb);
      }
    }
  }
  if (scene.tiles) {
    const { xMm, yMm, columns, rows, sizeMm } = scene.tiles;
    const line = (x0: number, x1: number, y0: number, y1: number) => {
      const { c0, c1, r0, r1 } = span(x0, x1, y0, y1);
      for (let row = r0; row <= r1; row += 1) {
        for (let col = c0; col <= c1; col += 1) paint(col, row, GRID_RGB);
      }
    };
    for (let k = 0; k <= columns; k += 1) {
      line(xMm + k * sizeMm - 0.5, xMm + k * sizeMm + 0.5, yMm, yMm + rows * sizeMm);
    }
    for (let k = 0; k <= rows; k += 1) {
      line(xMm, xMm + columns * sizeMm, yMm + k * sizeMm - 0.5, yMm + k * sizeMm + 0.5);
    }
  }
  for (const zone of scene.zones.filter((each) => !each.hidden)) {
    const { c0, c1, r0, r1 } = span(
      zone.xMm,
      zone.xMm + zone.widthMm,
      zone.yMm,
      zone.yMm + zone.heightMm,
    );
    const rgb = faded.has(zone.id) ? fadedRgb(zone.colour) : SCENE_RGB[zone.colour];
    for (let row = r0; row <= r1; row += 1) {
      for (let col = c0; col <= c1; col += 1) paint(col, row, rgb);
    }
  }
  for (const road of scene.roads) {
    const half = road.widthMm / 2;
    // Each piece from one point to the next (a road of one point is a dot).
    const pieces = road.points.map((a, k) => [a, road.points[k + 1] ?? a] as const);
    for (const [a, b] of road.points.length > 1 ? pieces.slice(0, -1) : pieces) {
      const { c0, c1, r0, r1 } = span(
        Math.min(a[0], b[0]) - half,
        Math.max(a[0], b[0]) + half,
        Math.min(a[1], b[1]) - half,
        Math.max(a[1], b[1]) + half,
      );
      for (let row = r0; row <= r1; row += 1) {
        const y = scene.heightMm - (row + 0.5) / perMm;
        for (let col = c0; col <= c1; col += 1) {
          const x = (col + 0.5) / perMm;
          if (segmentDistance(x, y, a, b) <= half) paint(col, row, ROAD_RGB);
        }
      }
    }
  }
  return { width, height, data };
}

/** What is at a point of the mat: the top zone there, or `null`. */
export function zoneAt(scene: Scene, xMm: number, yMm: number): Zone | null {
  for (let k = scene.zones.length - 1; k >= 0; k -= 1) {
    const zone = scene.zones[k]!;
    if (
      xMm >= zone.xMm &&
      xMm <= zone.xMm + zone.widthMm &&
      yMm >= zone.yMm &&
      yMm <= zone.yMm + zone.heightMm
    ) {
      return zone;
    }
  }
  return null;
}
