/**
 * A loaded level's proof, run again (ADR 0023 D11): a level file that says its maker passed it
 * carries the passing program, and that program is run here as the level page runs a program
 * before the proof is kept. The Blocks page's generator makes its Python (without an editor on
 * the page), the simulation runs it on every version of the mat with the course robot, and the
 * course's checks decide. A file edited by hand cannot claim a proof it does not have.
 *
 * Blockly is imported here, so the page loads this module only when a proved level is opened.
 */
import * as Blockly from 'blockly/core';
import { generateTabs, type GeneratedProgram } from '../blocks/generator';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import type { MovingGeometry, RobotBox } from '../ldraw/moving';
import type { RobotProfile } from '../robots/profile';
import { footprint } from '../robots/shape';
import type { SimInput, SimResult } from '../sim/runner';
import { checkRun, combineRuns, type TrialRun } from './check';
import { levelTrials } from './level';
import { isProved, ownToLevel, type OwnLevel } from './own-level';
import { PROGRAM_BLOCK, programShape, type WorkspaceState } from './program';
import { levelSimInput } from './run-input';
import { scenePixels } from './scene';

/** A program's Python, as the level page's editor makes it, without an editor on the page. */
export function programPython(state: WorkspaceState, robot: RobotProfile): GeneratedProgram {
  registerBlocks();
  const workspace = new Blockly.Workspace();
  try {
    const program: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
    linkTab(workspace, () => program, null);
    loadWorkspace(workspace, state);
    return generateTabs(program, { robot });
  } finally {
    workspace.dispose();
  }
}

/**
 * The blocks under "when the program starts" as Blockly keeps them, without ids and places: two
 * programs written differently (a level's by hand, the editor's by Blockly) read the same when
 * they are the same blocks.
 */
function normalBody(state: WorkspaceState): string {
  registerBlocks();
  const workspace = new Blockly.Workspace();
  try {
    loadWorkspace(workspace, state);
    const top = workspace.getBlocksByType(PROGRAM_BLOCK, false)[0];
    const first = top?.getNextBlock();
    const saved = first
      ? Blockly.serialization.blocks.save(first, { addCoordinates: false })
      : null;
    return JSON.stringify(saved, (key, value: unknown) => (key === 'id' ? undefined : value));
  } finally {
    workspace.dispose();
  }
}

/** Whether two programs are the same blocks (a predict level's proof is its own program, D13). */
export function sameProgram(a: WorkspaceState, b: WorkspaceState): boolean {
  return normalBody(a) === normalBody(b);
}

/** What runs the program on a mat: the simulation's worker on the page, MicroPython in tests. */
export interface ProofRunner {
  readonly robot: RobotProfile;
  readonly parts: {
    readonly moving: readonly MovingGeometry[];
    readonly body: readonly RobotBox[];
  } | null;
  readonly run: (input: SimInput) => Promise<SimResult>;
}

export type ProofCheck =
  /** The level claims no proof (or one for the level as it was before a change). */
  | { readonly kind: 'none' }
  /** Its maker's solution passed here, in this many blocks. */
  | { readonly kind: 'held'; readonly blocks: number }
  /** It did not pass, and why, in words. */
  | { readonly kind: 'failed'; readonly why: string }
  /** It could not be run to its end here (the simulation took too long on this device). */
  | { readonly kind: 'unrun' };

/** Runs a proved level's solution on every version of its mat, and says whether it passes. */
export async function checkProof(level: OwnLevel, runner: ProofRunner): Promise<ProofCheck> {
  if (!isProved(level) || !level.solution) return { kind: 'none' };
  // A predict level is proved by its own starting program, run as it is: its players predict it.
  if (level.kind === 'predict' && (!level.program || !sameProgram(level.solution, level.program))) {
    return { kind: 'failed', why: 'its solution is not its starting program' };
  }
  const played = ownToLevel(level);
  const generated = programPython(level.solution, runner.robot);
  if (generated.problems.length > 0) {
    return { kind: 'failed', why: generated.problems[0]!.message };
  }
  const shape = programShape(level.solution);
  const runs: TrialRun[] = [];
  for (const trial of levelTrials(played)) {
    const input = levelSimInput(
      played,
      runner.robot,
      generated.files,
      scenePixels(trial.scene),
      runner.parts,
      trial,
    );
    const result = await runner.run(input);
    // The page's worker gives up after a while; that is this device, not the program.
    if (result.end.reason === 'busy') return { kind: 'unrun' };
    runs.push({
      trial,
      result,
      verdict: checkRun(played, result, shape, footprint(runner.robot), trial),
    });
  }
  const verdict = combineRuns(played, runs);
  if (!verdict.passed) {
    const why =
      verdict.ended ??
      verdict.goals.find((goal) => !goal.ok)?.message ??
      'it did not do every goal';
    return { kind: 'failed', why };
  }
  return { kind: 'held', blocks: verdict.blocks };
}
