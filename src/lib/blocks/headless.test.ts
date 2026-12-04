import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateSaved } from './headless';
import { parseProgramFile, serializeProgramFile } from './program-file';

const workspace = (blocks: object[]) => ({ blocks: { languageVersion: 0, blocks } });
const printing = (text: string) => ({
  type: 'mp_print',
  inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: text } } } },
});

/** A program file whose Python says one thing and whose blocks another, as a crafted file can. */
function craftedFile(tabs: { name: string; workspace: object }[]) {
  const text = serializeProgramFile({
    name: 'crafted',
    tabs,
    savedBy: '',
    savedAt: '',
    robot: null,
    python: [{ name: 'main.py', code: "print('not what the blocks say')\n" }],
  });
  const parsed = parseProgramFile(text, 'crafted');
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed;
}

beforeEach(() => vi.stubGlobal('fetch', undefined));
afterEach(() => vi.unstubAllGlobals());

describe("a saved program's Python, made again from its blocks", () => {
  it('is what the blocks say, never the Python the file carries', () => {
    const file = craftedFile([
      {
        name: 'main',
        workspace: workspace([{ type: 'mp_program', x: 0, y: 0, next: { block: printing('hi') } }]),
      },
    ]);
    const made = generateSaved(file.tabs, file.robot);
    expect(made.problems).toEqual([]);
    expect(made.code).toContain("print('hi')");
    expect(made.code).not.toContain('not what the blocks say');
  });

  it('has a file for each tab with functions, as the Blocks page makes it', () => {
    const file = craftedFile([
      { name: 'main', workspace: workspace([{ type: 'mp_program', x: 0, y: 0 }]) },
      {
        name: 'moves',
        workspace: workspace([
          {
            type: 'mp_func_define',
            x: 0,
            y: 0,
            fields: { NAME: 'wave' },
            extraState: { inputs: [] },
            inputs: { DO: { block: printing('wave') } },
          },
        ]),
      },
    ]);
    const made = generateSaved(file.tabs, file.robot);
    expect(made.files.map((each) => each.name)).toEqual(['main.py', 'moves.py']);
  });

  it('reports what is wrong with the blocks', () => {
    const file = craftedFile([
      {
        name: 'main',
        workspace: workspace([
          { type: 'mp_program', x: 0, y: 0 },
          { type: 'mp_program', x: 0, y: 300 },
        ]),
      },
    ]);
    expect(generateSaved(file.tabs, file.robot).problems.length).toBeGreaterThan(0);
  });
});
