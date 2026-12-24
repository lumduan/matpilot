import { describe, expect, it } from 'vitest';
import type { Frame } from '../sim/engine';
import type { Obstacle, Scene } from './scene';
import { GRID_RGB, scenePixels } from './scene';
import { BRUSH_MM, cleanCount, cleaningOf, floorTiles } from './tiles';

const scene = (obstacles: readonly Obstacle[] = []): Scene => ({
  widthMm: 400,
  heightMm: 300,
  walls: true,
  zones: [],
  roads: [],
  parcels: [],
  obstacles,
  tiles: { xMm: 50, yMm: 50, columns: 3, rows: 2, sizeMm: 100 },
});
const at = (t: number, xMm: number, yMm: number): Frame =>
  ({ t, pose: { xMm, yMm, headingDeg: 0 } }) as Frame;

describe('a floor of tiles (project 6, ADR 0033)', () => {
  it('has its tiles row by row from the bottom-left corner', () => {
    const tiles = floorTiles(scene());
    expect(tiles).toHaveLength(6);
    expect(tiles[0]).toEqual({ column: 0, row: 0, xMm: 100, yMm: 100 });
    expect(tiles[5]).toEqual({ column: 2, row: 1, xMm: 300, yMm: 200 });
    expect(floorTiles({ ...scene(), tiles: undefined })).toEqual([]);
    expect(cleaningOf({ ...scene(), tiles: undefined }, [])).toBeNull();
  });

  it('leaves out a tile whose middle is under a fixed block', () => {
    const sofa: Obstacle = {
      id: 'sofa',
      label: 'sofa',
      xMm: 200,
      yMm: 200,
      lengthMm: 160,
      widthMm: 120,
      heightMm: 100,
    };
    expect(floorTiles(scene([sofa])).map((tile) => [tile.column, tile.row])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [0, 1],
      [2, 1],
    ]);
  });

  it('cleans a tile when the robot passes over its middle, once, and remembers when', () => {
    const cleaning = cleaningOf(scene(), [
      at(0, 100, 100),
      at(500, 200 - BRUSH_MM - 1, 100),
      at(1000, 200 - BRUSH_MM, 100),
      at(1500, 100, 100),
      at(2000, 200, 200),
    ])!;
    expect(cleaning.at).toEqual([0, 1000, null, null, 2000, null]);
    expect(cleanCount(cleaning)).toBe(3);
    expect(cleanCount(cleaning, 999)).toBe(1);
    expect(cleanCount(cleaning, 1000)).toBe(2);
  });

  it('draws the tiles’ edges as faint as the grid’s lines', () => {
    const pixels = scenePixels(scene());
    const rgb = (x: number, y: number) => {
      const i = ((scene().heightMm - 1 - y) * pixels.width + x) * 4;
      return [...pixels.data.slice(i, i + 3)];
    };
    expect(rgb(50, 120)).toEqual([...GRID_RGB]);
    expect(rgb(150, 120)).toEqual([...GRID_RGB]);
    expect(rgb(100, 120)).not.toEqual([...GRID_RGB]);
  });
});
