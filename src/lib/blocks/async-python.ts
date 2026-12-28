/**
 * A block program's Python made to run with `run_task` (ADR 0025, D2), for a program that does
 * things at the same time ("at the same time", ./tasks.ts) or a robot in a team (ADR 0026, D4).
 * ./generator.ts makes the Python as for any program, then this module:
 * - puts `await` before every call that gives something to await inside `run_task`;
 * - makes `async def` of every function that awaits something, calls one that does, or has a
 *   `while` loop, and awaits the calls to it;
 * - gives the other parts a turn in a `while` loop that might not give one (`await wait(0)` as its
 *   first line), so a loop such as "repeat until ready" cannot keep them from running.
 * The Main section's own shape (`async def main()`, `run_task(main())`) is ./generator.ts's.
 *
 * Pybricks facts, cited at v4.1.3, FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/
 * (see also docs/adr/0025-tasks.md and ./pybricks.ts):
 * - Inside `run_task` one switch makes a call give an awaitable instead of waiting itself:
 *   FW pybricks/tools/pb_type_async.c#L104-L151; outside it, the same call waits, so a program
 *   that does not use `run_task` keeps the Python it always had.
 * - Calls that give an awaitable: Motor.run_time(), run_until_stalled(), run_angle() and
 *   run_target(): FW pybricks/common/pb_type_motor.c#L307-L317 #L340-L341 #L368-L369 #L393-L394
 *   #L418-L419; DriveBase.straight() and turn(): FW pybricks/robotics/pb_type_drivebase.c#L119-L175;
 *   every colour and distance sensor read: FW pybricks/common/pb_type_device.c#L76-L102, the
 *   methods at FW pybricks/pupdevices/pb_type_pupdevices_colorsensor.c#L51-L124 and
 *   pb_type_pupdevices_ultrasonicsensor.c#L40-L47; the force sensor's reads:
 *   FW pybricks/pupdevices/pb_type_pupdevices_forcesensor.c#L25-L85; hub.speaker.beep():
 *   FW pybricks/common/pb_type_speaker.c#L93-L119; hub.display.text():
 *   FW pybricks/common/pb_type_lightmatrix.c#L321-L342; XboxController.rumble():
 *   FW pybricks/iodevices/pb_type_iodevices_xbox_controller.c#L568-L633; wait():
 *   FW pybricks/tools/pb_module_tools.c#L69-L105; multitask(): #L433, FW
 *   pybricks/tools/pb_type_task.c#L68-L130; BLERadio.broadcast() (the Messages blocks, ADR 0026):
 *   FW pybricks/messaging/pb_type_ble_radio.c#L274-L321, which waits through #L252-L259.
 * - BLERadio.observe() returns the last data heard at once, with nothing to await:
 *   FW pybricks/messaging/pb_type_ble_radio.c#L413-L481.
 * - With `wait=False` a move only starts and gives back None, which cannot be awaited:
 *   FW pybricks/common/pb_type_motor.c#L335-L338, FW pybricks/robotics/pb_type_drivebase.c#L143-L146.
 * - Values that are read at once and give nothing to await: Motor.angle(), speed(), done(),
 *   stalled() (FW pybricks/common/pb_type_motor.c#L491-L492 #L446-L451), DriveBase.distance()
 *   (FW pybricks/robotics/pb_type_drivebase.c#L343-L351), hub.buttons.pressed() and the
 *   controller's buttons (FW pybricks/common/pb_type_keypad.c#L25-L34), the controller's sticks
 *   and triggers, hub.imu.tilt() (FW pybricks/common/pb_type_imu.c#L60-L85).
 * - A sensor read that already has fresh data does not give the other tasks a turn, so a waiting
 *   loop needs `await wait(0)`: FW pybricks/tools/pb_type_async.c#L72-L90; `wait(0)` gives them
 *   one turn: FW pybricks/tools/pb_module_tools.c#L98-L104.
 */

/** Names the program gives its drive base: `distance()` on one is read at once. */
const DRIVE_BASES: ReadonlySet<string> = new Set(['robot']);

/** Calls that always give the other parts a turn: waits, moves and sounds (not sensor reads). */
const YIELDING: ReadonlySet<string> = new Set([
  'wait',
  'multitask',
  'run_time',
  'run_angle',
  'run_target',
  'run_until_stalled',
  'straight',
  'turn',
  'curve',
  'arc',
  'beep',
  'play_notes',
  'text',
  'rumble',
]);

/** What the program's functions are, once it is known which of them become `async def`. */
export interface AsyncPlan {
  /** Functions (helpers, blocks of your own) that become `async def`; calls to them are awaited. */
  readonly asyncFunctions: ReadonlySet<string>;
  /** The program's other files, so `tab.name()` calls a function of a tab. */
  readonly modules: ReadonlySet<string>;
}

/** A call whose callee is a plain dotted name: `robot.straight(…)`, `wait(…)`, `tab.name(…)`. */
interface Call {
  readonly path: readonly string[];
  /** Where the callee starts. */
  readonly start: number;
  /** Just after the closing bracket. */
  readonly end: number;
  /** `wait=False` among its arguments. */
  readonly noWait: boolean;
  /** Already awaited in the text. */
  readonly awaited: boolean;
  /** The name of a `def` (`def name(`), not a call. */
  readonly definition: boolean;
}

/** `code` with the insides of strings and comments turned into spaces, the same length. */
function blank(code: string): string {
  let out = '';
  let quote: string | null = null;
  for (let i = 0; i < code.length; i += 1) {
    const char = code[i]!;
    if (quote) {
      if (char === '\\' && i + 1 < code.length) {
        out += '  ';
        i += 1;
      } else if (char === quote || char === '\n') {
        quote = null;
        out += char;
      } else {
        out += ' ';
      }
      continue;
    }
    if (char === '#') {
      while (i < code.length && code[i] !== '\n') {
        out += ' ';
        i += 1;
      }
      if (i < code.length) out += '\n';
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    out += char;
  }
  return out;
}

/** Every call of a dotted name in `code`, outside strings and comments, in order. */
function calls(code: string): Call[] {
  const text = blank(code);
  const out: Call[] = [];
  // The character before the name is part of the match: Safari before 16.4 cannot read a lookbehind.
  const pattern = /(^|[^\w.)\]])([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\(/g;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const start = match.index + match[1]!.length;
    const open = start + match[2]!.length;
    let depth = 0;
    let close = text.length;
    for (let i = open; i < text.length; i += 1) {
      const char = text[i]!;
      if (char === '(' || char === '[' || char === '{') depth += 1;
      else if (char === ')' || char === ']' || char === '}') {
        depth -= 1;
        if (depth === 0) {
          close = i;
          break;
        }
      }
    }
    const before = text.slice(Math.max(0, start - 10), start);
    out.push({
      path: match[2]!.split('.'),
      start,
      end: Math.min(text.length, close + 1),
      noWait: /\bwait\s*=\s*False\b/.test(text.slice(open, close)),
      awaited: /\bawait\s+\(?$/.test(before),
      definition: /\bdef\s+$/.test(before),
    });
    // Go on inside the arguments: they may hold calls too, the first right after the bracket.
    pattern.lastIndex = open;
  }
  return out;
}

/** Whether the call gives something to await inside `run_task` (the facts in the header). */
export function isAwaitable(path: readonly string[], noWait: boolean, plan: AsyncPlan): boolean {
  if (noWait) return false;
  const name = path[path.length - 1]!;
  const owner = path[path.length - 2];
  if (path.length === 1) {
    return name === 'wait' || name === 'multitask' || plan.asyncFunctions.has(name);
  }
  if (path.length === 2 && plan.modules.has(path[0]!)) return plan.asyncFunctions.has(name);
  switch (name) {
    case 'run_time':
    case 'run_angle':
    case 'run_target':
    case 'run_until_stalled':
    case 'straight':
    case 'turn':
    case 'curve':
    case 'arc':
    case 'reflection':
    case 'ambient':
    case 'hsv':
    case 'color':
    case 'presence':
    case 'force':
    case 'touched':
    case 'rumble':
    case 'broadcast':
      return true;
    case 'distance':
      return !(path.length === 2 && DRIVE_BASES.has(path[0]!));
    case 'pressed':
      return owner !== 'buttons';
    case 'beep':
    case 'play_notes':
      return owner === 'speaker';
    case 'text':
      return owner === 'display';
    default:
      return false;
  }
}

/** A function at the start of a line, with its body's text. */
interface Definition {
  readonly name: string;
  readonly body: string;
}

/** The functions `code` defines at its outermost level, each with its body. */
function definitions(code: string): Definition[] {
  const lines = code.split('\n');
  const out: Definition[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const match = /^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/.exec(lines[i]!);
    if (!match) continue;
    let end = i + 1;
    while (end < lines.length && (lines[end]!.trim() === '' || /^\s/.test(lines[end]!))) end += 1;
    out.push({ name: match[1]!, body: lines.slice(i + 1, end).join('\n') });
    i = end - 1;
  }
  return out;
}

/**
 * Which functions become `async def`: those that await something, have a `while` loop (which
 * may get `await wait(0)`), or call one that does, across all of the program's `pieces`.
 */
export function planAsync(pieces: readonly string[], modules: readonly string[]): AsyncPlan {
  const defs = pieces.flatMap(definitions);
  const names = new Set(defs.map((def) => def.name));
  const moduleSet = new Set(modules);
  const none: AsyncPlan = { asyncFunctions: new Set(), modules: moduleSet };
  const asyncFunctions = new Set<string>();
  const callees = new Map<string, Set<string>>();
  for (const def of defs) {
    const found = calls(def.body);
    const own = found.some((call) => call.awaited || isAwaitable(call.path, call.noWait, none));
    if (own || /^\s*while\b/m.test(blank(def.body))) asyncFunctions.add(def.name);
    const called = new Set<string>();
    for (const call of found) {
      const name = call.path[call.path.length - 1]!;
      const local = call.path.length === 1 || moduleSet.has(call.path[0]!);
      if (local && call.path.length <= 2 && names.has(name)) called.add(name);
    }
    callees.set(def.name, called);
  }
  for (let changed = true; changed;) {
    changed = false;
    for (const [name, called] of callees) {
      if (asyncFunctions.has(name)) continue;
      if ([...called].some((callee) => asyncFunctions.has(callee))) {
        asyncFunctions.add(name);
        changed = true;
      }
    }
  }
  return { asyncFunctions, modules: moduleSet };
}

/** `code` with `async def` and `await` where the plan says. */
export function awaitCalls(code: string, plan: AsyncPlan): string {
  const edits: { at: number; text: string }[] = [];
  for (const call of calls(code)) {
    if (call.definition) {
      const name = call.path[0]!;
      const header = code.lastIndexOf('def', call.start);
      if (call.path.length === 1 && plan.asyncFunctions.has(name) && header >= 0) {
        const before = code.slice(Math.max(0, header - 6), header);
        if (!/async\s+$/.test(before)) edits.push({ at: header, text: 'async ' });
      }
      continue;
    }
    if (call.awaited || !isAwaitable(call.path, call.noWait, plan)) continue;
    // `await` binds less tightly than a call's `.x`, `[i]` or `(…)` after it.
    const trailer = /^[.[(]/.test(code.slice(call.end, call.end + 1));
    edits.push({ at: call.start, text: trailer ? '(await ' : 'await ' });
    if (trailer) edits.push({ at: call.end, text: ')' });
  }
  let out = code;
  for (const edit of edits.sort((a, b) => b.at - a.at)) {
    out = out.slice(0, edit.at) + edit.text + out.slice(edit.at);
  }
  return out;
}

/** The leading spaces of a line. */
const indentOf = (line: string) => line.length - line.trimStart().length;

/** Whether a statement's line, already awaited, always gives the other parts a turn. */
function yieldingLine(line: string, yielding: ReadonlySet<string>, plan: AsyncPlan): boolean {
  const match = /^\s*(?:[A-Za-z_]\w*\s*=\s*)?await\s+\(?([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\(/.exec(
    line,
  );
  if (!match) return false;
  const path = match[1]!.split('.');
  const name = path[path.length - 1]!;
  if (path.length === 1) return name === 'wait' || name === 'multitask' || yielding.has(name);
  if (path.length === 2 && plan.modules.has(path[0]!)) return yielding.has(name);
  return YIELDING.has(name);
}

/** The lines of a block at `indent`: the statements that always run, each time round. */
function topStatements(lines: readonly string[], from: number, indent: number): string[] {
  const out: string[] = [];
  for (let i = from; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (line.trim() === '') continue;
    const at = indentOf(line);
    if (at < indent) break;
    if (at === indent && !/^\s*[)\]}]/.test(line)) out.push(line);
  }
  return out;
}

/**
 * The functions that always give the other parts a turn: their body has a wait, a move or a
 * sound (or a call of such a function) among the statements that always run.
 */
export function yieldingFunctions(pieces: readonly string[], plan: AsyncPlan): Set<string> {
  const defs = pieces.flatMap(definitions).filter((def) => plan.asyncFunctions.has(def.name));
  const yielding = new Set<string>();
  for (let changed = true; changed;) {
    changed = false;
    for (const def of defs) {
      if (yielding.has(def.name)) continue;
      const lines = def.body.split('\n');
      const first = lines.find((line) => line.trim() !== '');
      if (!first) continue;
      const top = topStatements(lines, 0, indentOf(first));
      if (top.some((line) => yieldingLine(line, yielding, plan))) {
        yielding.add(def.name);
        changed = true;
      }
    }
  }
  return yielding;
}

/**
 * Gives the other parts a turn in every `while` loop that might not give one: `await wait(0)`
 * as its first line. Returns the code and whether any loop got one (so `wait` is imported).
 */
export function loopTurns(
  code: string,
  yielding: ReadonlySet<string>,
  plan: AsyncPlan,
): { code: string; added: boolean } {
  const lines = code.split('\n');
  const masked = blank(code).split('\n');
  const out: string[] = [];
  let added = false;
  for (let i = 0; i < lines.length; i += 1) {
    out.push(lines[i]!);
    const header = masked[i]!;
    if (!/^\s*while\b.*:\s*$/.test(header)) continue;
    const next = lines.slice(i + 1).find((line) => line.trim() !== '');
    if (!next || indentOf(next) <= indentOf(header)) continue;
    const indent = indentOf(next);
    const top = topStatements(lines, i + 1, indent);
    if (top.some((line) => yieldingLine(line, yielding, plan))) continue;
    out.push(`${' '.repeat(indent)}await wait(0)`);
    added = true;
  }
  return { code: out.join('\n'), added };
}
