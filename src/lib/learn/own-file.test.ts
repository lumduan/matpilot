import { describe, expect, it } from 'vitest';
import {
  addToList,
  closeClaw,
  colourIs,
  define,
  forEachIn,
  ifElse,
  lineUp,
  move,
  moveUntil,
  repeat,
  turn,
} from './blocks';
import { OWN_BLOCKS } from './own-blocks';
import {
  LEVEL_FILE_VERSION,
  MAX_LEVEL_FILE_BYTES,
  cleanLevelName,
  levelFileName,
  levelFileText,
  levelFileVersion,
  parseLevelFile,
} from './own-file';
import {
  addVersion,
  fromVersionView,
  isProved,
  newPrediction,
  renameVersion,
  versionView,
  definedNames,
  definesOf,
  fingerprint,
  goalOfKind,
  levelProblems,
  ownToLevel,
  newOwnLevel,
  newParcel,
  newRoad,
  newZone,
  unscored,
  type OwnLevel,
} from './own-level';
import { swapColourPorts } from './old-ports';
import { ownLevelsText, readOwnLevels } from './own-store';
import { programWorkspace } from './program';

const NOW = '2026-12-04T10:00:00.000Z';

/** A level with one of every piece, proved. */
function full(): OwnLevel {
  const empty = newOwnLevel('own-abcd1234', NOW);
  const zone = newZone(empty.scene);
  const parcel = newParcel(empty.scene);
  const level: OwnLevel = {
    ...empty,
    title: 'Round the block',
    kind: 'fix',
    story: 'A story.',
    goal: 'Go.',
    hints: ['One', 'Two'],
    madeBy: 'A maker',
    scene: {
      ...empty.scene,
      walls: true,
      zones: [zone],
      roads: [newRoad(empty.scene)],
      parcels: [parcel],
      obstacles: [],
    },
    goals: [
      { kind: 'robot-in', zone: zone.id },
      { kind: 'parcel-in', parcel: parcel.id, zone: zone.id },
      { kind: 'facing', headingDeg: 90, withinDeg: 20 },
      { kind: 'uses', block: 'controls_repeat_ext', name: 'repeat' },
    ],
    blocks: ['move', 'turn', 'repeat', 'claw-close'],
    program: programWorkspace([move(100)]),
    solution: programWorkspace([repeat(2, [move(100), turn(90)]), closeClaw()]),
  };
  return { ...level, provedFor: fingerprint(level) };
}

/** The same level with programs that use the colour sensors, asking a question too if `kind` is. */
function onColour(kind: OwnLevel['kind']): OwnLevel {
  const base = full();
  const zones = [...base.scene.zones, newZone(base.scene)];
  const level: OwnLevel = {
    ...base,
    kind,
    scene: { ...base.scene, zones },
    blocks: [...base.blocks, 'move-until', 'colour-is', 'if-else', 'line-up'],
    program: programWorkspace([moveUntil('RED'), lineUp()]),
    solution: programWorkspace([moveUntil('RED', 'C'), ifElse(colourIs('BLUE'), [lineUp()])]),
    prediction: {
      question: 'Where does it stop?',
      choices: zones.map((zone) => zone.id),
      answer: zones[0]!.id,
    },
  };
  return { ...level, provedFor: fingerprint(level) };
}

/** The file's text with the level changed by `change`. */
function fileWith(change: (level: Record<string, unknown>) => void): string {
  const data = JSON.parse(levelFileText(full(), NOW)) as { level: Record<string, unknown> };
  change(data.level);
  return JSON.stringify(data);
}

const refused = (text: string) => {
  const read = parseLevelFile(text);
  if (read.ok) throw new Error('The file was opened.');
  return read.message;
};

describe('a made level’s file', () => {
  it('opens as the level it was saved from', () => {
    const level = full();
    const read = parseLevelFile(levelFileText(level, NOW));
    expect(read).toEqual({ ok: true, level });
  });

  it('refuses what is not a level, or is from a newer MatPilot, or is too large', () => {
    expect(refused('{')).toBe('This file is not a MatPilot level (it is not JSON).');
    expect(refused('{"format":"matpilot-mat"}')).toBe('This file is not a MatPilot level.');
    expect(refused(`{"format":"matpilot-level","version":${LEVEL_FILE_VERSION + 1}}`)).toMatch(
      /newer MatPilot/,
    );
    expect(refused(' '.repeat(MAX_LEVEL_FILE_BYTES + 1))).toMatch(/too large/);
  });

  it('opens a level whose goal still names no zone, as not finished, and refuses a zone off the mat', () => {
    const read = parseLevelFile(
      fileWith((level) => {
        (level.goals as { zone?: string }[])[0]!.zone = '';
      }),
    );
    if (!read.ok) throw new Error(read.message);
    expect(levelProblems(read.level)).toContain('Goal 1: choose a zone.');
    expect(
      refused(
        fileWith((level) => {
          (level.goals as { zone?: string }[])[0]!.zone = '../x';
        }),
      ),
    ).toBe('This level cannot be opened: Goal 1 does not name a zone properly.');
    expect(
      refused(
        fileWith((level) => {
          (level.scene as { zones: { xMm: number }[] }).zones[0]!.xMm = 1100;
        }),
      ),
    ).toBe('This level cannot be opened: Zone 1’s right edge must be from 0 to 1200.');
  });

  it('refuses blocks it does not know, and drops a proof made with blocks it does not offer', () => {
    expect(
      refused(
        fileWith((level) => {
          level.blocks = ['move', 'self-destruct'];
        }),
      ),
    ).toBe('This level cannot be opened: The level offers a block MatPilot does not know.');
    expect(
      refused(
        fileWith((level) => {
          level.program = {
            blocks: {
              blocks: [{ type: 'mp_program', next: { block: { type: 'mp_hub_display' } } }],
            },
          };
        }),
      ),
    ).toBe(
      'This level cannot be opened: The starting program has a block MatPilot does not know (mp_hub_display).',
    );
    const read = parseLevelFile(
      fileWith((level) => {
        level.blocks = ['move', 'turn', 'claw-close'];
      }),
    );
    if (!read.ok) throw new Error(read.message);
    expect(read.level.solution).toBeNull();
    expect(read.level.provedFor).toBeNull();
    expect(
      refused(
        fileWith((level) => {
          level.goals = [{ kind: 'uses', block: 'mp_hub_display', name: 'show' }];
        }),
      ),
    ).toBe('This level cannot be opened: Goal 1 asks for a block MatPilot does not know.');
  });

  it('rebuilds its programs: no endless “else if”, no locked blocks, no inputs a block lacks', () => {
    const read = parseLevelFile(
      fileWith((level) => {
        level.blocks = ['move', 'if-else', 'colour-is'];
        level.program = {
          blocks: {
            blocks: [
              {
                type: 'mp_program',
                deletable: false,
                next: {
                  block: {
                    type: 'controls_if',
                    extraState: { elseIfCount: 100000000, hasElse: true },
                    movable: false,
                    editable: false,
                    inputs: {
                      NOPE: { block: { type: 'mp_move' } },
                      DO0: null,
                      IF0: {
                        block: {
                          type: 'mp_sensor_color_is',
                          fields: { COLOR: { evil: 1 }, PORT: 'C' },
                        },
                      },
                    },
                    data: 'x',
                  },
                },
              },
            ],
          },
        };
      }),
    );
    if (!read.ok) throw new Error(read.message);
    const top = read.level.program!.blocks!.blocks![0]!;
    expect(top).toEqual({
      type: 'mp_program',
      next: {
        block: {
          type: 'controls_if',
          extraState: { elseIfCount: 20, hasElse: true },
          inputs: { IF0: { block: { type: 'mp_sensor_color_is', fields: { PORT: 'D' } } } },
        },
      },
    });
  });

  it('refuses programs too deep to read, long words and a bad id', () => {
    let deep: unknown = { type: 'mp_move' };
    for (let k = 0; k < 80; k += 1) {
      deep = { type: 'controls_repeat_ext', inputs: { DO: { block: deep } } };
    }
    expect(
      refused(
        fileWith((level) => {
          level.program = { blocks: { blocks: [deep] } };
        }),
      ),
    ).toBe('This level cannot be opened: The starting program is too big.');
    expect(
      refused(
        fileWith((level) => {
          level.title = 'x'.repeat(61);
        }),
      ),
    ).toBe('This level cannot be opened: The title is longer than 60 letters.');
    expect(
      refused(
        fileWith((level) => {
          level.id = '../moves-1';
        }),
      ),
    ).toBe('This level cannot be opened: The level has no proper id.');
  });

  it('moves a parcel hanging off the mat back on', () => {
    const read = parseLevelFile(
      fileWith((level) => {
        (level.scene as { parcels: { xMm: number; sizeMm: number }[] }).parcels[0]!.xMm = 5;
      }),
    );
    if (!read.ok) throw new Error(read.message);
    const parcel = read.level.scene.parcels[0]!;
    expect(parcel.xMm - parcel.sizeMm / 2).toBe(0);
  });

  it('is named after the level, safe for a file', () => {
    expect(cleanLevelName(' Busy/day: 2? ')).toBe('Busy day 2');
    expect(levelFileName('')).toBe('My level.matpilot-level.json');
    expect(levelFileName('Round the block')).toBe('Round the block.matpilot-level.json');
  });
});

describe('a level file with versions of the mat or a question (ADR 0023 D12, D13)', () => {
  /** `full()` with a second version, where the zone is further up. */
  function twoMats(): OwnLevel {
    const added = addVersion({ ...full(), solution: null, provedFor: null }, 0).level;
    const view = versionView(added, 1);
    const level = fromVersionView(added, 1, {
      ...view,
      scene: { ...view.scene, zones: view.scene.zones.map((zone) => ({ ...zone, yMm: 600 })) },
    });
    const named = renameVersion(renameVersion(level, 0, 'Low'), 1, 'High');
    return { ...named, solution: full().solution, provedFor: fingerprint(named) };
  }

  it('is version 1 without them, so a page from before them opens it', () => {
    expect(JSON.parse(levelFileText(full(), NOW)).version).toBe(1);
    expect(JSON.parse(levelFileText(twoMats(), NOW)).version).toBe(2);
    const asking = { ...full(), kind: 'predict' as const, prediction: newPrediction(full()) };
    expect(JSON.parse(levelFileText(asking, NOW)).version).toBe(2);
  });

  it('opens a file saved before them, with none', () => {
    const before = JSON.parse(levelFileText(full(), NOW)) as { level: Record<string, unknown> };
    delete before.level.label;
    delete before.level.trials;
    delete before.level.prediction;
    const read = parseLevelFile(JSON.stringify(before));
    if (!read.ok) throw new Error(read.message);
    expect(read.level).toMatchObject({ label: '', trials: [], prediction: null });
    expect(isProved(read.level)).toBe(true);
  });

  it('opens as the level it was saved from, its proof included', () => {
    const level = twoMats();
    expect(isProved(level)).toBe(true);
    expect(parseLevelFile(levelFileText(level, NOW))).toEqual({ ok: true, level });
    const unproved: OwnLevel = {
      ...full(),
      kind: 'predict',
      prediction: { question: 'Which?', choices: ['zone-1'], answer: 'zone-1' },
    };
    const asking = { ...unproved, provedFor: fingerprint(unproved) };
    expect(parseLevelFile(levelFileText(asking, NOW))).toEqual({ ok: true, level: asking });
  });

  it('drops a proof that is not for the level in it', () => {
    // Proved as a Challenge, saved as a Predict level: changed back, it would be proved, never run.
    const level: OwnLevel = {
      ...full(),
      kind: 'predict',
      prediction: { question: 'Which?', choices: ['zone-1'], answer: 'zone-1' },
    };
    const read = parseLevelFile(levelFileText(level, NOW));
    if (!read.ok) throw new Error(read.message);
    expect(read.level.solution).toBeNull();
    expect(read.level.provedFor).toBeNull();
  });

  it('checks every version as the first, and refuses one of another size', () => {
    const file = (change: (trial: Record<string, unknown>) => void) => {
      const data = JSON.parse(levelFileText(twoMats(), NOW)) as {
        level: { trials: Record<string, unknown>[] };
      };
      change(data.level.trials[0]!);
      return JSON.stringify(data);
    };
    expect(
      refused(
        file((trial) => {
          (trial.scene as { widthMm: number }).widthMm = 1000;
        }),
      ),
    ).toBe(
      'This level cannot be opened: Version 2 of the mat: its mat is not the same size as the first.',
    );
    expect(
      refused(
        file((trial) => {
          (trial.scene as { zones: { xMm: number }[] }).zones[0]!.xMm = 1100;
        }),
      ),
    ).toBe(
      'This level cannot be opened: Version 2 of the mat: zone 1’s right edge must be from 0 to 1200.',
    );
    expect(
      refused(
        file((trial) => {
          trial.start = 'here';
        }),
      ),
    ).toBe(
      'This level cannot be opened: Version 2 of the mat: it does not say where the robot starts.',
    );
    // Its walls and grid are the first's.
    const walls = parseLevelFile(
      file((trial) => {
        (trial.scene as { walls: boolean }).walls = false;
      }),
    );
    if (!walls.ok) throw new Error(walls.message);
    expect(walls.level.trials[0]!.scene.walls).toBe(true);
    const data = JSON.parse(levelFileText(twoMats(), NOW)) as { level: { trials: unknown[] } };
    data.level.trials = [1, 2, 3, 4].map(() => data.level.trials[0]);
    expect(refused(JSON.stringify(data))).toBe(
      'This level cannot be opened: The level has more other versions of the mat than 3.',
    );
  });

  it('opens a question whose zone is gone as not finished, and refuses a bad one', () => {
    const asking: OwnLevel = {
      ...full(),
      kind: 'predict',
      prediction: { question: 'Which?', choices: ['zone-1', 'zone-7'], answer: 'zone-7' },
    };
    const read = parseLevelFile(levelFileText(asking, NOW));
    if (!read.ok) throw new Error(read.message);
    expect(levelProblems(read.level)).toContain(
      'The question offers a zone that is not drawn on the mat: tick its choices again in the Goals tab.',
    );
    const data = JSON.parse(levelFileText(asking, NOW)) as {
      level: { prediction: Record<string, unknown> };
    };
    data.level.prediction.answer = '<b>';
    expect(refused(JSON.stringify(data))).toBe(
      'This level cannot be opened: The question does not name a zone properly.',
    );
    data.level.prediction = { question: 'x'.repeat(101), choices: [], answer: '' };
    expect(refused(JSON.stringify(data))).toBe(
      'This level cannot be opened: The question is longer than 100 letters.',
    );
  });
});

describe('a level file with a recording, blocks of your own or a guide (ADR 0023 D14-D16)', () => {
  const tape = [
    { atMs: 0, words: 'The controller connects: two beeps' },
    { atMs: 500, left: [0, 100] as const, buttons: ['A' as const], words: 'Forward, A' },
    { atMs: 2000, buttons: ['MENU' as const], words: 'Menu: the program ends' },
  ];
  const driven = (): OwnLevel => ({
    ...full(),
    blocks: ['forever', 'controller-drive', 'controller-motor'],
    goals: [],
    program: null,
    solution: null,
    provedFor: null,
    controller: tape,
  });
  const fileOf = (level: OwnLevel, change: (data: Record<string, unknown>) => void) => {
    const data = JSON.parse(levelFileText(level, NOW)) as { level: Record<string, unknown> };
    change(data.level);
    return JSON.stringify(data);
  };

  it('is version 3, and opens as the level it was saved from', () => {
    const level = driven();
    expect(JSON.parse(levelFileText(level, NOW)).version).toBe(3);
    expect(parseLevelFile(levelFileText(level, NOW))).toEqual({ ok: true, level });
    const own: OwnLevel = {
      ...full(),
      blocks: [...full().blocks, 'functions'],
      functions: ['zig'],
    };
    expect(JSON.parse(levelFileText(own, NOW)).version).toBe(3);
    const read = parseLevelFile(levelFileText(own, NOW));
    if (!read.ok) throw new Error(read.message);
    expect(read.level.functions).toEqual(['zig']);
    const guide: OwnLevel = {
      ...full(),
      kind: 'guide',
      steps: [{ text: 'Charge the hub.', link: '/docs/get-started' }],
    };
    const opened = parseLevelFile(levelFileText(guide, NOW));
    if (!opened.ok) throw new Error(opened.message);
    expect(opened.level.steps).toEqual(guide.steps);
  });

  it('checks every moment of a recording', () => {
    const bad = (change: (moments: Record<string, unknown>[]) => void) =>
      refused(fileOf(driven(), (level) => change(level.controller as Record<string, unknown>[])));
    expect(bad((moments) => (moments[1]!.atMs = 0))).toBe(
      'This level cannot be opened: The recording’s moments are not in order.',
    );
    expect(bad((moments) => (moments[1]!.left = [0, 300]))).toBe(
      'This level cannot be opened: The recording’s moment 2’s left stick must be from -100 to 100.',
    );
    expect(bad((moments) => (moments[1]!.buttons = ['SELF_DESTRUCT']))).toBe(
      'This level cannot be opened: A button in the recording’s moment 2 is not one MatPilot knows.',
    );
    expect(bad((moments) => (moments[1]!.words = 'x'.repeat(81)))).toBe(
      'This level cannot be opened: The recording’s moment 2’s words is longer than 80 letters.',
    );
  });

  it('refuses a step that links to another site, and what is no name', () => {
    const guide: OwnLevel = { ...full(), kind: 'guide', steps: [{ text: 'Go.', link: null }] };
    expect(
      refused(
        fileOf(guide, (level) => {
          (level.steps as { link: string }[])[0]!.link = 'https://example.com';
        }),
      ),
    ).toBe('This level cannot be opened: Step 1 links to a page that is not one of MatPilot’s.');
    expect(
      refused(
        fileOf(full(), (level) => {
          level.functions = ['go\nround'];
        }),
      ),
    ).toBe('This level cannot be opened: A block of your own’s name is not one MatPilot can use.');
  });

  it('keeps a block of your own’s name only if it is a name, and the level’s', () => {
    const own: OwnLevel = { ...full(), blocks: ['move', 'functions'], functions: ['zig'] };
    const injected = (level: Record<string, unknown>) => {
      level.program = {
        blocks: {
          blocks: [
            {
              type: 'mp_program',
              next: {
                block: {
                  type: 'mp_func_call',
                  extraState: { name: 'zig():\n  import os', inputs: [1] },
                },
              },
            },
            {
              type: 'mp_func_define',
              fields: { NAME: 'x\nimport os' },
              extraState: { inputs: [{ id: 'a', name: 'b' }] },
            },
          ],
        },
      };
      level.solution = null;
    };
    // The define's name is not one line, so not one of the level's: refused.
    expect(refused(fileOf(own, injected))).toMatch(
      /a block of your own that the level does not name/,
    );
    // In this browser it is kept, its define without a name, and the call without its name.
    const data = JSON.parse(fileOf(own, injected)) as { level: unknown };
    const kept = readOwnLevels(JSON.stringify({ levels: [data.level] }))[0]!;
    expect(kept.program!.blocks!.blocks).toEqual([
      { type: 'mp_program', next: { block: { type: 'mp_func_call' } } },
      { type: 'mp_func_define' },
    ]);
  });
});

describe('a made level kept in this browser, and its file (review of D14-D16)', () => {
  it('keeps the level when its recording fails the check, and leaves the recording out', () => {
    const tape = Array.from({ length: 2100 }, (_, k) => ({ atMs: k * 10, words: 'Forward' }));
    const level = { ...full(), blocks: ['move', 'forever', 'controller-drive'], controller: tape };
    const raw = JSON.stringify({ levels: [level] });
    const kept = readOwnLevels(raw);
    expect(kept.map((each) => each.id)).toEqual([level.id]);
    expect(kept[0]!.controller).toBeNull();
    expect(refused(levelFileText(level, NOW))).toBe(
      'This level cannot be opened: The level has more moments in the recording than 2000.',
    );
  });

  it('keeps a guide whose link MatPilot no longer has, without the link', () => {
    const guide: OwnLevel = {
      ...full(),
      kind: 'guide',
      steps: [{ text: 'Try level 99-1.', link: '/learn/no-such-level' }],
    };
    const kept = readOwnLevels(JSON.stringify({ levels: [guide] }));
    expect(kept[0]!.steps).toEqual([{ text: 'Try level 99-1.', link: null }]);
  });

  it('holds only the level’s own blocks of your own, once each', () => {
    const own: OwnLevel = { ...full(), blocks: ['move', 'functions'], functions: ['zig'] };
    const stray = programWorkspace([move(10)], [define('robot'), define('zig'), define('zig')]);
    expect(
      refused(levelFileText({ ...own, program: stray, solution: null, provedFor: null }, NOW)),
    ).toBe(
      'This level cannot be opened: The starting program has a block of your own that the level does not name, or two of one name.',
    );
    // In this browser the level stays, and says what to mend; its editor gets "zig" once.
    const kept = readOwnLevels(JSON.stringify({ levels: [{ ...own, program: stray }] }))[0]!;
    expect(levelProblems(kept)).toContain(
      'The starting program has a “define” block the level does not name (robot), or two of one name: name it in the Blocks tab, or make the starting program again in ▶ Try it.',
    );
    expect(ownToLevel(kept).defines!.map((block) => block.fields?.NAME)).toEqual(['zig']);
    // A solution with a stray one proves nothing.
    const proved = { ...own, solution: stray, provedFor: fingerprint(own) };
    const read = parseLevelFile(levelFileText(proved, NOW));
    if (!read.ok) throw new Error(read.message);
    expect(read.level.solution).toBeNull();
  });

  it('is version 3 when it offers the new blocks, though nothing is named or recorded yet', () => {
    expect(JSON.parse(levelFileText({ ...full(), blocks: ['move', 'forever'] }, NOW)).version).toBe(
      3,
    );
  });
});

describe('a level file with a competition table’s goals and points (ADR 0023 D17)', () => {
  const scored = (): OwnLevel => {
    const level = full();
    const zone = level.scene.zones[0]!.id;
    const parcel = level.scene.parcels[0]!.id;
    const made: OwnLevel = {
      ...level,
      goals: [
        { kind: 'parcel-inside', parcel, zone, points: 40 },
        { kind: 'parcel-still', parcel, points: 10, bonus: true },
        { kind: 'robot-in', zone, points: 20, afterAJob: true },
        { kind: 'parcel-off', parcel, zone },
      ],
    };
    return { ...made, provedFor: fingerprint(made) };
  };

  it('is version 4, and opens as the level it was saved from', () => {
    const level = scored();
    expect(JSON.parse(levelFileText(level, NOW)).version).toBe(4);
    expect(parseLevelFile(levelFileText(level, NOW))).toEqual({ ok: true, level });
    // The new goals alone need version 4 too: a page from before does not know them.
    const kinds: OwnLevel = { ...level, goals: level.goals.map(unscored) };
    expect(JSON.parse(levelFileText(kinds, NOW)).version).toBe(4);
    expect(JSON.parse(levelFileText(full(), NOW)).version).toBe(1);
  });

  it('is version 5 with unit 14’s blocks or goals, and opens as it was saved (D18)', () => {
    const base = full();
    const changed: OwnLevel = {
      ...base,
      goals: [...base.goals, { kind: 'ends' }, { kind: 'light-blinks', times: 4 }],
    };
    // Proved again: new goals change what a pass is (D11).
    const goals: OwnLevel = { ...changed, provedFor: fingerprint(changed) };
    expect(JSON.parse(levelFileText(goals, NOW)).version).toBe(5);
    expect(parseLevelFile(levelFileText(goals, NOW))).toEqual({ ok: true, level: goals });
    const blocks: OwnLevel = { ...base, blocks: [...base.blocks, 'at-once', 'light'] };
    expect(JSON.parse(levelFileText(blocks, NOW)).version).toBe(5);
    // A light goal's number of times is a whole number from 1 to 100.
    const data = JSON.parse(levelFileText(goals, NOW)) as {
      level: { goals: Record<string, unknown>[] };
    };
    data.level.goals[data.level.goals.length - 1] = { kind: 'light-blinks', times: 0 };
    expect(refused(JSON.stringify(data))).toContain('number of times');
  });

  it('is version 6 with unit 16’s blocks, and opens as it was saved (D19)', () => {
    const base = full();
    for (const id of ['start-stop', 'wait-until', 'when', 'stop-program']) {
      const changed: OwnLevel = { ...base, blocks: [...base.blocks, id] };
      // Proved again: the blocks offered are part of what a pass is (D11).
      const level: OwnLevel = { ...changed, provedFor: fingerprint(changed) };
      expect(JSON.parse(levelFileText(level, NOW)).version, id).toBe(6);
      expect(parseLevelFile(levelFileText(level, NOW)), id).toEqual({ ok: true, level });
    }
  });

  it('is version 7 with the “Where am I” blocks, which no version 6 page is sure to know', () => {
    // They came to made levels on 2026-12-09 (Learn unit 17, ADR 0027) while files stayed version
    // 6, so a page of 2026-12-07 to 12-09, which reads version 6 without them, refused such a file
    // as offering a block it does not know. Every page that reads version 7 knows them.
    const base = full();
    for (const id of ['nav-start', 'nav-line', 'nav-drive-to', 'nav-face', 'nav-where']) {
      const changed: OwnLevel = { ...base, blocks: [...base.blocks, id] };
      const level: OwnLevel = { ...changed, provedFor: fingerprint(changed) };
      expect(JSON.parse(levelFileText(level, NOW)).version, id).toBe(7);
      expect(parseLevelFile(levelFileText(level, NOW)), id).toEqual({ ok: true, level });
    }
  });

  it('is version 8 with a program that names a colour sensor, which changed sides', () => {
    // Since 2026-12-23 the course robot's left colour sensor is on D, not C (./old-ports.ts): a
    // page from before would run the program on the other sensor.
    expect(levelFileVersion(onColour('build'))).toBe(8);
    expect(levelFileVersion(full())).toBe(1);
  });

  it('is version 9 with the list blocks (ADR 0041), and keeps a program’s list a list', () => {
    const changed: OwnLevel = {
      ...full(),
      blocks: [...full().blocks, 'lists'],
      program: {
        ...programWorkspace([addToList('my_list', 300), forEachIn('my_list', 'item')]),
        variables: [
          { name: 'my_list', id: 'list-my_list', type: 'list' },
          { name: 'item', id: 'var-item' },
        ],
      },
    };
    const level: OwnLevel = { ...changed, provedFor: fingerprint(changed) };
    expect(levelFileVersion(level)).toBe(9);
    // A program with a list block the level does not offer, too.
    expect(levelFileVersion({ ...level, blocks: full().blocks })).toBe(9);
    expect(parseLevelFile(levelFileText(level, NOW))).toEqual({ ok: true, level });
  });

  it('is version 10 with a name in any language, and keeps it (ADR 0046)', () => {
    const named: OwnLevel = {
      ...full(),
      blocks: [...full().blocks, 'functions', 'variables'],
      functions: ['เลี้ยวกลับ', 'go round'],
      variables: ['ระยะ'],
    };
    expect(levelFileVersion(named)).toBe(10);
    expect(LEVEL_FILE_VERSION).toBe(10);
    expect(levelFileVersion({ ...named, functions: ['go_round'], variables: ['far'] })).toBe(3);
    const program = programWorkspace([], definesOf(named), named.variables);
    const level: OwnLevel = { ...named, program };
    const read = parseLevelFile(levelFileText(level, NOW));
    if (!read.ok) throw new Error(read.message);
    expect(read.level.functions).toEqual(named.functions);
    expect(read.level.variables).toEqual(named.variables);
    expect(definedNames(read.level.program)).toEqual(named.functions);
    // Blockly's variables take “Go” and “go” for one: the first stays.
    const twice = parseLevelFile(levelFileText({ ...named, variables: ['Go', 'go'] }, NOW));
    expect(twice.ok && twice.level.variables).toEqual(['Go']);
    for (const name of ['', ' go', 'a\nb', 'ก'.repeat(21), 'go\u202eback']) {
      const text = levelFileText({ ...named, functions: [name] }, NOW);
      expect(refused(text), JSON.stringify(name)).toContain('is not one MatPilot can use');
    }
  });

  it('changes the programs of a file from before over to the ports of now, and keeps its proof', () => {
    for (const kind of ['build', 'predict'] as const) {
      const level = onColour(kind);
      const old = {
        ...level,
        program: level.program && swapColourPorts(level.program),
        solution: level.solution && swapColourPorts(level.solution),
      } satisfies OwnLevel;
      // A predict level's proof covers the program its players predict; no other's does.
      expect(fingerprint(old) === level.provedFor, kind).toBe(kind === 'build');
      const text = JSON.stringify({
        format: 'matpilot-level',
        version: 7,
        savedAt: NOW,
        level: { ...old, provedFor: fingerprint(old) },
      });
      expect(parseLevelFile(text), kind).toEqual({ ok: true, level });
      // Saved again and read again, it stays as it is; so it does in this browser.
      expect(parseLevelFile(levelFileText(level, NOW)), kind).toEqual({ ok: true, level });
      expect(readOwnLevels(ownLevelsText([level])), kind).toEqual([level]);
      expect(
        readOwnLevels(JSON.stringify({ levels: [{ ...old, provedFor: fingerprint(old) }] })),
        kind,
      ).toEqual([level]);
    }
  });

  it('gives every block a level may offer the first file version whose pages all know it', () => {
    // A block added to own-blocks.ts fails here until levelFileVersion gives it a version.
    const FIRST_VERSION: Readonly<Record<string, number>> = {
      ...Object.fromEntries(
        [
          'move',
          'turn',
          'wait',
          'repeat',
          'repeat-until',
          'move-until',
          'colour-is',
          'if-else',
          'colour-seen',
          'follow-until',
          'follow-for',
          'line-up',
          'square-wall',
          'claw-close',
          'claw-open',
          'claw-to',
          'claw-zero',
          'variables',
          'compare',
        ].map((id) => [id, 1]),
      ),
      ...Object.fromEntries(
        ['functions', 'forever', 'controller-drive', 'controller-motor'].map((id) => [id, 3]),
      ),
      ...Object.fromEntries(['at-once', 'light'].map((id) => [id, 5])),
      ...Object.fromEntries(
        ['start-stop', 'wait-until', 'when', 'stop-program'].map((id) => [id, 6]),
      ),
      ...Object.fromEntries(
        ['nav-start', 'nav-line', 'nav-drive-to', 'nav-face', 'nav-where'].map((id) => [id, 7]),
      ),
      lists: 9,
    };
    expect(OWN_BLOCKS.map((block) => block.id).sort()).toEqual(Object.keys(FIRST_VERSION).sort());
    const plain: OwnLevel = { ...full(), blocks: ['move'] };
    expect(levelFileVersion(plain)).toBe(1);
    for (const [id, version] of Object.entries(FIRST_VERSION)) {
      expect(levelFileVersion({ ...plain, blocks: ['move', id] }), id).toBe(version);
    }
  });

  it('refuses points it cannot have, and drops a bonus that also waits for a job', () => {
    const file = (points: unknown, extra: Record<string, unknown> = {}) => {
      const data = JSON.parse(levelFileText(scored(), NOW)) as {
        level: { goals: Record<string, unknown>[] };
      };
      data.level.goals[0] = { ...data.level.goals[0], points, ...extra };
      return JSON.stringify(data);
    };
    expect(refused(file(-5))).toContain('Goal 1’s points');
    expect(refused(file(100_000))).toContain('Goal 1’s points');
    expect(refused(file('ten'))).toContain('Goal 1’s points');
    const read = parseLevelFile(file(30, { bonus: true, afterAJob: true }));
    if (!read.ok) throw new Error(read.message);
    expect(read.level.goals[0]).toEqual({
      kind: 'parcel-inside',
      parcel: scored().scene.parcels[0]!.id,
      zone: scored().scene.zones[0]!.id,
      points: 30,
      bonus: true,
    });
  });

  it('keeps a proof when only the points change: they say what a run scored, not if it passed', () => {
    const level = scored();
    const morePoints: OwnLevel = {
      ...level,
      goals: level.goals.map((goal) => (goal.points ? { ...goal, points: goal.points * 2 } : goal)),
    };
    expect(fingerprint(morePoints)).toBe(fingerprint(level));
    expect(fingerprint({ ...level, goals: level.goals.map(unscored) })).toBe(fingerprint(level));
    // Another goal is another level.
    expect(fingerprint({ ...level, goals: level.goals.slice(1) })).not.toBe(fingerprint(level));
  });

  it('keeps a goal’s points when its kind changes in the maker', () => {
    const level = scored();
    const was = level.goals[2]!;
    expect(goalOfKind('visit', level, was)).toEqual({
      kind: 'visit',
      zone: level.scene.zones[0]!.id,
      points: 20,
      afterAJob: true,
    });
    expect(goalOfKind('no-bump', level)).toEqual({ kind: 'no-bump' });
  });
});
