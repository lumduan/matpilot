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
  untouchedLevel,
  addVersion,
  fromVersionView,
  newPrediction,
  playedGoals,
  removeVersion,
  renameVersion,
  versionName,
  versionView,
  versionsOf,
  needsProof,
  withProof,
  withoutProof,
  type OwnLevel,
} from './own-level';
import { levelTrials } from './level';
import { ownLevelsText, readOwnLevels } from './own-store';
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

describe('a level nobody has changed yet', () => {
  const fresh = newOwnLevel('own-aaaaaaaa', '2027-01-02T12:00:00.000Z', 'ด่านของฉัน');

  it('is known, also when it comes back from storage', () => {
    expect(untouchedLevel(fresh, 'ด่านของฉัน')).toBe(true);
    const [kept] = readOwnLevels(ownLevelsText([fresh]));
    expect(untouchedLevel(kept!, 'ด่านของฉัน')).toBe(true);
  });

  it('is not one with a name, a place on its mat, a goal or another start', () => {
    const changed: Partial<OwnLevel>[] = [
      { title: 'To the shop' },
      { scene: { ...fresh.scene, zones: [newZone(fresh.scene)] } },
      { scene: { ...fresh.scene, widthMm: 2000 } },
      { start: { ...fresh.start, headingDeg: 90 } },
      { story: 'Once' },
      { blocks: fresh.blocks.slice(1) },
    ];
    for (const change of changed)
      expect(untouchedLevel({ ...fresh, ...change }, 'ด่านของฉัน'), JSON.stringify(change)).toBe(
        false,
      );
  });
});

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
    expect(goalOfKind('visit', level, { kind: 'robot-in', zone: 'zone-7' })).toEqual({
      kind: 'visit',
      zone: 'zone-7',
    });
  });

  it('keeps off the zone no other goal wants reached, or the one made for it', () => {
    const from = reach();
    const house = from.scene.zones[0]!;
    const bed = { ...house, id: 'zone-2', label: 'flower bed' };
    const card = { ...house, id: 'zone-3', label: 'Blue card' };
    const level = (kind: 'goal' | 'keep-out'): OwnLevel => ({
      ...from,
      scene: { ...from.scene, zones: [house, card, { ...bed, kind }] },
      goals: [
        { kind: 'robot-in', zone: 'zone-1' },
        { kind: 'robot-in', zone: 'zone-1' },
      ],
    });
    const avoid = (now: OwnLevel, was = now.goals[1]) => goalOfKind('avoid', now, was);
    // Add a goal starts at the first zone, the house: another goal has it.
    expect(avoid(level('goal'))).toEqual({ kind: 'avoid', zone: 'zone-3' });
    expect(avoid(level('keep-out'))).toEqual({ kind: 'avoid', zone: 'zone-2' });
    // A zone the maker chose for this goal stays.
    const chosen = { ...level('goal'), goals: [level('goal').goals[0]!] };
    expect(avoid(chosen, { kind: 'visit', zone: 'zone-2' })).toEqual({
      kind: 'avoid',
      zone: 'zone-2',
    });
    // With one zone only there is nothing better to offer.
    expect(avoid(from, from.goals[0])).toEqual({ kind: 'avoid', zone: 'zone-1' });
  });
});

describe('versions of the mat (ADR 0023 D12)', () => {
  /** Reach the green zone, with a second version where the zone is further up. */
  function twoMats(): OwnLevel {
    const level = reach();
    const added = addVersion(level, 0);
    expect(added.index).toBe(1);
    const view = versionView(added.level, 1);
    const moved = {
      ...view,
      scene: { ...view.scene, zones: view.scene.zones.map((zone) => ({ ...zone, yMm: 600 })) },
    };
    return fromVersionView(added.level, 1, moved);
  }

  it('reads as before without them, so a proof made before them still holds', () => {
    // Recorded on main at b291150, before versions and questions were added.
    expect(fingerprint(newOwnLevel('own-aaaaaaaa', NOW))).toBe('f9ffa765-e2');
    const empty = newOwnLevel('own-aaaaaaaa', NOW);
    const zone = newZone(empty.scene);
    const withGoal: OwnLevel = {
      ...empty,
      scene: { ...empty.scene, zones: [zone] },
      goals: [{ kind: 'robot-in', zone: zone.id }],
    };
    expect(fingerprint(withGoal)).toBe('e2d28485-179');
  });

  it('are copied from the version shown, edited one at a time, and put back in their place', () => {
    const level = twoMats();
    expect(versionsOf(level).map((_, k) => versionName(level, k))).toEqual([
      'The mat',
      'Version 2',
    ]);
    expect(level.scene.zones[0]!.yMm).toBe(350);
    expect(level.trials[0]!.scene.zones[0]!.yMm).toBe(600);
    expect(level.trials[0]!.goals).toEqual(level.goals);
    // The first version's view is the level itself.
    expect(versionView(level, 0)).toBe(level);
    const named = renameVersion(renameVersion(level, 0, 'Low'), 1, 'High');
    expect(versionsOf(named).map((_, k) => versionName(named, k))).toEqual(['Low', 'High']);
  });

  it('share the mat’s size, grid and walls', () => {
    const level = twoMats();
    const view = versionView(level, 1);
    const walled = fromVersionView(level, 1, {
      ...view,
      scene: { ...view.scene, walls: true, widthMm: 1000 },
    });
    expect(walled.scene.walls).toBe(true);
    expect(walled.scene.widthMm).toBe(1000);
    expect(walled.trials[0]!.scene).toMatchObject({ walls: true, widthMm: 1000 });
    // A smaller mat moves every version's pieces on.
    const small = fitScene(
      fromVersionView(level, 0, { ...level, scene: { ...level.scene, widthMm: 700 } }),
    );
    for (const version of versionsOf(small)) {
      const zone = version.scene.zones[0]!;
      expect(zone.xMm + zone.widthMm).toBeLessThanOrEqual(700);
    }
  });

  it('are played as the course’s versions, and each is in the proof', () => {
    const level = renameVersion(twoMats(), 1, 'Zone up');
    const course = ownToLevel(level);
    expect(levelTrials(course).map((trial) => trial.label)).toEqual(['The mat', 'Zone up']);
    expect(course.trials![0]!.scene.zones[0]!.yMm).toBe(600);
    const proved = withProof(level, programWorkspace([move(700)]), NOW);
    expect(isProved(proved)).toBe(true);
    // Moving a piece on the second version undoes the proof; renaming it does not.
    expect(isProved(renameVersion(proved, 1, 'Higher'))).toBe(true);
    const view = versionView(proved, 1);
    const moved = fromVersionView(proved, 1, { ...view, start: { ...view.start, xMm: 250 } });
    expect(isProved(moved)).toBe(false);
    expect(isProved(withoutProof(proved))).toBe(false);
  });

  it('name each problem’s version, and must have names of their own', () => {
    const level = twoMats();
    const view = versionView(level, 1);
    const broken = fromVersionView(level, 1, {
      ...view,
      goals: [{ kind: 'robot-in', zone: 'zone-9' }],
    });
    expect(levelProblems(broken)).toEqual(['(Version 2) Goal 1: choose a zone.']);
    expect(levelProblems(renameVersion(level, 1, 'the MAT'))).toEqual([
      'Two versions of the mat have the same name: give each its own.',
    ]);
  });

  it('can be deleted, the next becoming the first', () => {
    const level = renameVersion(twoMats(), 1, 'Zone up');
    const second = removeVersion(level, 0);
    expect(second.trials).toEqual([]);
    expect(second.label).toBe('Zone up');
    expect(second.scene.zones[0]!.yMm).toBe(600);
    expect(removeVersion(second, 0)).toBe(second);
    expect(removeVersion(level, 1).trials).toEqual([]);
  });
});

describe('a predict level (ADR 0023 D13)', () => {
  /** Three zones in a row; the program drives into the middle one. */
  function quiz(): OwnLevel {
    const empty = newOwnLevel('own-quiz0001', NOW);
    const zones = ['a', 'b', 'c'].map((name, k) => ({
      ...newZone(empty.scene),
      id: `zone-${name}`,
      label: name.toUpperCase(),
      xMm: 400 + k * 250,
      yMm: 350,
    }));
    const level: OwnLevel = {
      ...empty,
      kind: 'predict',
      scene: { ...empty.scene, zones },
      program: programWorkspace([move(500)]),
    };
    return { ...level, prediction: { ...newPrediction(level), answer: 'zone-b' } };
  }

  it('offers the drawn zones, and makes its answer a goal', () => {
    const level = quiz();
    expect(newPrediction(level).choices).toEqual(['zone-a', 'zone-b', 'zone-c']);
    expect(levelProblems(level)).toEqual([]);
    expect(playedGoals(level)).toEqual([{ kind: 'robot-in', zone: 'zone-b' }]);
    const course = ownToLevel(level);
    expect(course.kind).toBe('predict');
    expect(course.prediction).toEqual({
      question: 'Where will the robot stop?',
      choices: ['zone-a', 'zone-b', 'zone-c'],
      answer: 'zone-b',
    });
    expect(course.goal).toBe('Choose where the robot will stop, then run the program to see.');
    // The answer's goal is not added twice, and a level of another kind asks nothing.
    const said = { ...level, goals: [{ kind: 'robot-in' as const, zone: 'zone-b' }] };
    expect(playedGoals(said)).toEqual(said.goals);
    expect(ownToLevel({ ...level, kind: 'build' }).prediction).toBeUndefined();
  });

  it('is proved for its answer: changing the answer undoes the proof, its words do not', () => {
    const proved = withProof(quiz(), programWorkspace([move(500)]), NOW);
    expect(isProved(proved)).toBe(true);
    const reworded = { ...proved, prediction: { ...proved.prediction!, question: 'Where?' } };
    expect(isProved(reworded)).toBe(true);
    const otherAnswer = { ...proved, prediction: { ...proved.prediction!, answer: 'zone-c' } };
    expect(isProved(otherAnswer)).toBe(false);
    // Its starting program is what players predict: another one undoes the proof.
    expect(isProved({ ...proved, program: programWorkspace([move(750)]) })).toBe(false);
    // Another kind's starting program is not in its proof (D4).
    const fix = withProof({ ...quiz(), kind: 'fix' }, programWorkspace([move(500)]), NOW);
    expect(isProved({ ...fix, program: programWorkspace([move(750)]) })).toBe(true);
  });

  it('can be tried before it has its program, to make it there', () => {
    const level = { ...quiz(), program: null };
    expect(levelProblems(level, null, true)).toEqual([]);
    const fix: OwnLevel = { ...level, kind: 'fix', goals: [{ kind: 'robot-in', zone: 'zone-b' }] };
    expect(levelProblems(fix, null, true)).toEqual([]);
    expect(levelProblems(fix)).toEqual([
      'A Fix the bug level starts with a program: make one in ▶ Try it and press “Use these blocks as the starting program”.',
    ]);
  });

  it('cannot also ask the robot to stop in another choice', () => {
    const level = { ...quiz(), goals: [{ kind: 'robot-in' as const, zone: 'zone-a' }] };
    expect(levelProblems(level)).toEqual([
      'Goal 1 asks the robot to stop in the A, but the answer is the B: remove the goal (the answer is a goal already).',
    ]);
  });

  it('needs its program, two to four drawn zones, an answer, and one version of the mat', () => {
    const level = quiz();
    expect(levelProblems({ ...level, program: null })).toEqual([
      'A Predict level starts with a program: make one in ▶ Try it and press “Use these blocks as the starting program”.',
    ]);
    const one = { ...level, prediction: { ...level.prediction!, choices: ['zone-b'] } };
    expect(levelProblems(one)).toContain(
      'The question needs 2 to 4 zones to choose from: tick them in the Goals tab.',
    );
    const unanswered = { ...level, prediction: { ...level.prediction!, answer: '' } };
    expect(levelProblems(unanswered)).toEqual([
      'Add at least one goal.',
      'Choose the question’s right answer in the Goals tab.',
    ]);
    const hidden = {
      ...level,
      scene: {
        ...level.scene,
        zones: level.scene.zones.map((zone) =>
          zone.id === 'zone-a' ? { ...zone, hidden: true } : zone,
        ),
      },
    };
    expect(levelProblems(hidden)).toEqual([
      'The question offers a zone that is not drawn on the mat: tick its choices again in the Goals tab.',
    ]);
    expect(levelProblems(addVersion(level, 0).level)).toContain(
      'A Predict level has one version of the mat: delete the others, or choose another kind.',
    );
  });
});

describe('blocks of your own, recordings and guides (ADR 0023 D14-D16)', () => {
  const tape = [
    { atMs: 0, words: 'The controller connects: two beeps' },
    { atMs: 500, left: [0, 100] as const, words: 'Left stick up: forward' },
    { atMs: 2000, buttons: ['MENU' as const], words: 'Menu: the program ends' },
  ];

  it('start the editor with an empty “define” for each name, and offer its call', () => {
    const level: OwnLevel = { ...reach(), blocks: ['move', 'functions'], functions: ['go_round'] };
    expect(levelProblems(level)).toEqual([]);
    const course = ownToLevel(level);
    expect(course.defines).toEqual([
      { type: 'mp_func_define', id: 'define-go_round', fields: { NAME: 'go_round' } },
    ]);
    expect(course.blocks.map((item) => item.type)).toEqual(['mp_move', 'mp_func_call']);
    // A filled one in its starting program comes instead.
    const filled = {
      type: 'mp_func_define',
      id: 'define-go_round',
      x: 40,
      y: 200,
      fields: { NAME: 'go_round' },
      inputs: { DO: { block: move(100) } },
    };
    const program = programWorkspace([move(50)]);
    const withIt = {
      ...level,
      program: { ...program, blocks: { blocks: [...program.blocks!.blocks!, filled] } },
    };
    expect(ownToLevel(withIt).defines).toEqual([
      {
        type: 'mp_func_define',
        id: 'define-go_round',
        fields: { NAME: 'go_round' },
        inputs: filled.inputs,
      },
    ]);
    // The names decide a pass: another undoes the proof.
    const proved = withProof(level, programWorkspace([move(700)]), NOW);
    expect(isProved({ ...proved, functions: ['go_back'] })).toBe(false);
  });

  it('need names of their own, and a recording for the controller blocks', () => {
    const level: OwnLevel = { ...reach(), blocks: ['move', 'functions'], functions: [] };
    expect(levelProblems(level)).toEqual([
      'Name a block of your own in the Blocks tab, for the “blocks of your own”.',
    ]);
    // Python's own words, and names in any language, are names like any other (ADR 0046).
    expect(levelProblems({ ...level, functions: ['line_up', 'เลี้ยวกลับ'] })).toEqual([]);
    expect(levelProblems({ ...level, functions: ['go', 'Go'] })).toContain(
      'Block of your own 2: “Go” is the name of another of the level’s blocks or variables.',
    );
    const driven: OwnLevel = { ...reach(), blocks: ['forever', 'controller-drive'] };
    expect(levelProblems(driven)).toEqual([
      'A level with the controller blocks needs a recording: in ▶ Try it, press “Record my own drive” with a controller plugged in, then “Use this recording for the level”.',
    ]);
    expect(levelProblems(driven, null, true)).toEqual([]);
    expect(levelProblems({ ...driven, controller: tape })).toEqual([]);
    const course = ownToLevel({ ...driven, controller: tape });
    expect(course.controller).toBe(tape);
    // The recording decides a pass, moment by moment.
    const proved = withProof({ ...driven, controller: tape }, programWorkspace([]), NOW);
    expect(isProved({ ...proved, controller: tape.map((moment) => ({ ...moment })) })).toBe(true);
    expect(isProved({ ...proved, controller: tape.slice(0, 2) })).toBe(false);
  });

  it('carry with the claw by the controller’s buttons, as unit 8 does', () => {
    const parcel = newParcel(reach().scene);
    const level: OwnLevel = {
      ...reach(),
      scene: { ...reach().scene, parcels: [parcel] },
      blocks: ['forever', 'controller-drive', 'controller-motor'],
      goals: [{ kind: 'carried', parcel: parcel.id }],
      controller: tape,
    };
    expect(levelProblems(level)).toEqual([]);
    expect(levelProblems({ ...level, blocks: ['forever', 'controller-drive'] })).toEqual([
      'Goal 1: carrying needs the “close the claw” block.',
    ]);
  });

  it('make a guide: steps with links to MatPilot’s pages, and no proof to need', () => {
    const level: OwnLevel = {
      ...reach(),
      kind: 'guide',
      title: 'Build the robot',
      steps: [
        { text: 'Build it.', link: '/docs/robots' },
        { text: 'Plug it in.', link: null },
      ],
    };
    expect(levelProblems(level)).toEqual([]);
    expect(needsProof(level)).toBe(false);
    const course = ownToLevel(level);
    expect(course).toMatchObject({ kind: 'guide', blocks: [], goals: [] });
    expect(course.steps).toEqual([
      { text: 'Build it.', link: { href: '/docs/robots', label: 'Docs: Robots' } },
      { text: 'Plug it in.' },
    ]);
    expect(
      levelProblems({ ...level, steps: [{ text: ' ', link: 'https://example.com' }] }),
    ).toEqual(['Step 1: write what to do.', 'Step 1: its link is not one of MatPilot’s pages.']);
    expect(levelProblems({ ...level, steps: [] })).toEqual(['Add at least one step.']);
  });
});
