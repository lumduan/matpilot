import { describe, expect, it } from 'vitest';
import { contrast, inkOn } from '@/lib/mats/area-colour';
import { NEW_ITEMS, type NewItemKind } from '@/lib/mats/path';
import { MOVE_PICTURES, PANEL_COLOURS, pictureOfMove } from './panel-pictures';

/** The side panel's pictures (the maintainer's ask of 2026-12-30). */
describe('the Mats panel’s pictures', () => {
  it.each(Object.entries(PANEL_COLOURS))('%s (%s) shows what is drawn on it at 3:1', (_, fill) => {
    expect(contrast(fill, inkOn(fill))).toBeGreaterThanOrEqual(3);
  });

  it('draws a move in the list as the button that adds it', () => {
    for (const [kind, item] of Object.entries(NEW_ITEMS)) {
      expect(pictureOfMove(item), kind).toEqual(MOVE_PICTURES[kind as NewItemKind]);
    }
  });

  it('gives each group of moves a colour of its own', () => {
    const groups: NewItemKind[] = ['forward', 'turn', 'follow', 'wall', 'speed', 'wait'];
    expect(new Set(groups.map((kind) => MOVE_PICTURES[kind].colour)).size).toBe(groups.length);
  });

  it('turns the arrow the way the robot turns, and a point is blue as a drive is', () => {
    expect(pictureOfMove({ kind: 'turn', degrees: -45 }).name).toBe('turnLeft');
    expect(pictureOfMove({ kind: 'turn', degrees: 45 }).name).toBe('turnRight');
    const point = { kind: 'point', xMm: 1, yMm: 2 } as const;
    expect(pictureOfMove(point).colour).toBe(PANEL_COLOURS.forward);
    expect(pictureOfMove({ ...point, backward: true }).colour).toBe(PANEL_COLOURS.backward);
  });
});
