import { describe, expect, it } from 'vitest';
import { LEVELS } from './course';
import { levelTrials } from './level';
import { townProps } from './town-props';

describe('Parcel Town in 3D', () => {
  it('stands every prop on the mat, and no house where a robot stops', () => {
    for (const level of LEVELS) {
      for (const trial of levelTrials(level)) {
        const { scene } = trial;
        for (const prop of townProps(scene, trial.start ?? level.start)) {
          expect(prop.xMm, level.id).toBeGreaterThan(0);
          expect(prop.xMm, level.id).toBeLessThan(scene.widthMm);
          expect(prop.yMm, level.id).toBeGreaterThan(0);
          expect(prop.yMm, level.id).toBeLessThan(scene.heightMm);
          if (prop.kind !== 'house') continue;
          // Not inside a zone the robot must reach.
          for (const zone of scene.zones.filter((each) => each.kind === 'goal')) {
            const inside =
              prop.xMm > zone.xMm &&
              prop.xMm < zone.xMm + zone.widthMm &&
              prop.yMm > zone.yMm &&
              prop.yMm < zone.yMm + zone.heightMm;
            expect(inside, `${level.id}: a house in ${zone.id}`).toBe(false);
          }
        }
      }
    }
  });

  it('gives the first level its house, and the flower bed its flowers', () => {
    const kinds = (id: string) =>
      townProps(LEVELS.find((level) => level.id === id)!.scene).map((prop) => prop.kind);

    expect(kinds('moves-1')).toEqual(['house']);
    expect(kinds('moves-5')).toContain('flower');
    expect(kinds('loops-3')).toContain('tree');
    expect(kinds('loops-5')).toContain('building');
  });

  it('stands a house on the side of its zone away from the robot’s start', () => {
    // The Blue house above the street and the Green house below it, the robot starting on the
    // street to their left: neither house stands between the street and its zone.
    const level = LEVELS.find((each) => each.id === 'sensors-2')!;
    const houses = townProps(level.scene, level.start).filter((prop) => prop.kind === 'house');
    for (const house of houses) {
      expect(house.yMm > 250 && house.yMm < 650, `${house.xMm}, ${house.yMm}`).toBe(false);
    }
  });
});
