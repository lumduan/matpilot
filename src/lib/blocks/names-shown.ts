/**
 * The names a child gave, for the Python names a run reports.
 *
 * Python writes some names another way than the blocks do: a letter it cannot have becomes its
 * bytes (`ระยะ` is `_E0_B8_A3_E0_B8_B0_E0_B8_A2_E0_B8_B0`, ./python-names.ts), a space becomes `_`,
 * a word Python or the program uses itself gets a number (`robot2`), a block of your own that is
 * named in Thai is `block1` (./function-names.ts), and in a program of several files a shared
 * variable is `setup.score` (./shared.ts). Whoever reads a run's values reads the
 * blocks, not that. So the generator, which makes the names, gives each file's map beside its
 * Python (`GeneratedProgram.names`, and each step's block its file's: `StepBlock.names`), and every
 * page that shows a name looks it up here. The Python itself stays as it is, and the hub is sent
 * no more than before.
 *
 * It imports nothing, so a page that only shows a run needs no block editor for it.
 */

/**
 * By Python name, as one file writes it, the name the child gave: the variables, lists and shared
 * variables that file uses, the blocks of your own it has or calls, and in the file with the Setup
 * section the devices of “set up”. At a block inside a block of your own, that one's inputs too;
 * for the whole file an input that has another name is under `x in block1`, as two blocks of your
 * own may each have an `x`.
 * The program's own helpers (`robot`, `colour_sensor_c`, `drive_until_line`) are nobody's names and
 * are never in it.
 */
export type NamesShown = ReadonlyMap<string, string>;

/** The maps of a program's files, by file name. */
export type ProgramNamesShown = ReadonlyMap<string, NamesShown>;

/** What to call a Python name: the child's own name for it, or itself when it has no other. */
export const shownName = (python: string, names: NamesShown | undefined): string =>
  names?.get(python) ?? python;

/** The names of a file that read differently in the blocks: what an explanation has to give. */
export const differentNames = (names: NamesShown): readonly (readonly [string, string])[] =>
  [...names].filter(([python, own]) => python.replace(/^\w+\./, '') !== own);

/** A Python name that does not tell which of the child's names it is. */
export interface HiddenName {
  readonly python: string;
  /** For an input: the block of your own it belongs to, as Python calls that. */
  readonly block: string | null;
  readonly own: string;
}

/**
 * The names a reader of the Python cannot recognise, for the line above it ("block1 = ยกแขน"): not
 * `my_speed`, which reads as "my speed", nor `Dance` for "Dance!", nor a shared variable's
 * `setup.score`.
 */
export function hiddenNames(names: NamesShown | undefined): readonly HiddenName[] {
  if (!names) return [];
  return differentNames(names).flatMap(([key, own]) => {
    const [, python = key, block = null] = /^(\S+) in (\S+)$/.exec(key) ?? [];
    const bare = python.replace(/^\w+\./, '');
    // The name with its spaces and signs as Python writes them.
    const plain = own.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
    return bare === own || bare === plain ? [] : [{ python: bare, block, own }];
  });
}
