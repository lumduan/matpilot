import { describe, expect, it } from 'vitest';
import { READY_FACES } from '../learn/faces';
import {
  FIRST_LEARNER,
  MAX_LEARNERS,
  onlyLearner,
  withFace,
  type Learners,
} from '../learn/learners';
import { newOwnLevel } from '../learn/own-level';
import { NO_PROGRESS, readProgress, withReason, type Progress } from '../learn/progress';
import type { Mat } from '../mats/mat';
import type { PathItem } from '../mats/path';
import { newRobot } from '../robots/profile';
import {
  BACKUP_FILE_FORMAT,
  backupFileName,
  backupFileText,
  parseBackupFile,
  restoreLearners,
  type Backup,
  type BackupLearner,
} from './backup';
import { MAIN_TAB_NAME } from '../blocks/program-file';

const SAVED = '2026-12-15T01:30:00.000Z';

const MAT: Mat = {
  id: 'm-1',
  name: 'Harbour Town',
  widthMm: 2362,
  heightMm: 1143,
  source: { kind: 'pdf', fileName: 'mat.pdf', page: 1, pageCount: 1, sizeFrom: 'trim' },
  rulesId: null,
  lines: [],
  lineId: null,
  walls: true,
  areas: [],
  placement: null,
};

const PATH: PathItem[] = [
  { kind: 'straight', mm: 300 },
  { kind: 'turn', degrees: -90 },
];

const progress = (...passed: string[]): Progress =>
  readProgress({
    levels: Object.fromEntries(
      passed.map((id) => [id, { passed: true, stars: 2, blocks: 4, program: null }]),
    ),
    last: passed.at(-1),
  });

const learner = (id: string, name: string, ...passed: string[]): BackupLearner => ({
  id,
  name,
  progress: progress(...passed),
});

function everything(): Omit<Backup, 'skipped'> {
  return {
    savedAt: SAVED,
    learners: [learner(FIRST_LEARNER, 'Ann', 'moves-1', 'moves-2'), learner('b0b', 'Bo')],
    ownLevels: [{ ...newOwnLevel('own-abcd1234', SAVED), title: 'Round the block' }],
    robots: [{ ...newRobot('Claw'), id: 'r-1' }],
    mats: [{ mat: MAT, mediaType: 'application/pdf', base64: 'JVBERi0=', path: PATH }],
    program: {
      name: 'Harbour run',
      tabs: [
        { name: MAIN_TAB_NAME, workspace: { blocks: { languageVersion: 0, blocks: [] } } },
        { name: 'claw', workspace: {} },
      ],
      savedBy: '',
      savedAt: SAVED,
      robot: { ...newRobot('Claw'), id: 'r-1' },
    },
    python: 'print("hello")\n',
  };
}

describe('the backup of everything (ADR 0031, D5)', () => {
  it('reads back what it saved, each part by its own file’s reader', () => {
    const saved = everything();
    const parsed = parseBackupFile(backupFileText(saved));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup).toEqual({ ...saved, skipped: 0 });
  });

  it('keeps a robot’s LEGO model with what it carries (ADR 0020, 2026-12-18)', () => {
    const claw = {
      ...newRobot('Claw'),
      id: 'r-2',
      model: {
        fileName: 'claw-bot.ldr',
        text: '0 claw\n',
        turned: false,
        load: { grams: 40, aheadMm: 78, upMm: 30, leftMm: -2 },
      },
    };
    const saved = { ...everything(), robots: [claw] };
    const parsed = parseBackupFile(backupFileText(saved));
    expect(parsed.ok && parsed.backup.robots).toEqual([claw]);
  });

  it('keeps what a learner wrote about why a program works (ADR 0039)', () => {
    const ann = learner(FIRST_LEARNER, 'Ann', 'moves-3');
    const told = { ...ann, progress: withReason(ann.progress, 'moves-3', 'It turns first.') };
    const parsed = parseBackupFile(backupFileText({ ...everything(), learners: [told] }));
    expect(parsed.ok && parsed.backup.learners).toEqual([told]);
  });

  it('keeps the face a learner chose, and leaves out one that is no face', () => {
    const ann = { ...learner(FIRST_LEARNER, 'Ann', 'moves-3'), face: READY_FACES[3]! };
    const text = backupFileText({ ...everything(), learners: [ann] });
    const parsed = parseBackupFile(text);
    expect(parsed.ok && parsed.backup.learners).toEqual([ann]);
    const odd = parseBackupFile(text.replace('"curly"', '"wings"'));
    expect(odd.ok && odd.backup.learners[0]).not.toHaveProperty('face');
  });

  it('is named for the day, and for the learner when it holds one', () => {
    expect(backupFileName(SAVED)).toBe('matpilot-backup-2026-12-15.json');
    expect(backupFileName(SAVED, 'น้องมะลิ')).toBe('matpilot-backup-น้องมะลิ-2026-12-15.json');
    expect(backupFileName(SAVED, '  ')).toBe('matpilot-backup-2026-12-15.json');
    expect(backupFileName('nonsense')).toBe('matpilot-backup-saved.json');
  });

  it('refuses a file that is not a backup, or one from a newer MatPilot', () => {
    expect(parseBackupFile('nope')).toEqual({ ok: false, said: { key: 'backup.notJson' } });
    expect(parseBackupFile('{"format":"matpilot-learn-progress","version":1}')).toEqual({
      ok: false,
      said: { key: 'backup.notBackup' },
    });
    expect(parseBackupFile(JSON.stringify({ format: BACKUP_FILE_FORMAT, version: 4 }))).toEqual({
      ok: false,
      said: { key: 'backup.newer' },
    });
  });

  it('leaves out, and counts, the parts that do not read', () => {
    const data = JSON.parse(backupFileText(everything())) as Record<string, unknown[]>;
    data.learners!.push('nobody', { name: 'No progress' });
    data.ownLevels!.push({ format: 'matpilot-level', version: 1, level: { title: 7 } });
    data.robots!.push({ format: 'matpilot-blocks' });
    data.mats!.push({ file: { format: 'matpilot-mat', version: 1, mat: {} } }, null);
    // A path's bad moves are dropped, as the Mats page drops them.
    (data.mats![0] as { path: unknown[] }).path.push({ kind: 'jump' });
    const parsed = parseBackupFile(JSON.stringify(data));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.skipped).toBe(6);
    expect(parsed.backup.learners).toHaveLength(2);
    expect(parsed.backup.mats[0]!.path).toEqual(PATH);
    // A learner's id from a file is only ever letters and digits: it becomes a storage key.
    data.learners = [{ id: '../x', name: 'Odd', progress: { levels: {} } }];
    const odd = parseBackupFile(JSON.stringify(data));
    expect(odd.ok && odd.backup.learners[0]!.id).toBe('');
  });

  it('opens a backup of versions 1 and 2, and is version 2 itself with no program in it', () => {
    const file = (saved: Omit<Backup, 'skipped'>) =>
      JSON.parse(backupFileText(saved)) as Record<string, unknown>;
    expect(file(everything()).version).toBe(3);
    expect(file({ ...everything(), program: null }).version).toBe(3);
    const none = { ...everything(), program: null, python: null };
    const old = file(none);
    expect(old.version).toBe(2);
    expect(Object.keys(old)).not.toContain('program');
    expect(Object.keys(old)).not.toContain('python');
    for (const version of [1, 2]) {
      const parsed = parseBackupFile(JSON.stringify({ ...old, version }));
      expect(parsed.ok && parsed.backup).toEqual({ ...none, skipped: 0 });
    }
  });

  it('leaves out, and counts, a program or Python that does not read', () => {
    const data = JSON.parse(backupFileText(everything())) as Record<string, unknown>;
    for (const program of [null, 7, {}, { format: 'matpilot-blocks', version: 3, tabs: [] }]) {
      const parsed = parseBackupFile(JSON.stringify({ ...data, program }));
      expect(parsed.ok && [parsed.backup.program, parsed.backup.skipped]).toEqual([null, 1]);
    }
    for (const python of [null, 7, ['print()'], 'x'.repeat(500_001)]) {
      const parsed = parseBackupFile(JSON.stringify({ ...data, python }));
      expect(parsed.ok && [parsed.backup.python, parsed.backup.skipped]).toEqual([null, 1]);
    }
  });

  it('starts empty parts as none, not as an error', () => {
    const parsed = parseBackupFile(JSON.stringify({ format: BACKUP_FILE_FORMAT, version: 1 }));
    expect(parsed).toEqual({
      ok: true,
      backup: {
        savedAt: '',
        learners: [],
        ownLevels: [],
        robots: [],
        mats: [],
        program: null,
        python: null,
        skipped: 0,
      },
    });
  });
});

describe('restoring the learners (ADR 0031, D5)', () => {
  const ids = (taken: readonly string[]) => `n${taken.length}`;
  const none = () => NO_PROGRESS;

  it('fills the one new learner on a new computer, then adds the others', () => {
    const restored = restoreLearners(
      onlyLearner(''),
      none,
      [learner(FIRST_LEARNER, 'Ann', 'moves-1'), learner('b0b', 'Bo', 'loops-1')],
      ids,
    );
    expect(restored.learners).toEqual({
      list: [
        { id: FIRST_LEARNER, name: 'Ann' },
        { id: 'b0b', name: 'Bo' },
      ],
      current: FIRST_LEARNER,
    });
    expect(restored.progress.get(FIRST_LEARNER)?.levels['moves-1']?.passed).toBe(true);
    expect(restored.progress.get('b0b')?.last).toBe('loops-1');
    expect([restored.merged, restored.added, restored.left]).toEqual([0, 2, 0]);
  });

  it('adds to a learner with the same name, keeping the better of each level', () => {
    const here: Learners = {
      list: [
        { id: FIRST_LEARNER, name: 'Bo' },
        { id: 'a2n', name: 'ann ' },
      ],
      current: 'a2n',
    };
    const mine = (id: string) => (id === 'a2n' ? progress('moves-1') : NO_PROGRESS);
    const restored = restoreLearners(here, mine, [learner(FIRST_LEARNER, 'Ann', 'moves-2')], ids);
    // The same name, not the same id: Ann's stars never go to Bo.
    expect(restored.learners).toEqual(here);
    expect(restored.progress.has(FIRST_LEARNER)).toBe(false);
    expect(Object.keys(restored.progress.get('a2n')!.levels).sort()).toEqual([
      'moves-1',
      'moves-2',
    ]);
    expect(restored.merged).toBe(1);
  });

  it('brings a learner’s face with them, and leaves the face of one who is here', () => {
    const ann = { ...learner('a2n', 'Ann'), face: READY_FACES[2]! };
    const alone = restoreLearners(onlyLearner(''), none, [ann], ids);
    expect(alone.learners.list).toEqual([{ id: FIRST_LEARNER, name: 'Ann', face: ann.face }]);
    const second = restoreLearners(onlyLearner('Bo'), none, [ann], ids);
    expect(second.learners.list[1]).toEqual({ id: 'a2n', name: 'Ann', face: ann.face });
    const here = withFace(onlyLearner('Ann'), FIRST_LEARNER, READY_FACES[5]!);
    expect(restoreLearners(here, none, [ann], ids).learners).toEqual(here);
  });

  it('never fills a learner here who has played, nor a named one', () => {
    const played = restoreLearners(
      onlyLearner(''),
      () => progress('moves-1'),
      [learner(FIRST_LEARNER, 'Ann')],
      ids,
    );
    expect(played.learners.list.map((each) => each.name)).toEqual(['', 'Ann']);
    // The backup's id is the first learner's, taken here: a new one.
    expect(played.learners.list[1]!.id).toBe('n1');
    const named = restoreLearners(onlyLearner('Bo'), none, [learner('a2n', 'Ann')], ids);
    expect(named.learners.list).toEqual([
      { id: FIRST_LEARNER, name: 'Bo' },
      { id: 'a2n', name: 'Ann' },
    ]);
  });

  it('matches a learner with no name by id, and leaves out learners past the most', () => {
    const unnamed = restoreLearners(
      onlyLearner(''),
      () => progress('moves-1'),
      [learner(FIRST_LEARNER, '', 'moves-2')],
      ids,
    );
    expect(unnamed.merged).toBe(1);
    expect(Object.keys(unnamed.progress.get(FIRST_LEARNER)!.levels)).toHaveLength(2);
    const many = Array.from({ length: MAX_LEARNERS + 2 }, (_, k) => learner(`l${k}`, `L${k}`));
    const crowded = restoreLearners(onlyLearner('Bo'), none, many, ids);
    expect(crowded.learners.list).toHaveLength(MAX_LEARNERS);
    expect(crowded.left).toBe(3);
  });
});
