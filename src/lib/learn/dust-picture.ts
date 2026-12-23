/**
 * The dust on a floor of tiles (project 6, ADR 0033; ./tiles.ts), as the 3D view lays it over the
 * mat: a grey patch of fluff on each tile the robot has not cleaned yet, gone once it has. One
 * picture for the whole floor, painted again when a tile's state changes. In the browser only.
 */
import type { Cleaning } from './tiles';

/** Pixels to a millimetre: soft patches need no more, and a floor is repainted as a run plays. */
const PER_MM = 0.5;

/** A number from 0 to 1 that is always the same for a tile and `salt`, so its dust never jumps. */
function chance(column: number, row: number, salt: number): number {
  const x = Math.sin(column * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
  return x - Math.floor(x);
}

export interface DustPicture {
  readonly canvas: HTMLCanvasElement;
  /**
   * Paints the floor as it was at `time`, ms of the run; whether anything changed since the last
   * time it was painted.
   */
  readonly paint: (time: number) => boolean;
}

/** The dust of a run's floor, every tile dusty until the run cleans it. */
export function dustPicture(cleaning: Cleaning): DustPicture {
  const { floor, tiles, at } = cleaning;
  const size = floor.sizeMm * PER_MM;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(floor.columns * size);
  canvas.height = Math.round(floor.rows * size);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw the dust.');
  const dusty: boolean[] = tiles.map(() => false);
  return {
    canvas,
    paint: (time) => {
      let changed = false;
      tiles.forEach((tile, k) => {
        const cleaned = at[k] ?? null;
        const now = cleaned === null || cleaned > time;
        if (now === dusty[k]) return;
        dusty[k] = now;
        changed = true;
        // A canvas has its rows from the top, the floor from the bottom.
        const x = tile.column * size;
        const y = (floor.rows - 1 - tile.row) * size;
        context.clearRect(x, y, size, size);
        if (!now) return;
        context.fillStyle = 'rgba(122, 112, 98, 0.42)';
        context.fillRect(x + 1, y + 1, size - 2, size - 2);
        for (let n = 0; n < 9; n += 1) {
          const r = size * (0.03 + 0.05 * chance(tile.column, tile.row, n));
          const inside = size - 2 * r - 2;
          context.beginPath();
          context.arc(
            x + 1 + r + inside * chance(tile.column, tile.row, n + 20),
            y + 1 + r + inside * chance(tile.column, tile.row, n + 40),
            r,
            0,
            Math.PI * 2,
          );
          context.fillStyle = n % 3 === 0 ? 'rgba(72, 64, 54, 0.6)' : 'rgba(94, 85, 73, 0.5)';
          context.fill();
        }
      });
      return changed;
    },
  };
}
