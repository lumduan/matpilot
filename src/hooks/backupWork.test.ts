/**
 * The backup of everything, from a browser's own storage and back into another's (ADR 0031, D5):
 * which kept things go in the file, and that a program a page has is never replaced unasked. The
 * file's format is tested in src/lib/backup/backup.test.ts; the mats, which IndexedDB keeps, in a
 * real browser by scripts/e2e/learn_start_keep.py.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseBackupFile, type Backup } from '@/lib/backup/backup';
import { MAIN_TAB_NAME, parseProgramFile } from '@/lib/blocks/program-file';
import { programMetaData } from '@/lib/blocks/program-meta';
import { STARTER_WORKSPACE } from '@/lib/blocks/starter';
import { readFromLearn } from '@/lib/learn/from-learn';
import { newOwnLevel } from '@/lib/learn/own-level';
import { ownLevelsText } from '@/lib/learn/own-store';
import { EXAMPLE_PROGRAMS } from '@/lib/program/examples';
import { newRobot } from '@/lib/robots/profile';
import { handToBlocks, makeBackup, restoreBackup } from './backupWork';

/** Where each part of a child's work is kept: all of it goes in the backup. */
const WORK = [
  'matpilot.learn.learners.v1',
  'matpilot.learn.progress.v1',
  // The certificate's name from before learners: it became the first learner's name.
  'matpilot.learn.name.v1',
  'matpilot.learn.own.v1',
  'matpilot.robots.v1',
  'matpilot.mats.paths.v1',
  'matpilot.blocks.tabs.v2',
  'matpilot.blocks.program.v1',
  // The Blocks page's program from before tabs.
  'matpilot.blocks.workspace.v1',
  'matpilot.program.source.v1',
];

/** Everything else kept in the browser, and why the backup leaves it out. */
const LEFT_OUT: Readonly<Record<string, string>> = {
  'matpilot.github.token.v1': 'a secret: whoever has it can change the team’s files',
  'matpilot.ai.keys.v1': 'a secret, and somebody pays for its use',
  'matpilot.github.v1': 'a setting: the repository, its folder and a name for the saves',
  'matpilot.github.links.v1': 'which GitHub file a robot or a mat here came from',
  'matpilot.ai.v1': 'a setting',
  'matpilot.ai.usage.v1': 'today’s count on this computer',
  'matpilot.ai.journal.v1':
    'the last questions to the AI and its answers: notes for the adult here, not to hand on',
  'matpilot.ai.mode.v1': 'a setting',
  'matpilot.blocks.fromLearn.v1': 'a copy on its way to the Blocks page',
  'matpilot.blocks.incoming.v1': 'a copy of a mat’s path on its way to the Blocks page',
  'matpilot.mats.try.v1': 'a note to the Mats page, for the minute after Try on screen',
  'matpilot.in-app.told.v1': 'that this device was told once that the page is inside another app',
  'matpilot.blocks.fromVideo.v1': 'a copy on its way to the Blocks page',
  'matpilot.blocks.videoOpened.v1': 'the mark of the last video program opened',
  'matpilot.blocks.last.v1':
    'programs the Blocks page showed before: a second chance on this computer, which goes by itself',
  'matpilot.blocks.python.v1': 'made from the blocks, for the Mats page',
  'matpilot.program.example.v1': 'which example was loaded last',
  'matpilot.hardware-test.v1': 'a test of this computer and its hub, which has its own report',
  'matpilot.blocks.view.v1': 'how the page is laid out',
  'matpilot.blocks.python-panel.v1': 'how the page is laid out',
  'matpilot.blocks.monitor.v1': 'how the page is laid out',
  'matpilot.blocks.plotter.v1': 'how the page is laid out',
  'matpilot.blocks.controller.v1': 'how the page is laid out',
  'matpilot.blocks.ai.v1': 'how the page is laid out',
  'matpilot.mats.side.v1': 'how the page is laid out',
  'matpilot.robots.to-measure.v1':
    'a reminder of which lengths of a robot are still to be measured, beside the robot itself',
  'matpilot.mats.open.v1': 'which mat is open',
  'matpilot.locale.v1': 'a setting',
  'matpilot.learn.pair.tab':
    'which two sit at this computer now, gone with the tab: each one’s stars are in the backup',
  'matpilot.locale.tab': 'the language of the address a tab was opened at, gone with the tab',
  'matpilot.learn.colourSensors.v1': 'a setting: how the robot beside this computer is built',
  'matpilot.blockWords.v1': 'a setting',
  'matpilot.theme.v1': 'a setting',
  'matpilot.colourNames.v1': 'a setting',
  'matpilot.draw.ink.v1': 'a setting: the colour of the drawn line',
  'matpilot.view-3d.tab': '3D asked for on a slow device, gone with the tab',
  'matpilot.sound.effects.v1': 'a setting',
  'matpilot.sound.motors.v1': 'a setting',
  'matpilot.live.enabled.v1': 'a setting',
  'matpilot.offline.updateMode': 'a setting',
  'matpilot.blockHelp.touchHint.v1': 'a tip shown once',
  'matpilot.lessons.ranges.v1': 'how this host serves the clips',
};

class FakeStorage {
  readonly kept = new Map<string, string>();
  full = false;
  getItem = (key: string) => this.kept.get(key) ?? null;
  setItem = (key: string, value: string) => {
    if (this.full) throw new Error('QuotaExceededError');
    this.kept.set(key, value);
  };
  removeItem = (key: string) => void this.kept.delete(key);
  put = (key: string, value: unknown) => this.kept.set(key, JSON.stringify(value));
  read = (key: string): unknown => JSON.parse(this.kept.get(key) ?? 'null') as unknown;
}

let local: FakeStorage;
let session: FakeStorage;
/** Another browser, or this one cleared. */
function newBrowser() {
  local = new FakeStorage();
  session = new FakeStorage();
  vi.stubGlobal('window', {
    localStorage: local,
    sessionStorage: session,
    dispatchEvent: () => true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
}
beforeEach(() => {
  vi.stubGlobal('StorageEvent', class {});
  newBrowser();
});

const TABS = 'matpilot.blocks.tabs.v2';
const META = 'matpilot.blocks.program.v1';
const PYTHON = 'matpilot.program.source.v1';

const workspace = (...blocks: object[]) => ({ blocks: { languageVersion: 0, blocks } });
const mainWith = (id: string, seconds: number) => ({
  ...workspace({
    type: 'mp_program',
    id,
    x: 24,
    y: 24,
    next: {
      block: {
        type: 'mp_wait_seconds',
        id: `${id}-wait`,
        inputs: { SECONDS: { shadow: { type: 'math_number', id: 'n', fields: { NUM: seconds } } } },
      },
    },
  }),
});
const ROBOT = { ...newRobot('Claw'), id: 'r-1' };
/** Three tabs, one of them open, a variable and the robot. */
const MINE = {
  tabs: [
    { name: MAIN_TAB_NAME, workspace: mainWith('m', 2) },
    {
      name: 'drive',
      workspace: {
        ...workspace({ type: 'variables_set', id: 's', x: 5, y: 5, fields: { VAR: { id: 'v1' } } }),
        variables: [{ name: 'speed', id: 'v1' }],
      },
    },
    { name: 'claw', workspace: workspace() },
  ],
  active: 'drive',
};
const mine = { name: 'Harbour run', github: null, robot: ROBOT };
/** The starter program as the editor saves it: with an id on every block, and dragged a little. */
const STARTER = {
  tabs: [
    {
      name: MAIN_TAB_NAME,
      workspace: {
        blocks: {
          languageVersion: 0,
          blocks: [{ ...STARTER_WORKSPACE.blocks.blocks[0], id: 'Zz1', x: 200, y: 90 }],
        },
      },
    },
  ],
  active: MAIN_TAB_NAME,
};
const starter = { name: 'My program', github: null, robot: null };
const SOURCE = 'from pybricks.hubs import PrimeHub\nprint("my own")\n';

function keepProgram(tabs: object, meta: Parameters<typeof programMetaData>[0]) {
  local.put(TABS, tabs);
  local.put(META, programMetaData(meta));
}

async function backup(): Promise<Backup & { readonly text: string }> {
  const { text } = await makeBackup('all');
  const parsed = parseBackupFile(text);
  if (!parsed.ok) throw new Error(parsed.said.key);
  return { ...parsed.backup, text };
}
const version = (text: string) => (JSON.parse(text) as { version: number }).version;

describe('what the backup holds (ADR 0031, D5)', () => {
  it('has a place for every thing the site keeps in the browser: in the file, or left out and why', () => {
    const root = join(__dirname, '..');
    const found = new Set<string>();
    for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file)) continue;
      for (const [, key] of readFileSync(join(root, file), 'utf8').matchAll(
        /'(matpilot\.[A-Za-z][\w.-]*)'/g,
      )) {
        if (!key!.startsWith('matpilot.org')) found.add(key!);
      }
    }
    // A new key: a child's work goes in the backup (src/lib/backup/backup.ts) and in WORK above;
    // anything else goes in LEFT_OUT with the reason.
    expect([...found].sort()).toEqual([...WORK, ...Object.keys(LEFT_OUT)].sort());
  });

  it('never holds a GitHub token, an AI key, a setting or a GitHub address', async () => {
    keepProgram(MINE, {
      ...mine,
      github: { repository: 'SECRET-team/robots', path: 'SECRET.matpilot.json', sha: 'SECRETsha' },
    });
    local.setItem(PYTHON, SOURCE);
    for (const key of Object.keys(LEFT_OUT)) {
      local.setItem(key, `SECRET ${key}`);
      session.setItem(key, `SECRET ${key}`);
    }
    local.put('matpilot.ai.keys.v1', { anthropic: 'SECRET-ant', openai: 'SECRET-oai' });
    session.put('matpilot.ai.keys.v1', { deepseek: 'SECRET-ds' });
    const { text, program, python } = await backup();
    expect(program?.name).toBe('Harbour run');
    expect(python).toBe(SOURCE);
    expect(text).not.toMatch(/SECRET/i);
  });

  it('leaves out the starter program and the examples: they are nobody’s work', async () => {
    expect(await backup()).toMatchObject({ program: null, python: null });
    keepProgram(STARTER, starter);
    local.setItem(PYTHON, EXAMPLE_PROGRAMS[2]!.source);
    const none = await backup();
    expect(none).toMatchObject({ program: null, python: null });
    // A MatPilot from before opens it too.
    expect(version(none.text)).toBe(2);
    // With a name of its own, or a GitHub file, it is somebody's.
    keepProgram(STARTER, { ...starter, name: 'Ann starts' });
    const named = await backup();
    expect(named.program?.name).toBe('Ann starts');
    expect(version(named.text)).toBe(3);
  });

  it('holds a program kept from before tabs', async () => {
    local.put('matpilot.blocks.workspace.v1', mainWith('old', 5));
    expect((await backup()).program?.tabs).toEqual([
      { name: MAIN_TAB_NAME, workspace: mainWith('old', 5) },
    ]);
  });
});

describe('restoring the two pages’ programs', () => {
  const full = async () => {
    keepProgram(MINE, mine);
    local.setItem(PYTHON, SOURCE);
    local.setItem('matpilot.learn.own.v1', ownLevelsText([newOwnLevel('own-abcd1234', 'now')]));
    const made = await backup();
    newBrowser();
    return made;
  };

  it('gives another browser the same program, tab by tab, with its name and robot', async () => {
    const report = await restoreBackup(await full());
    expect(local.read(TABS)).toEqual({ tabs: MINE.tabs });
    expect(local.read(META)).toEqual(programMetaData(mine));
    expect(local.getItem(PYTHON)).toBe(SOURCE);
    expect(report).toMatchObject({
      programPut: 'Harbour run',
      programWaits: null,
      pythonPut: true,
      pythonWaits: null,
      added: 3,
      failed: 0,
    });
    // The same file again: everything is there already, and nothing is asked.
    expect(await restoreBackup(await backup())).toMatchObject({
      programPut: null,
      programWaits: null,
      pythonPut: false,
      pythonWaits: null,
      added: 0,
      same: 3,
    });
  });

  it('puts it in the place of the untouched starter, whose Python the Mats page then forgets', async () => {
    const made = await full();
    keepProgram(STARTER, { ...starter, robot: ROBOT });
    local.put('matpilot.blocks.python.v1', { name: 'My program', files: [] });
    local.setItem(PYTHON, EXAMPLE_PROGRAMS[0]!.source);
    expect(await restoreBackup(made)).toMatchObject({ programPut: 'Harbour run', pythonPut: true });
    expect(local.read(TABS)).toEqual({ tabs: MINE.tabs });
    expect(local.getItem('matpilot.blocks.python.v1')).toBeNull();
  });

  it('never replaces a program that is there: it gives the backup’s back to choose', async () => {
    const made = await full();
    const theirs = { tabs: [{ name: MAIN_TAB_NAME, workspace: mainWith('m', 3) }] };
    keepProgram(theirs, { ...mine, name: 'My program' });
    local.setItem(PYTHON, 'print("theirs")\n');
    const before = new Map(local.kept);
    const report = await restoreBackup(made);
    expect(report).toMatchObject({ programPut: null, pythonPut: false, pythonWaits: SOURCE });
    expect(report.programWaits).toEqual(made.program);
    for (const key of [TABS, META, PYTHON]) expect(local.getItem(key)).toBe(before.get(key));

    // Open it on the Blocks page: the hand-over a Learn level uses, which that page asks about.
    expect(handToBlocks(report.programWaits!)).toBe(true);
    expect(local.getItem(TABS)).toBe(before.get(TABS));
    const handed = readFromLearn(local.getItem('matpilot.blocks.fromLearn.v1'));
    expect(handed).toMatchObject({ from: 'backup', name: 'Harbour run' });
    const opened = parseProgramFile(handed!.text, '');
    expect(opened.ok && opened.tabs).toEqual(MINE.tabs);
    expect(opened.ok && opened.robot).toEqual(made.program!.robot);
  });

  it('asks too when only the name, the robot or one number is another', async () => {
    const made = await full();
    const near = structuredClone(MINE);
    near.tabs[0]!.workspace = mainWith('m', 2.5);
    for (const [tabs, meta] of [
      [MINE, { ...mine, name: 'Harbour run 2' }],
      [MINE, { ...mine, robot: null }],
      [near, mine],
    ] as const) {
      keepProgram(tabs, meta);
      expect((await restoreBackup(made)).programWaits?.name).toBe('Harbour run');
      expect(local.read(TABS)).toEqual(tabs);
    }
  });

  it('counts a program the browser would not keep, and says it is not there', async () => {
    const made = await full();
    local.full = true;
    const report = await restoreBackup(made);
    expect(report).toMatchObject({ programPut: null, programWaits: null, pythonPut: false });
    expect(report.failed).toBeGreaterThanOrEqual(2);
    expect(handToBlocks(made.program!)).toBe(false);
  });

  it('leaves the two pages alone with a backup from before them', async () => {
    keepProgram(MINE, mine);
    const old = parseBackupFile('{"format":"matpilot-backup","version":1}');
    if (!old.ok) throw new Error('refused');
    expect(await restoreBackup(old.backup)).toMatchObject({
      programPut: null,
      programWaits: null,
      pythonPut: false,
      pythonWaits: null,
      failed: 0,
    });
    expect(local.read(TABS)).toEqual(MINE);
  });
});
