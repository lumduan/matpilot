/**
 * The lines the hub's debug copy prints (ADR 0036; ./hub-module.ts), one per line on the program's
 * stdout, read like the controller's `@xbx` lines (../controller/xbox.ts): they go to the debug
 * session, never to the Monitor's text or the Plotter (../monitor/store.ts).
 *
 * - `@stp hi <steps>`: the copy started; `<steps>` is how many steps it has, so the page knows it
 *   is the copy it sent. The page answers with its first command.
 * - `@stp <n> <r|p|m>[ <values>]`: the program reached step n (the block `blocks[n]` of the copy,
 *   before it runs). `r`: it runs on; `p`: it is paused there; `m`: it is paused there, and the
 *   robot was moving, so the pause stopped its motors. `<values>` is a JSON array of names and
 *   values, one after the other, of what changed since the last line: the program's variables (a
 *   shared one as `setup.score`), the inputs of a block of your own, and sensor readings as `#`, the
 *   port and the reading (`#Cr` reflection, `#Cc` colour, `#Dd` distance, `#Ef` force).
 */

export const DEBUG_LINE_PREFIX = '@stp';

export type DebugValue = number | string | boolean | null;

export type DebugLine =
  | { readonly kind: 'hello'; readonly steps: number }
  | {
      readonly kind: 'step';
      readonly n: number;
      /** `running`: no pause here; `paused`; `paused-moving`: the pause stopped a moving robot. */
      readonly state: 'running' | 'paused' | 'paused-moving';
      readonly values: readonly (readonly [string, DebugValue])[];
    };

const LINE = /^@stp (?:hi (\d+)|(\d+) ([rpm])(?: (.*))?)$/;
const STATES = { r: 'running', p: 'paused', m: 'paused-moving' } as const;

/** Whether a stdout line is a debug line (malformed ones too: they are the session's, not text). */
export const isDebugReport = (line: string): boolean =>
  line.trim().split(/\s+/)[0] === DEBUG_LINE_PREFIX;

const isValue = (value: unknown): value is DebugValue =>
  value === null || ['number', 'string', 'boolean'].includes(typeof value);

/** The names and values of a line's JSON array; nothing when it is not one. */
function readValues(text: string | undefined): (readonly [string, DebugValue])[] {
  if (!text) return [];
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(data) || data.length % 2 !== 0) return [];
  const out: (readonly [string, DebugValue])[] = [];
  for (let i = 0; i < data.length; i += 2) {
    const name: unknown = data[i];
    const value: unknown = data[i + 1];
    if (typeof name !== 'string' || !isValue(value)) return [];
    out.push([name, value]);
  }
  return out;
}

/** Reads one stdout line; `null` when it is not a well-formed debug line. */
export function parseDebugLine(line: string): DebugLine | null {
  const match = LINE.exec(line.trim());
  if (!match) return null;
  if (match[1] !== undefined) return { kind: 'hello', steps: Number(match[1]) };
  return {
    kind: 'step',
    n: Number(match[2]),
    state: STATES[match[3] as keyof typeof STATES],
    values: readValues(match[4]),
  };
}
