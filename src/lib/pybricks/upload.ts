/**
 * A program's files made into what the hub is sent (../ble/hub-connection.ts `run`): each file
 * compiled (./compiler.ts), then packed into one upload (./mpy.ts, `packMultiMpy`).
 *
 * It refuses any file that contains `_mp_step(`: the marker of the copy that only the simulation
 * runs, Step by step (ADR 0028; ../blocks/steps.ts). The hub runs the Python the page shows, just
 * as it is, so a marked copy must never reach it. Nothing is sent before every file is checked
 * and compiled, so the rules of ADR 0007 for what is sent are as before.
 */
import { firstStepMarkerLine } from '../blocks/steps';
import { compilePython, type CompileError, type CompileOptions } from './compiler';
import { packMultiMpy, type ProgramModule } from './mpy';

/** A Python file of a program; `module` is how the hub imports it (`__main__` first). */
export interface UploadFile {
  readonly name: string;
  readonly module: string;
  readonly code: string;
}

export type UploadOutcome =
  | { readonly ok: true; readonly program: Uint8Array }
  | { readonly ok: false; readonly file: string; readonly error: CompileError };

/** Says why a file is refused before it is compiled, or `null`. */
export function refusedForHub(file: UploadFile): CompileError | null {
  const line = firstStepMarkerLine(file.code);
  if (line === null) return null;
  const message =
    'This Python has the step marks only the simulation uses (_mp_step), so it is not sent to the hub. Run the program from its blocks.';
  return { message, line, detail: message };
}

/** Checks and compiles every file, then packs them; never rejects. */
export async function compileUpload(
  files: readonly UploadFile[],
  options: Omit<CompileOptions, 'sourceName'> = {},
): Promise<UploadOutcome> {
  for (const file of files) {
    const refused = refusedForHub(file);
    if (refused) return { ok: false, file: file.name, error: refused };
  }
  const modules: ProgramModule[] = [];
  for (const file of files) {
    const outcome = await compilePython(file.code, { ...options, sourceName: file.name });
    if (!outcome.ok) return { ok: false, file: file.name, error: outcome.error };
    modules.push({ name: file.module, mpy: outcome.mpy });
  }
  try {
    return { ok: true, program: packMultiMpy(modules) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      file: files[0]?.name ?? '',
      error: { message, line: null, detail: message },
    };
  }
}
