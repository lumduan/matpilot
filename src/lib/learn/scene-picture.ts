/**
 * A Learn level's mat as a picture for the 3D view (ADR 0022): the shapes the robot's sensors
 * read (./scene.ts), at 2 pixels per mm, with each zone's name written on it. In the browser only.
 */
import { scenePixels, type Scene } from './scene';

const PER_MM = 2;

export async function scenePicture(scene: Scene): Promise<ImageBitmap> {
  const pixels = scenePixels(scene, PER_MM);
  const canvas = document.createElement('canvas');
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw the mat.');
  context.putImageData(
    new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height),
    0,
    0,
  );
  // The zones' names, white on their colour, in the zone's top-left corner.
  for (const zone of scene.zones.filter((each) => !each.hidden)) {
    const size = Math.max(18, Math.min(zone.widthMm, zone.heightMm) * PER_MM * 0.16);
    context.font = `700 ${size}px system-ui, sans-serif`;
    context.textBaseline = 'top';
    context.fillStyle =
      zone.colour === 'yellow' ? 'rgba(40, 32, 0, 0.85)' : 'rgba(255, 255, 255, 0.95)';
    const x = zone.xMm * PER_MM + size * 0.4;
    const y = (scene.heightMm - zone.yMm - zone.heightMm) * PER_MM + size * 0.35;
    context.fillText(zone.label, x, y, zone.widthMm * PER_MM - size * 0.8);
  }
  return createImageBitmap(canvas);
}
