import * as Blockly from 'blockly/core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseProgramFile, serializeProgramFile } from '../blocks/program-file';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { blocksMark, fromVideoData, readFromVideo, videoProgramUrl } from './hand-over';
import { EPISODES, programId } from './list';

const textOf = (id: string) =>
  readFileSync(join(process.cwd(), 'public', videoProgramUrl(id)), 'utf8');
const IDS = EPISODES.flatMap((episode) => episode.programs.map((_, at) => programId(episode, at)));

/** The program as the Blocks page holds it once opened, changed by `change`, and saved again. */
function savedAgain(text: string, change: (workspace: Blockly.Workspace) => void = () => {}) {
  const file = parseProgramFile(text, 'x');
  if (!file.ok) throw new Error(file.message);
  const tabs = file.tabs.map((tab) => {
    const workspace = new Blockly.Workspace();
    try {
      loadWorkspace(workspace, tab.workspace);
      change(workspace);
      return { name: tab.name, workspace: Blockly.serialization.workspaces.save(workspace) };
    } finally {
      workspace.dispose();
    }
  });
  return serializeProgramFile({ ...file, name: 'Other', tabs, python: [] });
}

beforeAll(() => registerBlocks());

describe('a video’s program on its way to the Blocks page (ADR 0044 D4)', () => {
  it('is read back whole, with its name', () => {
    const text = textOf('s4-e1-2');
    const handed = { from: 'video', id: 's4-e1-2', name: 'At the same time', text };
    expect(readFromVideo(fromVideoData('s4-e1-2', text, true))).toEqual({ ...handed, bench: true });
    expect(readFromVideo(fromVideoData('s4-e1-2', text, false))?.bench).toBe(false);
    // A program with a robot of its own is for that robot.
    expect(readFromVideo(fromVideoData('s3-e3-1', textOf('s3-e3-1'), true))?.bench).toBe(false);
  });

  it('is refused when it is anything else', () => {
    for (const raw of [
      null,
      '',
      'not json',
      '[]',
      JSON.stringify({ from: 'learn', id: 'x', text: textOf('s4-e1-2') }),
      JSON.stringify({ from: 'video', id: 's4-e1-2' }),
      fromVideoData('s4-e1-2', '<!DOCTYPE html><title>Not found</title>', true),
      fromVideoData('s4-e1-2', JSON.stringify({ format: 'matpilot-robot', version: 1 }), true),
      fromVideoData('s4-e1-2', `${textOf('s4-e1-2')}${' '.repeat(500_001)}`, true),
    ]) {
      expect(readFromVideo(raw)).toBeNull();
    }
  });
});

describe('whether a video’s program is still as it was opened', () => {
  it.each(IDS)('%s keeps its mark when the page is opened again', (id) => {
    const opened = savedAgain(textOf(id));
    expect(blocksMark(opened)).not.toBeNull();
    expect(blocksMark(savedAgain(opened))).toBe(blocksMark(opened));
  });

  it('knows a moved block from a changed one', () => {
    const text = savedAgain(textOf('s4-e1-2'));
    const mark = blocksMark(text);
    const moved = savedAgain(text, (workspace) => workspace.getTopBlocks(false)[0]!.moveBy(90, 40));
    expect(blocksMark(moved)).toBe(mark);
    const changed = savedAgain(text, (workspace) => {
      workspace
        .getAllBlocks(false)
        .find((block) => block.getField('NUM'))!
        .setFieldValue(7, 'NUM');
    });
    expect(blocksMark(changed)).not.toBe(mark);
    // Another variable chosen changes only its id.
    const bridge = savedAgain(textOf('s4-e4-3'));
    const other = savedAgain(bridge, (workspace) => {
      const ids = workspace
        .getVariableMap()
        .getAllVariables()
        .map((variable) => variable.getId());
      const block = workspace.getAllBlocks(false).find((each) => each.getField('VAR'))!;
      const now = block.getFieldValue('VAR') as string;
      block.setFieldValue(
        ids.find((id) => id !== now)!,
        'VAR',
      );
    });
    expect(blocksMark(other)).not.toBe(blocksMark(bridge));
    expect(blocksMark('not json')).toBeNull();
    expect(blocksMark('{}')).toBeNull();
  });
});
