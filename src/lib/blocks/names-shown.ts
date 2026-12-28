/**
 * The names a child gave, for the Python names a run reports.
 *
 * Python writes some names another way than the blocks do: a letter it cannot have becomes its
 * bytes (`ระยะ` is `_E0_B8_A3_E0_B8_B0_E0_B8_A2_E0_B8_B0`, ./python-names.ts), a space becomes `_`,
 * a word Python or the program uses itself gets a number (`robot2`), and in a program of several
 * files a shared variable is `setup.score` (./shared.ts). Whoever reads a run's values reads the
 * blocks, not that. So the generator, which makes the names, gives each file's map beside its
 * Python (`GeneratedProgram.names`, and each step's block its file's: `StepBlock.names`), and every
 * page that shows a name looks it up here. The Python itself stays as it is, and the hub is sent
 * no more than before.
 *
 * It imports nothing, so a page that only shows a run needs no block editor for it.
 */

/**
 * By Python name, as one file writes it, the name the child gave: the variables, lists and shared
 * variables that file uses, and in the file with the Setup section the devices of “set up”. The
 * program's own helpers (`robot`, `colour_sensor_c`, `drive_until_line`) are nobody's names and
 * are never in it; nor are the inputs of a block of your own, which Python calls as the child does.
 */
export type NamesShown = ReadonlyMap<string, string>;

/** The maps of a program's files, by file name. */
export type ProgramNamesShown = ReadonlyMap<string, NamesShown>;

/** What to call a Python name: the child's own name for it, or itself when it has no other. */
export const shownName = (python: string, names: NamesShown | undefined): string =>
  names?.get(python) ?? python;

/** The names of a file that read differently in the blocks: what an explanation has to give. */
export const differentNames = (names: NamesShown): readonly (readonly [string, string])[] =>
  [...names].filter(([python, own]) => python.replace(/^setup\./, '') !== own);
