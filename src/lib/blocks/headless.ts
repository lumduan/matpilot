/**
 * A saved program's Python made again from its blocks, without an editor on the page: what the
 * Blocks page would send to the hub. The Mats page runs this, never the Python a file carries,
 * since a file can hold any Python beside its blocks (a security review, 2026-12-04, found a
 * program tried on a mat could do what its blocks do not show).
 *
 * Blockly is imported here, so pages load this module only when they need it.
 */
import * as Blockly from 'blockly/core';
import type { RobotProfile } from '../robots/profile';
import type { TraceLine } from '../sim/runner';
import { blockWords } from './block-words';
import { generateTabs, type GenerateOptions, type GeneratedProgram } from './generator';
import type { ProgramTabState } from './program-file';
import { loadWorkspace, registerBlocks } from './register';
import { MAIN_TAB_ID, cleanTabNames, linkTab, type ProgramTab } from './tabs';
import { blockOfTrace } from './why-stopped';

/** Opens a saved program's tabs (main first) as the Blocks page would, for as long as `read` runs. */
function withSaved<T>(tabs: readonly ProgramTabState[], read: (program: ProgramTab[]) => T): T {
  registerBlocks();
  const named = cleanTabNames(tabs);
  const program: ProgramTab[] = named.map((tab, index) => ({
    id: index === 0 ? MAIN_TAB_ID : `saved-${index}`,
    name: tab.name,
    workspace: new Blockly.Workspace(),
  }));
  const wasEnabled = Blockly.Events.isEnabled();
  if (wasEnabled) Blockly.Events.disable();
  try {
    for (const tab of program) linkTab(tab.workspace, () => program);
    for (const [index, tab] of named.entries()) {
      loadWorkspace(program[index]!.workspace, tab.workspace);
    }
    return read(program);
  } finally {
    if (wasEnabled) Blockly.Events.enable();
    for (const tab of program) tab.workspace.dispose();
  }
}

/** Makes the Python of a saved program's tabs (main first), as the Blocks page would. */
export function generateSaved(
  tabs: readonly ProgramTabState[],
  robot: RobotProfile | null,
  /** How the Python is made beside the robot: a robot in a team (ADR 0026) runs with run_task. */
  options: Omit<GenerateOptions, 'robot'> = {},
): GeneratedProgram {
  return withSaved(tabs, (program) =>
    generateTabs(program, robot ? { ...options, robot } : options),
  );
}

/** A program that ran, as saved, and the lines of its Python its error came through. */
export interface StoppedProgram {
  readonly tabs: readonly ProgramTabState[];
  readonly robot: RobotProfile | null;
  readonly options?: Omit<GenerateOptions, 'robot'>;
  readonly trace: readonly TraceLine[];
  /** The files that ran, when the saved program may have changed since: then no block is named. */
  readonly files?: readonly { readonly name: string; readonly code: string }[];
}

/** The block a run stopped at, in its own words. */
export interface StoppedBlock {
  readonly blockId: string;
  /** Its tab's name, when the program has several. */
  readonly tab: string | null;
  readonly words: string;
}

/** The block a saved program stopped at (./why-stopped.ts), or `null` when no block can be named. */
export function stoppedBlock(stopped: StoppedProgram): StoppedBlock | null {
  const { tabs, robot, options, trace, files } = stopped;
  return withSaved(tabs, (program) => {
    const made = generateTabs(program, {
      ...options,
      ...(robot ? { robot } : {}),
      steps: true,
    });
    const same =
      !files ||
      (files.length === made.files.length &&
        files.every(
          (file, i) => file.name === made.files[i]!.name && file.code === made.files[i]!.code,
        ));
    const found = same ? blockOfTrace(made, trace) : null;
    const tab = found && program.find((each) => each.id === found.tabId);
    const block = tab && tab.workspace.getBlockById(found.blockId);
    if (!block) return null;
    return {
      blockId: block.id,
      tab: program.length > 1 ? tab.name : null,
      words: blockWords(block),
    };
  });
}
