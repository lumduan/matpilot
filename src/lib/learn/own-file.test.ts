import { describe, expect, it } from 'vitest';
import { closeClaw, move, repeat, turn } from './blocks';
import {
  MAX_LEVEL_FILE_BYTES,
  cleanLevelName,
  levelFileName,
  levelFileText,
  parseLevelFile,
} from './own-file';
import {
  fingerprint,
  levelProblems,
  newOwnLevel,
  newParcel,
  newRoad,
  newZone,
  type OwnLevel,
} from './own-level';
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
    expect(refused('{"format":"matpilot-level","version":2}')).toMatch(/newer MatPilot/);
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
          inputs: { IF0: { block: { type: 'mp_sensor_color_is', fields: { PORT: 'C' } } } },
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
