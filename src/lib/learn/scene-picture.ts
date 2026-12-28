/**
 * A Learn level's mat as a picture (ADR 0022): the shapes the robot's sensors read (./scene.ts),
 * with each zone's name written on it. For the 3D view at 2 pixels per mm, and for printing the
 * mat at its real size at 4 (`sceneCanvas`). In the browser only.
 */
import {
  GRID_LINE_SEEN,
  SCENE_RGB,
  scenePixels,
  sceneUnder,
  type GridLine,
  type Scene,
  type Zone,
} from './scene';

const PER_MM = 2;
const NONE: ReadonlySet<string> = new Set();

export async function scenePicture(scene: Scene): Promise<ImageBitmap> {
  return createImageBitmap(sceneCanvas(scene, PER_MM, NONE, GRID_LINE_SEEN));
}

/**
 * The mat drawn on a canvas, `perMm` pixels to a millimetre; the zones whose ids are in `faded`
 * faded, their names dark on them.
 */
export function sceneCanvas(
  scene: Scene,
  perMm: number,
  faded: ReadonlySet<string> = NONE,
  grid?: GridLine,
): HTMLCanvasElement {
  const pixels = scenePixels(scene, perMm, faded, grid);
  const canvas = document.createElement('canvas');
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw the mat.');
  // The pixels as they are, not a copy: at 2 px/mm a mat's are some 17 MB.
  context.putImageData(
    new ImageData(pixels.data as Uint8ClampedArray<ArrayBuffer>, pixels.width, pixels.height),
    0,
    0,
  );
  // The zones' names, white on their colour, in the zone's top-left corner (or its top-right).
  for (const zone of scene.zones.filter((each) => !each.hidden)) {
    const size = Math.max(9 * perMm, Math.min(zone.widthMm, zone.heightMm) * perMm * 0.16);
    context.font = `700 ${size}px system-ui, sans-serif`;
    context.textBaseline = 'top';
    context.fillStyle =
      zone.colour === 'yellow'
        ? 'rgba(40, 32, 0, 0.85)'
        : faded.has(zone.id)
          ? 'rgba(24, 28, 34, 0.85)'
          : 'rgba(255, 255, 255, 0.95)';
    context.textAlign = zone.labelRight ? 'right' : 'left';
    const x = zone.labelRight
      ? (zone.xMm + zone.widthMm) * perMm - size * 0.4
      : zone.xMm * perMm + size * 0.4;
    const y = (scene.heightMm - zone.yMm - zone.heightMm) * perMm + size * 0.35;
    context.fillText(zone.label, x, y, zone.widthMm * perMm - size * 0.8);
  }
  return canvas;
}

/** The tick on a visited zone: white on this green, as a task done. */
const TICK_GREEN = `rgb(${SCENE_RGB.green.map((value) => Math.round(value * 0.8)).join(', ')})`;

/**
 * A zone the robot has visited (a flag it passed), as the 3D view lays it over the mat: the mat
 * under the zone with the zone faded, its name still dark and clear, and a tick in a green
 * circle in its bottom-right corner. 2 pixels per mm, as `scenePicture`.
 */
export function visitedPicture(scene: Scene, zone: Zone): HTMLCanvasElement {
  const canvas = sceneCanvas(sceneUnder(scene, zone), PER_MM, new Set([zone.id]), GRID_LINE_SEEN);
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  const radius = Math.min(zone.widthMm, zone.heightMm) * PER_MM * 0.16;
  const x = canvas.width - radius * 1.4;
  const y = canvas.height - radius * 1.4;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = TICK_GREEN;
  context.fill();
  context.lineWidth = radius * 0.14;
  context.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  context.stroke();
  context.beginPath();
  context.moveTo(x - radius * 0.45, y + radius * 0.02);
  context.lineTo(x - radius * 0.12, y + radius * 0.34);
  context.lineTo(x + radius * 0.46, y - radius * 0.3);
  context.lineWidth = radius * 0.22;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke();
  return canvas;
}
