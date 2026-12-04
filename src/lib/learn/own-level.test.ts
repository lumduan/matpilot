import { describe, expect, it } from 'vitest';
import { move, repeat, turn } from './blocks';
import { startWorkspace } from './level';
import { OWN_BLOCKS, allowedTypes, ownToolbox } from './own-blocks';
import {
  GOAL_KIND_WORDS,
  OWN_ID,
  UNPROVED_BEST,
  copyOf,
  fitScene,
  goalOfKind,
  fingerprint,
  goalSentence,
  headingWords,
  isProved,
  levelProblems,
  newObstacle,
  newOwnId,
  newOwnLevel,
  newParcel,
  newRoad,
  newZone,
  ownToLevel,
  withProof,
  type OwnLevel,
} from './own-level';
import { programShape, programWorkspace } from './program';

const NOW = '2026-12-04T10:00:00.000Z';
/** About the course robot's outline (../robots/shape.ts footprint), mm. */
const OUTLINE = { minX: -70, maxX: 110, minY: -65, maxY: 65 };

/** A level with a green zone to reach. */
function reach(): OwnLevel {
  const empty = newOwnLevel('own-abcd1234', NOW);
  const zone = { ...newZone(empty.scene), xMm: 800, yMm: 350 };
  return {
    ...empty,
    scene: { ...empty.scene, zones: [zone] },
    goals: [{ kind: 'robot-in', zone: zone.id }],
  };
}

describe('a new made level', () => {
  it('has an id the files accept, and starts with move and turn on a town mat', () => {
    const id = newOwnId();
    expect(id).toMatch(OWN_ID);
    const level = newOwnLevel(id, NOW);
    expect(level.blocks).toEqual(['move', 'turn']);
    expect(level.scene).toMatchObject({ widthMm: 1200, heightMm: 900, grid: true, walls: false });
    // Not playable yet: it has no goal.
    expect(levelProblems(level)).toEqual(['Add at least one goal.']);
  });

  it('gives each new piece its own id, on the mat', () => {
    let scene = newOwnLevel('own-abcd1234', NOW).scene;
    const first = newZone(scene);
    scene = { ...scene, zones: [first] };
    const second = newZone(scene, 'red');
    expect([first.id, second.id]).toEqual(['zone-1', 'zone-2']);
    expect(second.label).toBe('Red area');
    for (const zone of [first, second]) {
      expect(zone.xMm + zone.widthMm).toBeLessThanOrEqual(scene.widthMm);
      expect(zone.yMm).toBeGreaterThanOrEqual(0);
    }
    expect(newParcel(scene)).toMatchObject({ id: 'parcel-1', sizeMm: 32, heightMm: 40 });
    expect(newObstacle(scene)).toMatchObject({ id: 'block-1', lengthMm: 60, widthMm: 200 });
    const road = newRoad(scene);
    expect(road.widthMm).toBe(20);
    expect(road.points).toHaveLength(2);
  });
});

describe('a made level as a course level', () => {
  it('offers its chosen blocks, starts from its program, and earns three stars until proved', () => {
    const level = {
      ...reach(),
      kind: 'fix' as const,
      program: programWorkspace([move(300), turn(90)]),
    };
    const played = ownToLevel(level);
    expect(played.unit).toBe('own');
    expect(played.blocks.map((item) => item.type)).toEqual(['mp_move', 'mp_move_turn']);
    expect(programShape(startWorkspace(played)).blocks).toHaveLength(2);
    expect(played.best).toBe(UNPROVED_BEST);
    expect(played.goal).toBe('Stop in the Green area.');
    // The course's 30 s needs no words; a time of its own does.
    expect(played.seconds).toBeUndefined();
    expect(ownToLevel({ ...level, seconds: 90 }).seconds).toBe(90);
  });

  it('is proved by a passing program, until something that decides a pass changes', () => {
    const level = reach();
    const proved = {
      ...level,
      solution: programWorkspace([move(700)]),
      provedFor: fingerprint(level),
    };
    expect(isProved(proved)).toBe(true);
    expect(ownToLevel(proved).best).toBe(1);
    // Words do not undo the proof.
    expect(isProved({ ...proved, title: 'Go green', story: 'Off you go.', hints: ['Far'] })).toBe(
      true,
    );
    // The mat, the goals, the blocks and the time do.
    const moved = proved.scene.zones.map((zone) => ({ ...zone, xMm: zone.xMm + 10 }));
    expect(isProved({ ...proved, scene: { ...proved.scene, zones: moved } })).toBe(false);
    expect(isProved({ ...proved, goals: [] })).toBe(false);
    expect(isProved({ ...proved, blocks: ['move'] })).toBe(false);
    expect(isProved({ ...proved, seconds: 60 })).toBe(false);
  });

  it('reads the same however its objects’ keys are ordered', () => {
    const level = reach();
    const zone = level.scene.zones[0]!;
    const reordered = {
      ...level,
      scene: {
        ...level.scene,
        zones: [
          {
            heightMm: zone.heightMm,
            widthMm: zone.widthMm,
            yMm: zone.yMm,
            xMm: zone.xMm,
            colour: zone.colour,
            kind: zone.kind,
            label: zone.label,
            id: zone.id,
          },
        ],
      },
    };
    expect(fingerprint(reordered)).toBe(fingerprint(level));
  });

  it('says its goals as a sentence when the maker wrote none', () => {
    const level = reach();
    const both = {
      ...level,
      goals: [
        ...level.goals,
        { kind: 'no-bump' as const },
        { kind: 'facing' as const, headingDeg: 90, withinDeg: 15 },
      ],
    };
    expect(goalSentence(both)).toBe(
      'Stop in the Green area, never bump into a block or the wall and end facing up the mat (↑).',
    );
    expect(headingWords(-90)).toBe('down the mat (↓)');
    expect(headingWords(45)).toBe('45° on the mat');
  });
});

describe('a made level’s problems', () => {
  it('names a goal whose zone or parcel is gone, and a claw goal without the claw', () => {
    const level = reach();
    const broken = {
      ...level,
      goals: [
        { kind: 'robot-in' as const, zone: 'zone-9' },
        { kind: 'carried' as const, parcel: 'parcel-1' },
      ],
    };
    expect(levelProblems(broken)).toEqual([
      'Goal 1: choose a zone.',
      'Goal 2: choose a parcel.',
      'Goal 2: carrying needs the “close the claw” block.',
    ]);
  });

  it('finds the robot off the mat, or on a block, with its outline', () => {
    const level = reach();
    expect(levelProblems({ ...level, start: { xMm: -5, yMm: 100, headingDeg: 0 } })).toEqual([
      'The robot must start on the mat.',
    ]);
    expect(
      levelProblems({ ...level, start: { xMm: 40, yMm: 450, headingDeg: 0 } }, OUTLINE),
    ).toEqual(['Part of the robot is off the mat at the start: move it in.']);
    const block = { ...newObstacle(level.scene), xMm: 260, yMm: 450 };
    const blocked = { ...level, scene: { ...level.scene, obstacles: [block] } };
    expect(levelProblems(blocked, OUTLINE)).toEqual([
      'The robot starts on top of the block: move one of them.',
    ]);
    // Turned to face up, the robot's front clears the block.
    const away = { ...blocked, start: { ...blocked.start, xMm: 150, headingDeg: 90 } };
    expect(levelProblems(away, OUTLINE)).toEqual([]);
  });

  it('asks a Fix the bug level for its program, and the variable blocks for a variable', () => {
    const level = reach();
    expect(levelProblems({ ...level, kind: 'fix' })).toEqual([
      'A Fix the bug level starts with a program: make one in ▶ Try it and press “Use these blocks as the starting program”.',
    ]);
    expect(levelProblems({ ...level, blocks: [...level.blocks, 'variables'] })).toEqual([
      'Name a variable for the variable blocks.',
    ]);
    // A starting program with a block no longer offered.
    const program = programWorkspace([move(100), turn(90)]);
    expect(levelProblems({ ...level, kind: 'fix', program, blocks: ['move'] })).toHaveLength(1);
  });
});

describe('the blocks a made level offers', () => {
  it('has each id once, and every block of the course’s first units', () => {
    const ids = OWN_BLOCKS.map((block) => block.id);
    expect(new Set(ids).size).toBe(ids.length);
    const types = ownToolbox(ids, ['count']).map((item) => item.type);
    for (const type of ['mp_move', 'mp_move_turn', 'controls_repeat_ext', 'controls_if']) {
      expect(types).toContain(type);
    }
  });

  it('allows the blocks offered and their numbers, and nothing else', () => {
    const allowed = allowedTypes(['move', 'turn'], []);
    expect([...allowed].sort()).toEqual(
      ['math_number', 'mp_move', 'mp_move_turn', 'mp_program', 'mp_turn_angle'].sort(),
    );
  });

  it('keeps its proof when copied', () => {
    const level = reach();
    const proved = {
      ...level,
      solution: programWorkspace([move(700)]),
      provedFor: fingerprint(level),
    };
    const copy = copyOf(proved, 'own-zzzz9999', NOW);
    expect(copy.title).toBe('My level (copy)');
    expect(isProved(copy)).toBe(true);
  });
});

describe('changing a made level', () => {
  it('moves every piece onto a smaller mat', () => {
    const level = reach();
    const smaller = fitScene({
      ...level,
      scene: { ...level.scene, widthMm: 600, heightMm: 400 },
      start: { xMm: 900, yMm: 800, headingDeg: 0 },
    });
    const zone = smaller.scene.zones[0]!;
    expect(zone.xMm + zone.widthMm).toBeLessThanOrEqual(600);
    expect(zone.yMm + zone.heightMm).toBeLessThanOrEqual(400);
    expect(smaller.start).toEqual({ xMm: 599, yMm: 399, headingDeg: 0 });
    expect(levelProblems(smaller)).toEqual([]);
  });

  it('keeps the proof with the fewest blocks', () => {
    const level = reach();
    const once = withProof(level, programWorkspace([move(300), move(400)]), NOW);
    expect(ownToLevel(once).best).toBe(2);
    expect(withProof(once, programWorkspace([move(300), move(200), move(200)]), NOW)).toBe(once);
    expect(ownToLevel(withProof(once, programWorkspace([move(700)]), NOW)).best).toBe(1);
    // A program with a block the level does not offer (left in the editor) proves nothing.
    expect(withProof(level, programWorkspace([repeat(2, [move(350)])]), NOW)).toBe(level);
  });

  it('makes a goal of each kind from the mat’s pieces', () => {
    const level = { ...reach(), blocks: ['move', 'turn', 'repeat'] };
    for (const [kind] of GOAL_KIND_WORDS) {
      const goal = goalOfKind(kind, level);
      expect(goal.kind).toBe(kind);
    }
    expect(goalOfKind('robot-in', level)).toEqual({ kind: 'robot-in', zone: 'zone-1' });
    expect(goalOfKind('uses', level)).toEqual({ kind: 'uses', block: 'mp_move', name: 'move' });
    // Changing a goal's kind keeps its zone.
    expect(goalOfKind('avoid', level, { kind: 'visit', zone: 'zone-7' })).toEqual({
      kind: 'avoid',
      zone: 'zone-7',
    });
  });
});
