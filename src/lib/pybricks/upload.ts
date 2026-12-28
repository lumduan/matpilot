/**
 * A program's files made into what the hub is sent (../ble/hub-connection.ts `run`): each file
 * compiled (./compiler.ts), then packed into one upload (./mpy.ts, `packMultiMpy`).
 *
 * It refuses any file that contains `_mp_step(`: the marker of the copy that only the simulation
 * runs, Step by step (ADR 0028; ../blocks/steps.ts). The hub runs the Python the page shows, just
 * as it is, so a marked copy must never reach it. Nothing is sent before every file is checked
 * and compiled, so the rules of ADR 0007 for what is sent are as before.
 *
 * The hub's own debug copy (ADR 0036; ../debug/copy.ts), with its `_mp_dbg` lines and module, is
 * sent only when the page asks for it on purpose (`hubDebug`, the Debug button); Run refuses it,
 * so the Python Run sends is always the Python shown. `_mp_step(` stays refused either way.
 */
import { firstStepMarkerLine } from '../blocks/steps';
import { DEBUG_MODULE } from '../debug/hub-module';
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

export interface UploadOptions extends Omit<CompileOptions, 'sourceName'> {
  /** The files are the debug copy that Debug sends (ADR 0036): `_mp_dbg` is allowed. */
  readonly hubDebug?: boolean;
}

/** The 1-based line of the debug copy's first `_mp_dbg`, or `null` when there is none. */
function firstDebugLine(code: string): number | null {
  const match = /(?:^|[^\w.])_mp_dbg\b/.exec(code);
  // Counted to the name's end: the match may begin with the line break before it.
  return match ? code.slice(0, match.index + match[0].length).split('\n').length : null;
}

/** Says why a file is refused before it is compiled, or `null`. */
export function refusedForHub(file: UploadFile, hubDebug = false): CompileError | null {
  const line = firstStepMarkerLine(file.code);
  if (line !== null) {
    const message =
      'This Python has the step marks only the simulation uses (_mp_step), so it is not sent to the hub. Run the program from its blocks.';
    return { message, line, detail: message };
  }
  if (hubDebug) return null;
  const debugLine = file.module === DEBUG_MODULE ? 1 : firstDebugLine(file.code);
  if (debugLine === null) return null;
  const message =
    'This Python is the debug copy that Debug sends (_mp_dbg), so Run does not send it. Press Run to send the program as it is shown.';
  return { message, line: debugLine, detail: message };
}

/** Checks and compiles every file, then packs them; never rejects. */
export async function compileUpload(
  files: readonly UploadFile[],
  options: UploadOptions = {},
): Promise<UploadOutcome> {
  const { hubDebug = false, ...compile } = options;
  for (const file of files) {
    const refused = refusedForHub(file, hubDebug);
    if (refused) return { ok: false, file: file.name, error: refused };
  }
  const modules: ProgramModule[] = [];
  for (const file of files) {
    const outcome = await compilePython(file.code, { ...compile, sourceName: file.name });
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
