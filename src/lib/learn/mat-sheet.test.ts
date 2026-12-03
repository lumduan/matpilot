import { describe, expect, it } from 'vitest';
import { levelById } from './course';
import { facingWords, matSheet } from './mat-sheet';

describe('a level’s mat in words', () => {
  it('lists the areas, lines and parcels with their sizes and places, and the robot', () => {
    const level = levelById('mission-3')!;
    const sheet = matSheet(level.scene, level.start);
    expect(sheet.mat).toBe('1200 × 900 mm, white');
    expect(sheet.items).toContainEqual({
      what: 'start area',
      looks: 'grey, 240 × 160 mm',
      place: 'from 80 to 320 mm across, 220 to 380 mm up',
    });
    expect(sheet.items.find((item) => item.what === 'black line that bends')?.looks).toBe(
      '20 mm wide',
    );
    expect(sheet.items).toContainEqual({
      what: 'black line',
      looks: '20 mm wide',
      place: 'from 640 across, 700 up to 760 across, 700 up',
    });
    expect(sheet.items).toContainEqual({
      what: 'parcel',
      looks: 'yellow, a box 32 × 32 mm and 40 mm tall, about 40 g',
      place: 'its middle at 700 across, 750 up',
    });
    expect(sheet.robot).toBe(
      'the middle between its wheels at 300 across, 300 up, facing right (along the mat)',
    );
  });

  it('leaves out the places the mat does not draw', () => {
    const level = levelById('sensors-1')!;
    const whats = matSheet(level.scene, level.start).items.map((item) => item.what);
    expect(whats).toContain('red line');
    expect(whats.filter((what) => what === 'red line')).toHaveLength(1);
  });

  it('says the grid and the walls', () => {
    expect(matSheet(levelById('moves-1')!.scene, levelById('moves-1')!.start).mat).toContain(
      '100 mm grid',
    );
    expect(matSheet(levelById('sure-2')!.scene, levelById('sure-2')!.start).mat).toContain('wall');
  });

  it('says which way the robot faces', () => {
    expect(facingWords(0)).toBe('facing right (along the mat)');
    expect(facingWords(90)).toBe('facing up the mat');
    expect(facingWords(-90)).toBe('facing down the mat');
    expect(facingWords(96)).toBe('facing up the mat, turned 6° to the left');
    expect(facingWords(84)).toBe('facing up the mat, turned 6° to the right');
  });
});
