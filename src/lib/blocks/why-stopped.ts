/**
 * Why a program stopped, shown at the block: the block a Python error came from, and the error in
 * words a child can act on, each with one thing to try. The pages keep the technical line small
 * below, for a grown-up or a screenshot (src/components/WhyStopped.tsx).
 *
 * **The block.** The marked copy of the program (ADR 0028, ./steps.ts) has a marker before every
 * block's code, and less its markers it is the plain Python: so a line of the plain file belongs to
 * the marker it stands under (`blockAtLine`), with nothing changed in the Python the hub or the
 * simulation runs. A line no block made (Config, Setup, a helper such as `drive_with_steering`, the
 * motors' stops in `finally`) belongs to none: then the line that called it is asked, further out
 * in the traceback (`blockOfTrace`), and when no line has a block, nothing is said about one.
 *
 * **The words.** Only errors the blocks' Python can really raise are named; any other keeps the
 * words it had. From trying the toolbox's blocks in the simulation with a text, a colour, nothing,
 * 0 and very large numbers in their inputs (./why-stopped.test.ts keeps those programs), and, for
 * what only the hub raises, from the firmware at v4.1.3
 * (FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/;
 * MP = its MicroPython, https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/).
 * The hub prints an error's full text: FW bricks/_common/mpconfigport.h#L67.
 * - `ZeroDivisionError: divide by zero`: MP py/runtime.c#L689, for `/`, `%` and 0 to a power below 0.
 * - `TypeError: unsupported types for …: 'str', 'int'`: MP py/runtime.c#L681-L684 (one value:
 *   #L374-L377); `can't convert … to int`: MP py/runtime.c#L1767; `… to float`: MP py/obj.c#L414;
 *   `format string didn't convert all arguments` (a word `%` a number): MP py/objstr.c#L1831;
 *   `ValueError: invalid syntax for integer …` ("repeat" given a word, `int(x)`): MP
 *   py/parsenum.c#L183-L193.
 * - `ValueError:` with no words, from `random.randint(10, 1)`: MP extmod/modrandom.c#L166-L174.
 * - `ValueError: Invalid argument`: FW pybricks/util_pb/pb_error.c#L101-L103, for a letter the
 *   lights cannot show (FW pybricks/common/pb_type_lightmatrix.c#L75-L76) and for a move that is too
 *   long or would take too long (FW lib/pbio/src/trajectory.c#L412-L413 #L430-L431).
 * - `ValueError: payload limited to 26 bytes`, `TypeError: must be True, False, int, float, str or
 *   bytes`, `OverflowError: integers are limited to 32 bits` (messages): FW
 *   pybricks/common/pb_type_ble_radio.c#L169 #L247 #L222.
 * - `OverflowError: small int overflow`: MP py/objint.c#L341-L365; the hub's whole numbers have no
 *   more room than 31 bits (FW bricks/_common/mpconfigport.h#L105).
 * - `MemoryError: memory allocation failed, …`: MP py/runtime.c#L1692-L1696.
 * - `RuntimeError: maximum recursion depth exceeded`: MP py/runtime.c#L1785-L1786.
 * - `OSError: [Errno 19] ENODEV: …`, several lines long: FW pybricks/util_pb/pb_error.c#L73-L79
 *   #L115-L117. Raised where Setup makes a device on an empty port (./hardware.ts), and by a motor
 *   whose cable came out while the program ran: FW lib/pbio/src/servo.c#L472 #L545; stopping it
 *   raises it too, so the traceback may end at `motor_c.stop()` in `finally`, which is no block's.
 * - A list block that cannot do what it is told (ADR 0041, D4) stops the program with a sentence of
 *   its own (./list-mistakes.ts), not with an error of Python's: `list` below. In the simulation its
 *   block is found as any other's; the hub prints the sentence and no line, so no block is named.
 * - The hub's Stop button and MatPilot's Stop print "The program was stopped (SystemExit)." and no
 *   traceback (FW bricks/_common/micropython.c#L76-L83): that is no error.
 *
 * Framework-agnostic and without Blockly, so any page can read it.
 */
import type { Said } from '../learn/said';
import type { WordKey } from '../i18n/words';
import type { TraceLine } from '../sim/runner';
import type { StepBlock, SteppedProgram } from './generator';
import { devicesOf, madeOn, type DeviceAt } from './hardware';
import { listMistake, type ListMistake } from './list-mistakes';
import type { PortDeviceKind } from './generator-context';
import type { PortName } from './pybricks';
import { isStepMarkerLine } from './steps';

type Files = readonly { readonly name: string; readonly code: string }[];

// ---------------------------------------------------------------------------------------------
// The block
// ---------------------------------------------------------------------------------------------

const indentOf = (line: string) => line.length - line.trimStart().length;
const DEF_LINE = /^\s*(?:async\s+)?def\s/;
const MARKER_NUMBER = /_mp_step\((\d+)/;

/**
 * The block whose code this line of the plain file is, or `null` when no block made it. Upwards
 * from the line, the first marker indented no more than the line, nor than any line passed on the
 * way (so a line after an "if" or a loop never belongs to a block inside it); at a `def`, the block
 * that made the function ("when …", "define …"), if a block did.
 */
export function blockAtLine(stepped: SteppedProgram, file: string, line: number): StepBlock | null {
  const marked = stepped.files.find((each) => each.name === file);
  if (!marked) return null;
  const lines = marked.code.split('\n');
  let plain = 0;
  let at = -1;
  for (const [index, each] of lines.entries()) {
    if (isStepMarkerLine(each)) continue;
    plain += 1;
    if (plain === line) {
      at = index;
      break;
    }
  }
  if (at < 0 || lines[at]!.trim() === '') return null;
  let indent = Infinity;
  for (let i = at, here = line; i >= 0; i -= 1) {
    const each = lines[i]!;
    if (isStepMarkerLine(each)) {
      if (indentOf(each) > indent) continue;
      return stepped.blocks[Number(MARKER_NUMBER.exec(each)?.[1])] ?? null;
    }
    if (each.trim() !== '') {
      const isDef = DEF_LINE.test(each) && (i === at || indentOf(each) < indent);
      indent = Math.min(indent, indentOf(each));
      if (isDef) {
        const hat = stepped.blocks.find((block) => block.file === file && block.line === here);
        // A function inside another is a part of "at the same time", under that block's marker.
        if (hat || indent === 0) return hat ?? null;
      }
    }
    here -= 1;
  }
  return null;
}

/** A program with its marked copy, as ./generator.ts makes it with `steps: true`. */
interface WithSteps {
  readonly files: Files;
  readonly stepped?: SteppedProgram | null;
}

/**
 * The block a program stopped at, from the lines its error came through (`TraceLine`, the outermost
 * first): the innermost line that a block made. `program` must be the program that ran: a line that
 * reads differently in it means that it is not, and then no block is named.
 */
export function blockOfTrace(program: WithSteps, trace: readonly TraceLine[]): StepBlock | null {
  const { stepped } = program;
  if (!stepped) return null;
  const same = trace.every(({ file, line, code }) => {
    const source = program.files.find((each) => each.name === file);
    return source?.code.split('\n')[line - 1]?.trim() === code;
  });
  if (!same) return null;
  for (const { file, line } of [...trace].reverse()) {
    const block = blockAtLine(stepped, file, line);
    if (block) return block;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// The hub's traceback
// ---------------------------------------------------------------------------------------------

/** An error the hub printed: its first line of words, and the program's lines it came through. */
export interface HubError {
  readonly message: string;
  readonly trace: readonly TraceLine[];
}

const FRAME = /^\s+File "([^"]+)", line (\d+)/;

/**
 * The last error in what a run on the hub printed, or `null`: its traceback, and the line after it
 * (the rest of an ENODEV's words, several lines, stay in the Monitor). `files` are the program's,
 * as sent; a line of any other file is left out. `plain` turns a line of the file sent into the
 * plain file's (Debug's copy: `plainLineOfDebug`, ../debug/copy.ts).
 */
export function hubError(
  output: readonly string[],
  files: Files,
  plain: (file: string, line: number) => number = (_, line) => line,
): HubError | null {
  const start = output.findLastIndex((line) =>
    line.startsWith('Traceback (most recent call last)'),
  );
  if (start < 0) return null;
  const trace: TraceLine[] = [];
  let i = start + 1;
  for (let frame = FRAME.exec(output[i] ?? ''); frame; frame = FRAME.exec(output[(i += 1)] ?? '')) {
    const name = frame[1]!.replace(/^.*\//, '');
    const file = files.find((each) => each.name === name);
    if (!file) continue;
    const line = plain(name, Number(frame[2]));
    trace.push({ file: name, line, code: file.code.split('\n')[line - 1]?.trim() ?? '' });
  }
  const message = output[i]?.trim();
  return message ? { message, trace } : null;
}

// ---------------------------------------------------------------------------------------------
// The words
// ---------------------------------------------------------------------------------------------

/** What stopped the program, for the errors MatPilot has words for; each has a picture too. */
export type WhyKind =
  /** Nothing plugged in where Setup makes a device. */
  | 'empty'
  /** A device that was there no longer answers: its cable came out. */
  | 'lost'
  | 'zero'
  /** A word, a colour or something else where a number is needed. */
  | 'number'
  /** The last message, before one has come. */
  | 'nothing'
  | 'whole'
  /** "random" from a bigger number to a smaller one. */
  | 'order'
  /** A move too long, or too slow to end. */
  | 'far'
  /** A letter the hub's lights cannot show. */
  | 'letters'
  | 'long'
  | 'carry'
  | 'memory'
  /** A block of your own that runs itself. */
  | 'itself'
  | 'big'
  /** A place that is not in a list, nothing to take out of it, or a full one (ADR 0041). */
  | 'list';

export interface WhyStopped {
  readonly kind: WhyKind;
  /** Why it stopped. */
  readonly reason: Said;
  /** One thing to try. */
  readonly tryThis: Said;
  /** For `empty`: the port with nothing in it, whose block the page can show. */
  readonly port?: PortName;
}

const DISPLAY_LINE = /\.display\.(?:text|char)\(/;
const MOVE_LINE = /\.(?:straight|turn|curve|arc|run_angle|run_target|run_time)\(/;

/** The kind of an error, from its message and the program's line it came from; `null`: not known. */
export function whyKind(message: string, code: string): Exclude<WhyKind, 'empty' | 'list'> | null {
  const [, type = '', text = ''] = /^(\w+)(?::\s*(.*))?$/.exec(message.trim()) ?? [];
  switch (type) {
    case 'ZeroDivisionError':
      return 'zero';
    case 'TypeError':
      if (/^must be True, False, int/.test(text)) return 'carry';
      if (/^can't convert float to int\b/.test(text)) return 'whole';
      if (!/^unsupported types? for|^can't convert .+ to (?:int|float)\b|^format string/.test(text))
        return null;
      return /\bNoneType\b/.test(text) ? 'nothing' : 'number';
    case 'ValueError':
      if (/^invalid syntax for integer/.test(text)) return 'number';
      if (/^payload limited to/.test(text)) return 'long';
      if (text === '' && /\brandom\.randint\(/.test(code)) return 'order';
      if (text !== 'Invalid argument') return null;
      return DISPLAY_LINE.test(code) ? 'letters' : MOVE_LINE.test(code) ? 'far' : null;
    case 'OverflowError':
      return 'big';
    case 'MemoryError':
      return 'memory';
    case 'RuntimeError':
      return /^maximum recursion depth/.test(text) ? 'itself' : null;
    case 'OSError':
      return /\bENODEV\b/.test(text) ? 'lost' : null;
    default:
      return null;
  }
}

const DEVICE_WORDS: Readonly<Record<PortDeviceKind, WordKey>> = {
  Motor: 'why.a.Motor',
  ColorSensor: 'why.a.ColorSensor',
  UltrasonicSensor: 'why.a.UltrasonicSensor',
  ForceSensor: 'why.a.ForceSensor',
};

const deviceValues = ({ port, device }: DeviceAt) => ({
  port,
  device: { said: { key: DEVICE_WORDS[device] } },
});

/** Why a device did not answer: from the line it was used on, or made on. */
function whyDevice(trace: readonly TraceLine[], files: Files): WhyStopped {
  const inside = [...trace].reverse();
  const made = inside[0] ? madeOn(inside[0].code, files) : null;
  if (made) {
    const values = deviceValues(made);
    return {
      kind: 'empty',
      reason: { key: 'why.empty', values },
      tryThis: { key: 'why.empty.try', values },
      port: made.port,
    };
  }
  const tryThis: Said = { key: 'why.lost.try' };
  for (const { code } of inside) {
    const devices = devicesOf(code, files);
    if (devices.length === 0) continue;
    const reason: Said =
      devices.length === 1
        ? { key: 'why.lost', values: deviceValues(devices[0]!) }
        : { key: 'why.lostOne', values: { ports: devices.map(({ port }) => port).join(', ') } };
    return { kind: 'lost', reason, tryThis };
  }
  return { kind: 'lost', reason: { key: 'why.lostSome' }, tryThis };
}

/** What to try when a list block could not do what it was told. */
const LIST_TRY: Readonly<Record<ListMistake['key'], WordKey>> = {
  'lists.noItem': 'why.list.place.try',
  'lists.noItemEmpty': 'why.list.empty.try',
  'lists.nothingToTake': 'why.list.empty.try',
  'lists.full': 'why.list.full.try',
};

/**
 * An error in words: why the program stopped and one thing to try; `null` for an error MatPilot
 * has no words for. `files` are the program's, for the port of a device that did not answer.
 */
export function whyStopped(
  message: string,
  trace: readonly TraceLine[],
  files: Files = [],
): WhyStopped | null {
  const list = listMistake(message);
  if (list) {
    return {
      kind: 'list',
      reason: { key: 'lists.stopped', values: { why: { said: list } } },
      tryThis: { key: LIST_TRY[list.key], values: list.values },
    };
  }
  const kind = whyKind(message, trace.at(-1)?.code ?? '');
  if (!kind) return null;
  if (kind === 'lost') return whyDevice(trace, files);
  return { kind, reason: { key: `why.${kind}` }, tryThis: { key: `why.${kind}.try` } };
}

/** Both sentences as one, for where there is one line for it: "… Divide by another number." */
export const whySaid = ({ reason, tryThis }: WhyStopped): Said => ({
  key: 'why.both',
  values: { reason: { said: reason }, try: { said: tryThis } },
});
