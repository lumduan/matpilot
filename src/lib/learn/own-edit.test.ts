import { describe, expect, it } from 'vitest';
import { addPiece, moveHandle, movePiece, removePiece, samePiece, snap } from './own-edit';
import { newOwnLevel } from './own-level';

const NOW = '2026-12-04T10:00:00.000Z';

describe('editing a made level’s mat', () => {
  it('adds a piece of each kind, chosen', () => {
    let level = newOwnLevel('own-abcd1234', NOW);
    for (const kind of ['zone', 'road', 'parcel', 'obstacle'] as const) {
      const added = addPiece(level, kind);
      level = added.level;
      expect(added.piece.kind).toBe(kind);
    }
    expect(level.scene.zones).toHaveLength(1);
    expect(level.scene.roads).toHaveLength(1);
    expect(level.scene.parcels).toHaveLength(1);
    expect(level.scene.obstacles).toHaveLength(1);
    expect(samePiece({ kind: 'road', index: 0 }, { kind: 'road', index: 0 })).toBe(true);
    expect(samePiece({ kind: 'road', index: 0 }, null)).toBe(false);
  });

  it('calls new pieces by the names it is given, else in English', () => {
    const empty = newOwnLevel('own-abcd1234', NOW);
    const names = { zone: 'พื้นที่สีเขียว', parcel: 'พัสดุสีน้ำเงิน', obstacle: 'ตึก' };
    const { scene } = (['zone', 'parcel', 'obstacle'] as const).reduce(
      (level, kind) => addPiece(level, kind, names).level,
      empty,
    );
    expect(scene.zones[0]!.label).toBe('พื้นที่สีเขียว');
    expect(scene.parcels[0]!.label).toBe('พัสดุสีน้ำเงิน');
    expect(scene.obstacles[0]!.label).toBe('ตึก');
    expect(addPiece(empty, 'zone').level.scene.zones[0]!.label).toBe('Green area');
  });

  it('moves pieces in steps, and keeps them on the mat', () => {
    const { level, piece } = addPiece(newOwnLevel('own-abcd1234', NOW), 'zone');
    const zone = level.scene.zones[0]!;
    const moved = movePiece(level, piece, snap(104), snap(-36));
    expect(moved.scene.zones[0]).toMatchObject({ xMm: zone.xMm + 100, yMm: zone.yMm - 40 });
    const far = movePiece(level, piece, 5000, -5000);
    expect(far.scene.zones[0]).toMatchObject({ xMm: 1200 - zone.widthMm, yMm: 0 });
    // A line moves whole, as far as its last point stays on the mat.
    const road = addPiece(level, 'road');
    const slid = movePiece(road.level, road.piece, 5000, 0);
    const xs = slid.scene.roads[0]!.points.map(([x]) => x);
    expect(Math.max(...xs)).toBe(1200);
    expect(movePiece(level, { kind: 'robot' }, -5000, 0).start.xMm).toBe(1);
  });

  it('sizes a zone by its corner, bends a line, and turns the robot in 15° steps', () => {
    const { level } = addPiece(newOwnLevel('own-abcd1234', NOW), 'zone');
    const zone = level.scene.zones[0]!;
    const sized = moveHandle(
      level,
      { kind: 'zone-corner', id: zone.id },
      zone.xMm + 303,
      zone.yMm + 5,
    );
    expect(sized.scene.zones[0]).toMatchObject({ widthMm: 300, heightMm: 20 });
    const road = addPiece(level, 'road').level;
    const bent = moveHandle(road, { kind: 'road-point', index: 0, point: 1 }, 604, 801);
    expect(bent.scene.roads[0]!.points[1]).toEqual([600, 800]);
    const start = level.start;
    const up = moveHandle(level, { kind: 'robot-heading' }, start.xMm + 3, start.yMm + 100);
    expect(up.start.headingDeg).toBe(90);
    const back = moveHandle(level, { kind: 'robot-heading' }, start.xMm - 100, start.yMm - 1);
    expect(back.start.headingDeg).toBe(180);
  });

  it('removes a piece with the goals that name it', () => {
    const { level, piece } = addPiece(newOwnLevel('own-abcd1234', NOW), 'zone');
    const zone = level.scene.zones[0]!;
    const withGoals = {
      ...level,
      goals: [{ kind: 'robot-in' as const, zone: zone.id }, { kind: 'no-bump' as const }],
    };
    expect(removePiece(withGoals, piece).goals).toEqual([{ kind: 'no-bump' }]);
    expect(removePiece(withGoals, { kind: 'robot' })).toBe(withGoals);
  });
});
