/**
 * The names of a made level's blocks of your own (ADR 0023 D15) and of its variables: any text, in
 * any language, as on the Blocks page (docs/adr/0046-names-in-any-language.md). What Python calls
 * them is worked out when the Python is made, so a name here is never code, and Python's own words
 * are names like any other.
 */
import { isOwnName } from '../blocks/own-name';
import { say, type Said } from './said';

export const LEVEL_NAME_MAX = { function: 20, variable: 16 } as const;

/** The names a page from before 2026-12-29 knows: a small letter, then small letters, digits or _. */
export const EARLIER_NAME = /^[a-z][a-z0-9_]*$/;

/** A name for a block of your own. */
export const isFunctionName = (name: string): boolean => isOwnName(name, LEVEL_NAME_MAX.function);

/** A variable's name. */
export const isVariableName = (name: string): boolean => isOwnName(name, LEVEL_NAME_MAX.variable);

/** Whether two names are the same to a child, and to Blockly's variables: “Go” is “go”. */
export const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

const isAmong = (name: string, taken: readonly string[]) =>
  taken.some((each) => sameName(each, name));

/**
 * Why a name cannot be a block of your own, or `null` when it can: `taken` are the level's
 * other names (its variables and its other blocks of your own).
 */
export function functionNameProblem(name: string, taken: readonly string[]): string | null {
  const problem = functionNameProblemSaid(name, taken);
  return problem && say(problem);
}

/** `functionNameProblem`, to say in the language shown (ADR 0029 step 2d). */
export const functionNameProblemSaid = (name: string, taken: readonly string[]): Said | null =>
  problemSaid(name, taken, isFunctionName(name), LEVEL_NAME_MAX.function);

/** The same of a variable's name. */
export const variableNameProblemSaid = (name: string, taken: readonly string[]): Said | null =>
  problemSaid(name, taken, isVariableName(name), LEVEL_NAME_MAX.variable);

function problemSaid(
  name: string,
  taken: readonly string[],
  fine: boolean,
  max: number,
): Said | null {
  if (!fine) return { key: 'own.name.form', values: { name, n: max } };
  return isAmong(name, taken) ? { key: 'own.name.taken', values: { name } } : null;
}
