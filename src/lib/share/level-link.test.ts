import { constants, deflateSync } from 'node:zlib';
import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { closeClaw, move, openClaw, repeat, turn } from '../learn/blocks';
import { LEVELS, levelById } from '../learn/course';
import type { Level } from '../learn/level';
import { solutionWorkspace } from '../learn/level';
import { cleanProgram } from '../learn/own-blocks';
import { addPiece } from '../learn/own-edit';
import { LEVEL_FILE_FORMAT, readOwnLevel } from '../learn/own-file';
import {
  beforeSharing,
  fingerprint,
  isProved,
  needsProof,
  newOwnLevel,
  type OwnLevel,
} from '../learn/own-level';
import { canRemix, remixOf } from '../learn/own-remix';
import { placeLoaded, sameLevel } from '../learn/own-store';
import { programWorkspace, type WorkspaceState } from '../learn/program';
import { levelLink, packLevel, sharedLevelPart, unpackLevel } from './level-link';
import { LEVEL_WORDS_1 } from './level-words';
import { packProgram } from './link';
import { SHARE_LIMITS, SHARE_QR_MAX_VERSION } from './part';
import { qrCode } from './qr';

const NOW = '2026-12-29T14:00:00.000Z';
const PAGE = 'https://matpilot.org/learn/play';

beforeAll(() => registerBlocks());

/** A program as the editor keeps it: every block with its id, every stack with its place. */
function kept(state: WorkspaceState): WorkspaceState {
  const workspace = new Blockly.Workspace();
  try {
    loadWorkspace(workspace, state);
    const clean = cleanProgram(Blockly.serialization.workspaces.save(workspace));
    if (!clean.ok) throw new Error(clean.reason);
    return clean.state;
  } finally {
    workspace.dispose();
  }
}

/** The level as this browser has it, solved by its maker. */
function solved(level: OwnLevel, solution: WorkspaceState | null): OwnLevel {
  const read = readOwnLevel(
    JSON.parse(JSON.stringify({ ...level, solution: solution && kept(solution) })),
    'browser',
  );
  if (!read.ok) throw new Error(read.message);
  return read.level.solution ? { ...read.level, provedFor: fingerprint(read.level) } : read.level;
}

/** A course level made one's own, and solved with the course's solution. */
const fromCourse = (course: Level): OwnLevel =>
  solved(
    remixOf(course, 'own-remix001', NOW),
    course.kind === 'guide' ? null : solutionWorkspace(course),
  );

/** A level such as a child makes: a zone, a parcel and a block, with the maker's own names. */
function aChilds(): OwnLevel {
  const names = { zone: 'พื้นที่สีเขียว', parcel: 'พัสดุสีน้ำเงิน', obstacle: 'ตึก' };
  let level = newOwnLevel('own-child001', NOW, 'ไปบ้านยาย');
  for (const piece of ['zone', 'parcel', 'obstacle'] as const) {
    level = addPiece(level, piece, names).level;
  }
  return solved(
    {
      ...level,
      madeBy: 'Ploy',
      blocks: ['move', 'turn', 'repeat', 'claw-close', 'claw-open'],
      goals: [{ kind: 'robot-in', zone: 'zone-1' }, { kind: 'no-bump' }],
    },
    programWorkspace([move(300), closeClaw(), repeat(4, [move(120), turn(90)]), openClaw()]),
  );
}

async function sent(level: OwnLevel) {
  const made = await packLevel(level);
  if (!made.ok) throw new Error(made.why);
  const link = levelLink(PAGE, made.packed);
  // Only what every app leaves alone, and a letter last.
  expect(link).toMatch(/^https:\/\/matpilot\.org\/learn\/play#level=1\.[\w-]+\.z$/);
  const opened = await unpackLevel(sharedLevelPart(new URL(link).hash)!);
  if (!opened.ok) throw new Error(opened.message);
  return { link, level: opened.level };
}

/** The part of a link for any packed text, with the site's own packing or not. */
const part = (json: string, deflated = deflateSync(json)) =>
  `1.${deflated.toString('base64url')}.z`;
const file = (level: object, extra: object = {}) =>
  JSON.stringify({ format: LEVEL_FILE_FORMAT, version: 1, level, ...extra });
const said = async (text: string) => {
  const read = await unpackLevel(text);
  return read.ok ? 'opened' : read.said.key;
};

describe('a made level sent as a link', () => {
  it('every course level made one’s own comes out the same, and its proof still to be run', async () => {
    const links: Record<string, number> = {};
    let codes = 0;
    for (const course of LEVELS.filter(canRemix)) {
      const level = fromCourse(course);
      const out = await sent(level);
      expect(sameLevel(out.level, level), course.id).toBe(true);
      expect(isProved(out.level), course.id).toBe(isProved(level));
      links[course.id] = out.link.length;
      if (qrCode(out.link, SHARE_QR_MAX_VERSION)) codes += 1;
    }
    // Measured on 2026-12-29 (ADR 0042, amended): 2,029 the longest, and 119 of 151 with a code.
    expect(Math.max(...Object.values(links))).toBeLessThan(2100);
    expect(codes).toBeGreaterThan(115);
  });

  it('a child’s own level is short enough for a code to scan from a phone', async () => {
    const { link, level } = await sent(aChilds());
    expect(link.length).toBeLessThan(700);
    expect(qrCode(link, SHARE_QR_MAX_VERSION)!.version).toBeLessThanOrEqual(18);
    expect(level).toMatchObject({ title: 'ไปบ้านยาย', madeBy: 'Ploy' });
  });

  it('opened by its own maker, it is the level they have, never a second one', async () => {
    const mine = aChilds();
    const withStart = solved({ ...mine, kind: 'fix', program: mine.solution }, mine.solution);
    for (const level of [mine, withStart]) {
      const { level: back } = await sent(level);
      const placed = placeLoaded([level], back, () => 'own-another1');
      expect(placed).toMatchObject({ ok: true, was: 'same', level: { id: level.id } });
    }
    // Another program is another level.
    const { level: back } = await sent(withStart);
    const other = { ...withStart, program: kept(programWorkspace([move(310)])) };
    expect(placeLoaded([other], back, () => 'own-another1')).toMatchObject({ was: 'new' });
  });

  it('says neither which level it was here nor when it was made, nor what its kind does not use', async () => {
    const level: OwnLevel = {
      ...aChilds(),
      prediction: { question: 'my secret question', choices: ['zone-1'], answer: 'zone-1' },
      steps: [{ text: 'my secret step', link: null }],
    };
    const { level: back } = await sent(level);
    expect(back.id).not.toBe(level.id);
    expect(back.prediction).toBeNull();
    expect(back.steps).toEqual([]);
  });

  it('a level changed since it was solved goes without its old solution', async () => {
    const level = { ...aChilds(), seconds: 20 };
    expect(isProved(level)).toBe(false);
    expect((await sent(level)).level.solution).toBeNull();
  });

  it('a guide has its steps, and nothing to solve', async () => {
    const guide = fromCourse(levelById('build-1')!);
    const { level } = await sent(guide);
    expect(level.steps).toEqual(guide.steps);
    expect(needsProof(level)).toBe(false);
  });

  it('nothing of the solution can be read in the address', async () => {
    const { link } = await sent(aChilds());
    for (const word of ['mp_', 'move', 'solution', 'claw', 'program']) {
      expect(link.split('#level=')[1]).not.toContain(word);
    }
  });

  it('a long recording is too big for a link', async () => {
    let seed = 7;
    const stick = () => ((seed = (seed * 16807) % 2147483647) % 201) - 100;
    const course = fromCourse(LEVELS.find((level) => level.controller && canRemix(level))!);
    const controller = Array.from({ length: 1200 }, (_, k) => ({
      atMs: k * 100,
      left: [0, stick()] as const,
      right: [stick(), 0] as const,
      words: 'Drive',
    }));
    expect(await packLevel({ ...course, controller })).toEqual({ ok: false, why: 'too-big' });
  });
});

describe('what is still to do before a level is shared', () => {
  it('finish it, then solve it; a guide needs no solving', () => {
    const level = aChilds();
    expect(beforeSharing(level)).toBeNull();
    expect(beforeSharing({ ...level, seconds: 20 })).toBe('solve');
    expect(beforeSharing({ ...level, title: ' ' })).toBe('finish');
    expect(beforeSharing({ ...level, goals: [] })).toBe('finish');
    expect(beforeSharing(fromCourse(levelById('build-1')!))).toBeNull();
  });
});

/** What somebody made by hand, or damaged on its way. */
describe('a link that is not a level of ours', () => {
  it('cut anywhere, or with a character changed, it is refused and never another level', async () => {
    const made = await packLevel(aChilds());
    const good = made.ok ? made.packed : '';
    expect(await said(good)).toBe('opened');
    for (let length = 0; length < good.length; length += 7) {
      expect(await said(good.slice(0, length)), `${length}`).toBe('share.broken');
    }
    for (let i = 2; i < good.length - 8; i += 5) {
      const changed = `${good.slice(0, i)}${good[i] === 'A' ? 'B' : 'A'}${good.slice(i + 1)}`;
      expect(await said(changed), `${i}`).toBe('share.broken');
    }
  });

  it('text that is no level: another file, a program’s link, a level the file check refuses', async () => {
    for (const text of ['hello', '[]', '{"format":"other","level":{}}', file({})]) {
      expect(await said(part(text)), text).toBe('share.broken');
    }
    const program = await packProgram(
      JSON.stringify({ format: 'matpilot-blocks', version: 3, name: 'x', tabs: [] }),
    );
    expect(await said(program.ok ? program.packed : '')).toBe('share.broken');
    const level = JSON.parse(JSON.stringify(aChilds())) as Record<string, unknown>;
    expect(await said(part(file(level)))).toBe('opened');
    // A step that leads to another site; a block no made level has; a mat as wide as a street.
    const steps = [{ text: 'Look here', link: 'https://example.com' }];
    expect(await said(part(file({ ...level, kind: 'guide', steps })))).toBe('share.broken');
    const solution = programWorkspace([{ type: 'mp_python', fields: { CODE: 'import os' } }]);
    expect(await said(part(file({ ...level, solution })))).toBe('share.broken');
    const scene = { ...(level.scene as object), widthMm: 1e6 };
    expect(await said(part(file({ ...level, scene })))).toBe('share.broken');
  });

  it('a level that is not finished is not offered to play', async () => {
    expect(await said(part(file({ ...aChilds(), goals: [] })))).toBe('share.level.unfinished');
  });

  it('a claim to be solved counts for nothing: only the solution in it is run', async () => {
    const level = { ...aChilds(), solution: null, provedFor: 'anything' };
    const read = await unpackLevel(part(file(level)));
    expect(read.ok && isProved(read.level)).toBe(false);
  });

  it('a newer packing, or a newer level, asks for a reload', async () => {
    expect(await said('2.AAAA.z')).toBe('own.file.newer');
    expect(await said(part(file(aChilds(), { version: 99 })))).toBe('own.file.newer');
  });

  it('too long, or made to unpack into something huge, it is stopped on the way', async () => {
    expect(await said(`1.${'A'.repeat(SHARE_LIMITS.packed + 1)}.z`)).toBe('share.level.tooBigOpen');
    const spaces = deflateSync(' '.repeat(2_500_000), { level: constants.Z_BEST_COMPRESSION });
    expect(await said(part('', spaces))).toBe('share.level.tooBigOpen');
    expect(await said(part('\u0000'.repeat(100_000)))).toBe('share.level.tooBigOpen');
  });

  it('is another part of the address when it does not start with level', () => {
    expect(sharedLevelPart('')).toBeNull();
    expect(sharedLevelPart('#share=1.a.z')).toBeNull();
    expect(sharedLevelPart('#level=1.a.z')).toBe('1.a.z');
  });

  it('a browser without the streams says so, both ways', async () => {
    const good = part(file(aChilds()));
    const level = aChilds();
    vi.stubGlobal('DecompressionStream', undefined);
    expect(await said(good)).toBe('share.level.oldBrowserOpen');
    expect(await packLevel(level)).toEqual({ ok: false, why: 'no-streams' });
  });
});

describe('the words table', () => {
  it('still opens a link made on 2026-12-29: links that children keep are read with it', async () => {
    const link = [
      '1.eJxVjzlLA1EUhd1QCy1ccI_CqV_gJSYuU4pt1MZKRCaTRwy-mTdkcQsPVAS1VyQKFmkEO_ebf3N_imRMMHbn3OU7',
      '9w4lxrhxyfTI9MCNG6Y3phpTPRJ1iBiylYLOQcB3c2rtBA62tDnBAE5NoOIJiDmmJ6bvaLnGdM_0yY1rppdInDFdNE',
      'WT-NzE5Y2rMYN8UakAC2kp5xfTUswmpZxKSml3BUK36CldgrNTRSEHp1X4y3qN4LdM1EqhWpT-HsVdMX0w1TC6LOV8',
      'Ki2Hm0yTLZVdT6sOalYb76AFvWP6Yjr_vSeVlgJaBfnyfsaHs9S6bkUOTrSftqIaQ2Di2Yofwo5AoKhC5ZYh4Gn3KO',
      '5pU1JtY0IVoH8Sfrjnm0OFnkUprbVWIFDHZTjdvanIrW_C6ZhKJP9N9a1G1nbWJrumsbGdgZP661lrx639AXo4vjA.',
      'z',
    ].join('');
    const read = await unpackLevel(link);
    if (!read.ok) throw new Error(read.message);
    expect(sameLevel(read.level, aChilds())).toBe(true);
    expect(isProved(read.level)).toBe(true);
    expect(read.level).toMatchObject({ title: 'ไปบ้านยาย', madeBy: 'Ploy', seconds: 30 });
    expect(read.level.scene).toMatchObject({ widthMm: 1200, heightMm: 900 });
    expect(read.level.goals).toEqual([{ kind: 'robot-in', zone: 'zone-1' }, { kind: 'no-bump' }]);
  });

  it('has 32 words, each once, the longest first, none with a character of the table itself', () => {
    expect(LEVEL_WORDS_1).toHaveLength(32);
    expect(new Set(LEVEL_WORDS_1).size).toBe(32);
    for (const word of LEVEL_WORDS_1) expect(word).toMatch(/^[\x20-\x7e]{2,}$/);
    expect(LEVEL_WORDS_1.toSorted((a, b) => b.length - a.length)).toEqual(LEVEL_WORDS_1);
  });
});
