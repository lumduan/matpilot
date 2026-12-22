import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseProgramFile } from '../blocks/program-file';
import { realBoxTable } from '../ldraw/test-models';
import { levelById } from './course';
import { COURSE_ROBOT_FILE, courseRobot } from './course-robot';
import { solutionWorkspace } from './level';
import { newOwnLevel, ownToLevel } from './own-level';
import {
  FROM_LEARN_KEY,
  fromLearnData,
  fromLearnFileName,
  learnProgramName,
  readFromLearn,
} from './to-blocks';

const robot = courseRobot(
  readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOT_FILE), 'utf8'),
  realBoxTable(),
)!;
const level = levelById('controller-4')!;
const state = solutionWorkspace(level);
const PYTHON = [{ name: 'main.py', code: 'print("hello")\n' }];

describe('a level’s program for the Blocks page', () => {
  it('is an ordinary program file with the level’s blocks, its Python and the course robot', () => {
    const handed = readFromLearn(
      fromLearnData(level, state, robot, PYTHON, '2026-12-03T23:00:00Z'),
    );
    expect(handed).not.toBeNull();
    expect(handed!.level).toBe('controller-4');
    expect(handed!.name).toBe('Learn 8-4 A and B work the claw');
    expect(fromLearnFileName(handed!)).toBe('Learn 8-4 A and B work the claw.matpilot.json');
    const file = parseProgramFile(handed!.text, 'x');
    expect(file.ok && file.tabs).toEqual([{ name: 'main', workspace: state }]);
    expect(file.ok && file.robot?.id).toBe(robot.id);
    expect(file.ok && file.robot?.drive).toEqual(robot.drive);
    const { python } = JSON.parse(handed!.text) as { python: unknown };
    expect(python).toEqual([{ file: 'main.py', lines: ['print("hello")'] }]);
  });

  it('names a made level’s program without a number (ADR 0023)', () => {
    const made = ownToLevel({
      ...newOwnLevel('own-abcd1234', '2026-12-04T00:00:00Z'),
      title: 'Go green',
    });
    expect(learnProgramName(made)).toBe('Learn Go green');
    const handed = readFromLearn(fromLearnData(made, state, robot, PYTHON, '2026-12-04T00:00:00Z'));
    expect(handed?.name).toBe('Learn Go green');
  });

  it('refuses anything else', () => {
    expect(FROM_LEARN_KEY).toBe('matpilot.blocks.fromLearn.v1');
    for (const raw of [
      null,
      '',
      'not json',
      '[]',
      JSON.stringify({ from: 'mats', level: 'x', text: '{}' }),
      JSON.stringify({ from: 'learn', level: 'x', text: '{"format":"other"}' }),
      JSON.stringify({ from: 'learn', level: 3, text: '{}' }),
    ]) {
      expect(readFromLearn(raw), String(raw)).toBeNull();
    }
  });
});
