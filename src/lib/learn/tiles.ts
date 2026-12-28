/**
 * A floor of tiles to clean (project 6, "The robot vacuum", ADR 0033): which tiles a run cleaned,
 * and when. The robot cleans what it drives over: a tile is clean once the robot's body, taken as
 * a round brush as wide as the robot between its wheels, has passed over the tile's middle. A tile
 * whose middle is under a fixed block (the sofa) is no part of the floor.
 *
 * One rule for the `clean` goal (./check.ts), the tiles the page shows clean as the run plays
 * (./dust-picture.ts) and its count, so they cannot disagree.
 */
import type { Frame } from '../sim/engine';
import type { Scene, TileFloor } from './scene';

/** Half the width of the robot, mm: how far from its middle it cleans. */
export const BRUSH_MM = 63;

/** A tile of the floor: its column and row, from the bottom-left corner, and its middle. */
export interface Tile {
  readonly column: number;
  readonly row: number;
  readonly xMm: number;
  readonly yMm: number;
}

/** The floor's tiles that can be cleaned, row by row from the bottom; none without a floor. */
export function floorTiles(scene: Scene): Tile[] {
  const floor = scene.tiles;
  if (!floor) return [];
  const covered = (x: number, y: number) =>
    scene.obstacles.some(
      (block) =>
        Math.abs(x - block.xMm) <= block.lengthMm / 2 &&
        Math.abs(y - block.yMm) <= block.widthMm / 2,
    );
  const tiles: Tile[] = [];
  for (let row = 0; row < floor.rows; row += 1) {
    for (let column = 0; column < floor.columns; column += 1) {
      const xMm = floor.xMm + (column + 0.5) * floor.sizeMm;
      const yMm = floor.yMm + (row + 0.5) * floor.sizeMm;
      if (!covered(xMm, yMm)) tiles.push({ column, row, xMm, yMm });
    }
  }
  return tiles;
}

/** A floor's tiles, and when a run cleaned each, ms; `null` for one it did not. */
export interface Cleaning {
  readonly floor: TileFloor;
  readonly tiles: readonly Tile[];
  readonly at: readonly (number | null)[];
}

/** What a run cleaned of a scene's floor; `null` for a scene without one. */
export function cleaningOf(scene: Scene, frames: readonly Frame[]): Cleaning | null {
  if (!scene.tiles) return null;
  const tiles = floorTiles(scene);
  const at: (number | null)[] = tiles.map(() => null);
  let left = tiles.length;
  for (const { t, pose } of frames) {
    if (left === 0) break;
    for (let k = 0; k < tiles.length; k += 1) {
      if (at[k] !== null) continue;
      const tile = tiles[k]!;
      if (Math.hypot(tile.xMm - pose.xMm, tile.yMm - pose.yMm) <= BRUSH_MM) {
        at[k] = t;
        left -= 1;
      }
    }
  }
  return { floor: scene.tiles, tiles, at };
}

/** How many tiles were clean at `time`, ms of the run (by its end when not given). */
export const cleanCount = (cleaning: Cleaning, time = Infinity): number =>
  cleaning.at.reduce<number>((sum, at) => sum + (at !== null && at <= time ? 1 : 0), 0);
