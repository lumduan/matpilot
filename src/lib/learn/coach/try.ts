/**
 * Running a changed program for the search (ADR 0039): its Python made from the blocks as the
 * level page makes it, then run on the level's mats as the page runs it, and checked by the
 * level's goals. The page gives `runOnMat`, whose run is in the simulation's own worker; the
 * tests give MicroPython in Node.
 *
 * Blockly is imported here (../../blocks/headless.ts), so the page loads this module only when the
 * helper is asked.
 */
import { generateSaved } from '../../blocks/headless';
import { MAIN_TAB_NAME } from '../../blocks/program-file';
import type { MovingGeometry, RobotBox } from '../../ldraw/moving';
import type { RobotProfile } from '../../robots/profile';
import { footprint } from '../../robots/shape';
import type { SimInput, SimResult } from '../../sim/runner';
import { stepsOf } from '../../sim/stepping';
import type { MatPixels } from '../../sim/sensors';
import { checkRun, type TrialRun } from '../check';
import { levelTrials, type Level, type Trial } from '../level';
import { programShape } from '../program';
import { levelSimInput } from '../run-input';
import { scenePixels } from '../scene';
import type { SearchTools } from './search';

export function programRunner({
  level,
  robot,
  parts,
  run,
}: {
  readonly level: Level;
  readonly robot: RobotProfile;
  readonly parts: {
    readonly moving: readonly MovingGeometry[];
    readonly body: readonly RobotBox[];
  } | null;
  readonly run: (input: SimInput, limitMs: number) => Promise<SimResult>;
}): SearchTools['run'] {
  const pixels = new Map<Trial, MatPixels>();
  const pixelsOf = (trial: Trial) => {
    const known = pixels.get(trial) ?? scenePixels(trial.scene);
    pixels.set(trial, known);
    return known;
  };
  const trials = levelTrials(level);
  return async (state, { physics, steps, limitMs }) => {
    const made = generateSaved([{ name: MAIN_TAB_NAME, workspace: state as object }], robot, {
      ...(steps ? { steps } : {}),
    });
    const files = steps ? made.stepped?.files : made.files;
    if (made.problems.length > 0 || !files) return null;
    const shape = programShape(state);
    let last: TrialRun | null = null;
    for (const trial of trials) {
      const input = levelSimInput(level, robot, files, pixelsOf(trial), parts, trial);
      const { physics: _physics, ...plain } = input;
      void _physics;
      const result = await run(physics ? input : plain, limitMs);
      last = { trial, result, verdict: checkRun(level, result, shape, footprint(robot), trial) };
      if (!last.verdict.passed) break;
    }
    if (!last) return null;
    return {
      passed: last.verdict.passed,
      run: last,
      starts: steps ? stepsOf(last.result.steps ?? [], made.stepped!.blocks) : [],
    };
  };
}
