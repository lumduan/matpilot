/**
 * The bench's report: plain English text to copy and send. It has no serial number, no address of a
 * board and nothing a program on the board printed, except the lines that every board of its kind
 * prints (`knownLines`).
 */
import { describePort, type BenchEvent, type BenchState } from './bench';
import { knownLines } from './probe';

export interface ReportContext {
  /** Such as "Chrome 143 on Windows". */
  readonly browser: string;
  readonly date: Date;
}

const GUESSES = {
  silent: 'it sent nothing',
  empty: 'its chip finds no program to start (a new or an erased board)',
  'boot-loader': 'it waits in its boot loader',
  'busy-micropython': 'MicroPython started, but its own program did not let go',
  'other-program': 'another program is on it',
  unreadable: 'it sends bytes that are not text at 115200 baud',
} as const;

export function benchReport(
  state: BenchState,
  events: readonly BenchEvent[],
  { browser, date }: ReportContext,
): string {
  const lines = [
    'MatPilot: ESP32 bench report',
    `Date: ${date.toISOString().slice(0, 10)}`,
    `Browser: ${browser}`,
    `Port: ${state.port ? describePort(state.port) : 'not connected now'}`,
  ];
  if (state.restartedOnOpen !== null) {
    lines.push(`Restarted as the port opened: ${state.restartedOnOpen ? 'yes' : 'not seen'}`);
  }
  if (state.facts) {
    const { name, version, machine, free, chip } = state.facts;
    lines.push(
      `On the board: ${name} ${version}`,
      `It calls itself: ${machine || '(nothing)'}`,
      `Chip: ${chip?.name ?? 'not one this page knows'}`,
      `Free memory: ${free === null ? 'not said' : `${free} bytes`}`,
    );
  }
  if (state.other) {
    const { guess, chip, seen, relative, restarted } = state.other;
    lines.push(
      `On the board: not MicroPython${relative ? `, but ${seen}` : `; ${GUESSES[guess]}`}`,
      `Chip, from its first words: ${chip ?? 'not said'}`,
      `Restarted to hear them: ${restarted ? 'yes' : 'no'}`,
    );
    if (!relative && seen.trim() !== '') {
      const { lines: known, others } = knownLines(seen);
      lines.push(...known.map((line) => `  ${line}`));
      if (others > 0) lines.push(`  (and ${others} other lines, left out of this report)`);
    }
  }
  lines.push('', 'What happened (seconds since the page opened):');
  if (events.length === 0) lines.push('  nothing yet');
  for (const { at, what } of events) lines.push(`  ${at.toFixed(1).padStart(6)}  ${what}`);
  return `${lines.join('\n')}\n`;
}
