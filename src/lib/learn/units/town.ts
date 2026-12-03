/**
 * Parcel Town (ADR 0022): what the early units' mats are made of. Each mat is 1200 × 900 mm with a
 * faint line every 100 mm, so distances can be counted, and no walls.
 */
import type { Scene, Zone } from '../scene';

export const TOWN_W = 1200;
export const TOWN_H = 900;

export const zone = (
  id: string,
  label: string,
  kind: Zone['kind'],
  colour: Zone['colour'],
  xMm: number,
  yMm: number,
  widthMm: number,
  heightMm: number,
): Zone => ({ id, label, kind, colour, xMm, yMm, widthMm, heightMm });

/** The depot, under the robot at the start: 240 × 160 mm around (x, y). */
export const depot = (x: number, y: number) =>
  zone('depot', 'Depot', 'start', 'grey', x - 120, y - 80, 240, 160);

/** A flag to pass on the way: 100 × 100 mm around (x, y). */
export const flag = (id: string, label: string, x: number, y: number) =>
  zone(id, label, 'plain', 'yellow', x - 50, y - 50, 100, 100);

export const town = (zones: Zone[], extra: Partial<Scene> = {}): Scene => ({
  widthMm: TOWN_W,
  heightMm: TOWN_H,
  walls: false,
  grid: true,
  zones,
  roads: [],
  parcels: [],
  obstacles: [],
  ...extra,
});
