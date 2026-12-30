/**
 * A made level (ADR 0023) plays as a course level: made into a `Level`, its maker's solution goes
 * through the Blocks page's generator and runs on its mat with the course robot (MicroPython in
 * Node), as `levels.test.ts` runs the course's. And every block the maker may offer compiles.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { generateTabs } from '../blocks/generator';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { readLdraw } from '../ldraw/model';
import { movingGeometry } from '../ldraw/moving';
import { robotFromModel } from '../ldraw/robot-from-model';
import { realBoxTable } from '../ldraw/test-models';
import { footprint } from '../robots/shape';
import { packLevel, unpackLevel } from '../share/level-link';
import { loadRapier } from '../sim/expect-runs';
import { runProgram, type LoadMicroPython } from '../sim/runner';
import {
  addToList,
  changeVariable,
  clawTo,
  clawZero,
  clearList,
  closeClaw,
  colour,
  colourIs,
  colourSeen,
  call,
  compare,
  controllerDrive,
  controllerMotor,
  define,
  followBetweenUntil,
  forever,
  followLine,
  forEachIn,
  howManyIn,
  ifElse,
  itemOf,
  lineUp,
  move,
  moveUntil,
  number,
  openClaw,
  repeat,
  repeatUntil,
  setItemOf,
  setNumber,
  setVariable,
  squareWall,
  takeOut,
  turn,
  variable,
  wait,
} from './blocks';
import { checkRun } from './check';
import { levelById } from './course';
import { COURSE_MOVING, COURSE_ROBOT_FILE, courseRobot } from './course-robot';
import { solutionWorkspace, startWorkspace } from './level';
import { checkProof, sameProgram, type ProofRunner } from './own-proof';
import { canRemix, remixOf } from './own-remix';
import { levelFileText, parseLevelFile } from './own-file';
import { BLOCK_INPUTS, OWN_BLOCKS, allowedTypes, cleanProgram, notOffered } from './own-blocks';
import {
  PARCEL_SIZES,
  fingerprint,
  levelProblems,
  newOwnLevel,
  ownToLevel,
  type OwnLevel,
} from './own-level';
import { programShape, programWorkspace, type BlockState, type WorkspaceState } from './program';
import { levelSimInput } from './run-input';
import { scenePixels } from './scene';

const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOT_FILE), 'utf8');
const table = realBoxTable();
const robot = courseRobot(text, table)!;
const read = readLdraw(text, COURSE_ROBOT_FILE);
if (!read.ok) throw new Error(read.message);
const found = robotFromModel(read.model, table);
if (!found.ok) throw new Error(found.message);
const geometry = movingGeometry(read.model, found.robot.frame, table, COURSE_MOVING);
const parts = { moving: geometry.parts, body: geometry.body };

const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

function python(state: WorkspaceState) {
  const workspace = new Blockly.Workspace();
  opened.push(workspace);
  const program: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => program, null);
  loadWorkspace(workspace, state);
  return generateTabs(program, { robot });
}

/** The level made into a course level, and the program run on its mat and checked. */
async function play(own: OwnLevel, state: WorkspaceState) {
  const level = ownToLevel(own);
  const generated = python(state);
  expect(generated.problems).toEqual([]);
  const result = await runProgram(
    loadMicroPython as unknown as LoadMicroPython,
    levelSimInput(level, robot, generated.files, scenePixels(level.scene), parts),
    { loadRapier },
  );
  return checkRun(level, result, programShape(state), footprint(robot));
}

/** Proved: the solution kept, and the fingerprint of the level it passed. */
const proved = (level: OwnLevel, solution: readonly BlockState[]): OwnLevel => ({
  ...level,
  solution: programWorkspace(solution),
  provedFor: fingerprint(level),
});

const NOW = '2026-12-04T10:00:00.000Z';
const RUNS_MS = 30_000;

/** Round the block: a fixed block between the robot and the Green house; bump nothing. */
function roundTheBlock(): OwnLevel {
  const level = newOwnLevel('own-round001', NOW);
  return {
    ...level,
    title: 'Round the block',
    scene: {
      ...level.scene,
      zones: [
        {
          id: 'zone-1',
          label: 'Green house',
          kind: 'goal',
          colour: 'green',
          xMm: 900,
          yMm: 350,
          widthMm: 200,
          heightMm: 200,
        },
      ],
      obstacles: [
        {
          id: 'block-1',
          label: 'block',
          xMm: 600,
          yMm: 450,
          lengthMm: 60,
          widthMm: 200,
          heightMm: 80,
        },
      ],
    },
    goals: [{ kind: 'robot-in', zone: 'zone-1' }, { kind: 'no-bump' }],
  };
}

/** Carry it: a small parcel 80 mm ahead of the wheels after a 250 mm drive, as in level 7-1. */
function carryIt(): OwnLevel {
  const level = newOwnLevel('own-carry001', NOW);
  return {
    ...level,
    title: 'Carry it',
    blocks: ['move', 'turn', 'claw-close', 'claw-open'],
    scene: {
      ...level.scene,
      zones: [
        {
          id: 'zone-1',
          label: 'Blue house',
          kind: 'goal',
          colour: 'blue',
          xMm: 350,
          yMm: 650,
          widthMm: 200,
          heightMm: 200,
        },
      ],
      parcels: [
        {
          id: 'parcel-1',
          label: 'blue parcel',
          colour: 'blue',
          xMm: 530,
          yMm: 450,
          ...PARCEL_SIZES.small,
        },
      ],
    },
    goals: [
      { kind: 'parcel-in', parcel: 'parcel-1', zone: 'zone-1' },
      { kind: 'carried', parcel: 'parcel-1' },
    ],
  };
}

describe('a made level', () => {
  it(
    'passes with its maker’s solution, in that many blocks for three stars',
    async () => {
      const level = proved(roundTheBlock(), [
        turn(-90),
        move(250),
        turn(90),
        move(800),
        turn(90),
        move(250),
      ]);
      expect(levelProblems(level, footprint(robot))).toEqual([]);
      const verdict = await play(level, level.solution!);
      expect(verdict.goals.filter((goal) => !goal.ok).map((goal) => goal.message)).toEqual([]);
      expect(verdict.passed).toBe(true);
      expect(ownToLevel(level).best).toBe(6);
      expect(verdict.stars).toBe(3);
      // Straight through the block: it bumps, and stops short.
      const straight = await play(level, programWorkspace([move(700)]));
      expect(straight.passed).toBe(false);
      expect(straight.goals.find((goal) => goal.goal.kind === 'no-bump')?.message).toBe(
        'The robot bumped into the block.',
      );
    },
    RUNS_MS,
  );

  it(
    'with a claw parcel, passes when the claw carries it home, from its file',
    async () => {
      const made = proved(carryIt(), [move(250), closeClaw(), turn(-90), move(300), openClaw()]);
      // Through its file, as a teammate would load it from GitHub.
      const read = parseLevelFile(levelFileText(made, NOW));
      if (!read.ok) throw new Error(read.message);
      const verdict = await play(read.level, read.level.solution!);
      expect(verdict.goals.filter((goal) => !goal.ok).map((goal) => goal.message)).toEqual([]);
      expect(verdict.passed).toBe(true);
    },
    RUNS_MS,
  );
});

describe('the blocks a made level may offer', () => {
  it('make Python together, and are all allowed by the list', () => {
    const variables = ['count', 'seen'];
    const program = programWorkspace(
      [
        move(100),
        turn(90),
        wait(1),
        repeat(2, [move(50)]),
        repeatUntil(colourIs('RED'), [move(20)]),
        moveUntil('LINE'),
        ifElse(colourIs('BLUE'), [turn(90)], [turn(-90)]),
        followBetweenUntil(),
        followLine(100),
        lineUp(),
        squareWall(),
        closeClaw(),
        openClaw(),
        clawZero(),
        clawTo(0),
        setNumber('count', 0),
        changeVariable('count', 1),
        ifElse(compare(variable('count'), number(1)), [move(10)]),
        setVariable('seen', colourSeen()),
        ifElse(compare(variable('seen'), colour('BLUE')), [move(10)]),
        addToList('my_list', 90),
        setItemOf('my_list', 1, 45),
        forEachIn('my_list', 'item', [setVariable('count', variable('item'))]),
        setVariable('count', itemOf('my_list', 1)),
        setVariable('count', howManyIn('my_list')),
        setVariable('count', takeOut('my_list', 'FIRST')),
        clearList('my_list'),
        call('zig'),
        // A controller program (D14): read the controller again and again.
        forever([controllerDrive(), controllerMotor('A_B', 'E-')]),
      ],
      [define('zig', [move(10)])],
      variables,
    );
    const allowed = allowedTypes(
      OWN_BLOCKS.map((block) => block.id),
      variables,
      ['zig'],
    );
    // setVariable with a value block is "set … to"; the list's "set" is the same block type.
    expect(notOffered(program, allowed)).toEqual([]);
    expect(python(program).problems).toEqual([]);
    // A file's program is rebuilt from what these blocks can be: a sound one comes back the same.
    const cleaned = cleanProgram(JSON.parse(JSON.stringify(program)));
    expect(cleaned).toEqual({ ok: true, state: program, unknown: [] });
  });

  it('are the block types the program cleaner knows, with the inputs their blocks have', () => {
    expect(
      [
        ...allowedTypes(
          OWN_BLOCKS.map((block) => block.id),
          ['x'],
          ['y'],
        ),
      ].sort(),
    ).toEqual(Object.keys(BLOCK_INPUTS).sort());
    const workspace = new Blockly.Workspace();
    opened.push(workspace);
    for (const [type, inputs] of Object.entries(BLOCK_INPUTS)) {
      const block = workspace.newBlock(type);
      const has = block.inputList.filter((input) => input.connection).map((input) => input.name);
      // An "if" starts with IF0 and DO0; the cleaner allows its other parts by pattern.
      expect(has, type).toEqual(type === 'controls_if' ? ['IF0', 'DO0'] : inputs);
    }
  });
});

/** The simulation as the page runs it, with MicroPython in Node. */
const runner: ProofRunner = {
  robot,
  parts,
  run: (input) => runProgram(loadMicroPython as unknown as LoadMicroPython, input, { loadRapier }),
};

describe('a loaded level’s proof, run again (ADR 0023 D11)', () => {
  it(
    'holds for a solution that passes every version of the mat, and fails for one that guesses',
    async () => {
      // “Blue or green?”, made your own: a card of either colour at the crossroads.
      const course = levelById('sensors-2')!;
      expect(canRemix(course)).toBe(true);
      const level = remixOf(course, 'own-cards001', NOW);
      expect(level.trials).toHaveLength(1);
      const proved = (solution: WorkspaceState): OwnLevel => ({
        ...level,
        solution,
        provedFor: fingerprint(level),
      });
      // Through its file, as a loaded level is.
      const read = parseLevelFile(levelFileText(proved(solutionWorkspace(course)), NOW));
      if (!read.ok) throw new Error(read.message);
      expect(await checkProof(read.level, runner)).toEqual({
        kind: 'held',
        blocks: course.best,
      });
      // A file that claims the blind program passes: it passes the blue card only.
      const guess = await checkProof(proved(programWorkspace(course.blind!)), runner);
      expect(guess.kind).toBe('failed');
      expect(guess.kind === 'failed' && guess.why).toMatch(/^Green card: /);
      // No proof claimed, nothing run.
      expect(await checkProof(level, runner)).toEqual({ kind: 'none' });
    },
    RUNS_MS,
  );

  it(
    'holds for a predict level’s answer, and fails for a wrong one',
    async () => {
      const course = levelById('loops-4')!;
      const level = remixOf(course, 'own-quiz0001', NOW);
      expect(level.kind).toBe('predict');
      expect(levelProblems(level)).toEqual([]);
      const proved = (asked: OwnLevel): OwnLevel => ({
        ...asked,
        solution: startWorkspace(course),
        provedFor: fingerprint(asked),
      });
      expect(await checkProof(proved(level), runner)).toMatchObject({ kind: 'held' });
      const wrong = { ...level, prediction: { ...level.prediction!, answer: 'b' } };
      const failed = await checkProof(proved(wrong), runner);
      expect(failed.kind).toBe('failed');
      // Passed with another program that stops in the answer: not a proof of this question.
      const other = {
        ...level,
        solution: programWorkspace([turn(-90), move(200)]),
        provedFor: fingerprint(level),
      };
      expect(await checkProof(other, runner)).toEqual({
        kind: 'failed',
        why: 'its solution is not its starting program',
        whySaid: { key: 'own.proof.notStart' },
      });
    },
    RUNS_MS,
  );
});

describe('a level from a link, its solution run here (ADR 0042, amended 2026-12-29)', () => {
  it(
    'is solved when that solution passes, whatever the link was made from, and else is not',
    async () => {
      const course = levelById('moves-2')!;
      const level = remixOf(course, 'own-link0001', NOW);
      const from = async (solution: WorkspaceState) => {
        const made = await packLevel({ ...level, solution, provedFor: fingerprint(level) });
        const opened = await unpackLevel(made.ok ? made.packed : '');
        if (!opened.ok) throw new Error(opened.message);
        return checkProof(opened.level, runner);
      };
      expect(await from(solutionWorkspace(course))).toEqual({ kind: 'held', blocks: course.best });
      expect((await from(programWorkspace([move(10)]))).kind).toBe('failed');
    },
    RUNS_MS,
  );
});

describe('a predict level’s program, compared', () => {
  it('is the same program as Blockly saves it, and another program is not', () => {
    const start = startWorkspace(levelById('loops-4')!);
    const workspace = new Blockly.Workspace();
    opened.push(workspace);
    loadWorkspace(workspace, start);
    const saved = Blockly.serialization.workspaces.save(workspace) as WorkspaceState;
    expect(saved).not.toEqual(start);
    expect(sameProgram(saved, start)).toBe(true);
    expect(sameProgram(programWorkspace([move(200)]), start)).toBe(false);
  });
});

describe('a made level driven by a recording, or with blocks of your own (ADR 0023 D14, D15)', () => {
  const provedWith = (level: OwnLevel, solution: WorkspaceState): OwnLevel => ({
    ...level,
    solution,
    provedFor: fingerprint(level),
  });

  it(
    'plays the driver’s recording to its maker’s program, and passes with it',
    async () => {
      const course = levelById('controller-4')!;
      const level = remixOf(course, 'own-drive001', NOW);
      expect(levelProblems(level)).toEqual([]);
      const read = parseLevelFile(levelFileText(provedWith(level, solutionWorkspace(course)), NOW));
      if (!read.ok) throw new Error(read.message);
      expect(await checkProof(read.level, runner)).toMatchObject({ kind: 'held' });
      // Without the claw's buttons, the recording cannot carry the parcel.
      const noClaw = programWorkspace([forever([controllerDrive()])]);
      expect((await checkProof(provedWith(level, noClaw), runner)).kind).toBe('failed');
    },
    RUNS_MS,
  );

  it(
    'runs a block of your own filled in its “define”, and not an empty one',
    async () => {
      const course = levelById('functions-1')!;
      const level = remixOf(course, 'own-func0001', NOW);
      expect(levelProblems(level)).toEqual([]);
      expect(await checkProof(provedWith(level, solutionWorkspace(course)), runner)).toMatchObject({
        kind: 'held',
      });
      expect((await checkProof(provedWith(level, startWorkspace(course)), runner)).kind).toBe(
        'failed',
      );
    },
    RUNS_MS,
  );
});
