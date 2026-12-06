/**
 * A Learn level's mat as a picture (ADR 0022): the shapes the robot's sensors read (./scene.ts),
 * with each zone's name written on it. For the 3D view at 2 pixels per mm, and for printing the
 * mat at its real size at 4 (`sceneCanvas`). In the browser only.
 */
import { scenePixels, type Scene } from './scene';

const PER_MM = 2;

export async function scenePicture(scene: Scene): Promise<ImageBitmap> {
  return createImageBitmap(sceneCanvas(scene, PER_MM));
}

/** The mat drawn on a canvas, `perMm` pixels to a millimetre. */
export function sceneCanvas(scene: Scene, perMm: number): HTMLCanvasElement {
  const pixels = scenePixels(scene, perMm);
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
  // The zones' names, white on their colour, in the zone's top-left corner.
  for (const zone of scene.zones.filter((each) => !each.hidden)) {
    const size = Math.max(9 * perMm, Math.min(zone.widthMm, zone.heightMm) * perMm * 0.16);
    context.font = `700 ${size}px system-ui, sans-serif`;
    context.textBaseline = 'top';
    context.fillStyle =
      zone.colour === 'yellow' ? 'rgba(40, 32, 0, 0.85)' : 'rgba(255, 255, 255, 0.95)';
    const x = zone.xMm * perMm + size * 0.4;
    const y = (scene.heightMm - zone.yMm - zone.heightMm) * perMm + size * 0.35;
    context.fillText(zone.label, x, y, zone.widthMm * perMm - size * 0.8);
  }
  return canvas;
}
