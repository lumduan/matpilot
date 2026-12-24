/**
 * What is on the board: asked of MicroPython when it answers, and read from the board's own first
 * words when it does not.
 */
import { chipOf, type Chip } from './chips';
import { marker } from './markers';

/** What MicroPython says about itself. Nothing here names one board: no serial number, no address. */
export interface BoardFacts {
  /** `sys.implementation.name`: 'micropython', or a relative such as 'circuitpython'. */
  readonly name: string;
  /** Such as '1.29.0'. */
  readonly version: string;
  /** Such as 'Generic ESP32 module with ESP32'. */
  readonly machine: string;
  /** Free memory for programs, bytes. */
  readonly free: number | null;
  readonly chip: Chip | null;
}

/**
 * Asks MicroPython about itself. It reads and prints, and touches no pin. `sys.implementation`:
 * https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/docs/library/sys.rst
 * (`_machine` since v1.20; before it, `os.uname().machine` says the same).
 */
export const probeProgram = (code: string): string => `
def _mpb(code):
    import sys, gc
    i = sys.implementation
    m = getattr(i, '_machine', None)
    if m is None:
        try:
            import os
            m = os.uname().machine
        except Exception:
            m = ''
    v = '.'.join([str(x) for x in i[1][:3]])
    gc.collect()
    try:
        f = gc.mem_free()
    except Exception:
        f = ''
    print('\\n@mpb', code, 'name', i[0])
    print('\\n@mpb', code, 'version', v)
    print('\\n@mpb', code, 'machine', m)
    print('\\n@mpb', code, 'free', f)
try:
    _mpb('${marker(code)}')
finally:
    del _mpb
`;

/** The probe's marked lines, read back; null when MicroPython's name is not among them. */
export function readFacts(marked: readonly string[]): BoardFacts | null {
  const said = new Map<string, string>();
  for (const line of marked) {
    const space = line.indexOf(' ');
    if (space > 0) said.set(line.slice(0, space), line.slice(space + 1).trim());
  }
  const name = said.get('name');
  if (!name) return null;
  const machine = said.get('machine') ?? '';
  const free = Number.parseInt(said.get('free') ?? '', 10);
  return {
    name,
    version: said.get('version') ?? '',
    machine,
    free: Number.isFinite(free) ? free : null,
    chip: chipOf(machine),
  };
}

/** What a board that did not answer as MicroPython seems to have on it. */
export type Guess =
  /** It said nothing at all. */
  | 'silent'
  /** Its chip finds no program to start: a new or an erased board. */
  | 'empty'
  /** It waits in its boot loader for somebody to put a program on it. */
  | 'boot-loader'
  /** MicroPython is there, but its own program did not let go. */
  | 'busy-micropython'
  /** It started normally, and is not MicroPython. */
  | 'other-program'
  /** Mostly bytes that are no letters: a program talking at another speed. */
  | 'unreadable';

/**
 * The chips' own first words after a reset, at 115200 (`ESPTOOL` is
 * https://github.com/espressif/esptool/blob/9873d4ea12a887fdbe9e769b43c5a121401ba3c4/docs/en/advanced-topics/boot-mode-selection.rst):
 * - `rst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)` (#L237-L253), after a line that names
 *   the ROM: `ets …` with a date on the ESP32 (#L241), `ESP-ROM:esp32s3-…` on the later chips;
 * - `DOWNLOAD_BOOT(…)` or `DOWNLOAD(USB/UART0)`: the boot loader (#L252);
 * - `invalid header: 0xffffffff`: there is no program to start (#L278-L284).
 */
const ROM_LINE =
  /^(?:ets [A-Z][a-z]{2} .*|ESP-ROM:.*|.*\brst:0x[0-9a-f]+.*|waiting for download.*)$/i;
const BOOT_LOADER = /\bDOWNLOAD(?:_BOOT)?\s*\(|waiting for download/i;
const EMPTY = /invalid header(?::? *0x[0-9a-f]{1,8})?/i;
const MICROPYTHON = /MicroPython v[\w.+-]+/;

/** Letters, digits, signs, spaces and Thai: anything a person could read. */
const isReadable = (char: string): boolean => {
  const code = char.codePointAt(0)!;
  return code === 0x0a || code === 0x09 || (code >= 0x20 && code !== 0x7f && code !== 0xfffd);
};

/** What the board sent, without colour codes and other control characters, and not too long. */
export function cleanSeen(text: string, limit = 4000): string {
  const plain = text
    // Colour codes (ESC [ … letter), which ESP-IDF's log lines have.
    .replaceAll(/\u001b\[[0-9;]*[A-Za-z]/g, '')
    .replaceAll('\r', '')
    .replaceAll(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
  return plain.length > limit ? plain.slice(-limit) : plain;
}

/** Whether a chip's first words after a reset are in it. */
export const isBootText = (seen: string): boolean => /\brst:0x[0-9a-f]+/i.test(seen);

export function guessFrom(seen: string): Guess {
  const text = seen.replaceAll('\r', '');
  if (text.trim() === '') return 'silent';
  if (BOOT_LOADER.test(text)) return 'boot-loader';
  if (EMPTY.test(text)) return 'empty';
  if (MICROPYTHON.test(text)) return 'busy-micropython';
  const chars = [...text];
  const good = chars.filter(isReadable).length;
  return good / chars.length < 0.8 ? 'unreadable' : 'other-program';
}

/** The chip's name in the ROM's first line, or null. Only the ESP32's own begins with `ets`. */
export function chipFromBoot(seen: string): string | null {
  const named = /ESP-ROM:(esp32\w*)/i.exec(seen)?.[1];
  if (named) return named.toUpperCase().replace(/^ESP32(?=[A-Z])/, 'ESP32-');
  return /^ets [A-Z][a-z]{2} /m.test(seen) && isBootText(seen) ? 'ESP32' : null;
}

/**
 * The lines that may go into a report: the ones every chip of its kind prints, and MicroPython's
 * greeting. A board's own program can print anything (a network's name, an address), so its lines
 * are only counted.
 */
export function knownLines(seen: string): { readonly lines: string[]; readonly others: number } {
  const all = cleanSeen(seen)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  const known = all.flatMap((line) => {
    const empty = EMPTY.exec(line);
    if (empty) return [empty[0]];
    if (ROM_LINE.test(line)) return [line.slice(0, 100)];
    const python = MICROPYTHON.exec(line);
    return python ? [python[0]] : [];
  });
  return { lines: [...new Set(known)].slice(0, 12), others: all.length - known.length };
}
