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
import { generateTabs, type GenerateOptions, type GeneratedProgram } from './generator';
import type { ProgramTabState } from './program-file';
import { loadWorkspace, registerBlocks } from './register';
import { MAIN_TAB_ID, cleanTabNames, linkTab, type ProgramTab } from './tabs';

/** Makes the Python of a saved program's tabs (main first), as the Blocks page would. */
export function generateSaved(
  tabs: readonly ProgramTabState[],
  robot: RobotProfile | null,
  /** How the Python is made beside the robot: a robot in a team (ADR 0026) runs with run_task. */
  options: Omit<GenerateOptions, 'robot'> = {},
): GeneratedProgram {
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
    return generateTabs(program, robot ? { ...options, robot } : options);
  } finally {
    if (wasEnabled) Blockly.Events.enable();
    for (const tab of program) tab.workspace.dispose();
  }
}
