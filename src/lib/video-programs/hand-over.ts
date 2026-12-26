/**
 * A video's program handed from the Videos page to the Blocks page (ADR 0044 D4), as Learn hands a
 * level's (../learn/from-learn.ts): kept in this browser until the Blocks page has opened it or
 * the child has put it away. What was fetched and what was kept are both read back by the program
 * file's own reader (../blocks/program-file.ts), so nothing but a program goes through.
 *
 * It imports nothing of the list: the Blocks page loads this module.
 */
import { parseProgramFile } from '../blocks/program-file';

export const FROM_VIDEO_KEY = 'matpilot.blocks.fromVideo.v1';
/** The mark of the blocks of the last video program opened (`blocksMark`). */
export const VIDEO_OPENED_KEY = 'matpilot.blocks.videoOpened.v1';

/** A program of the series is at most this long; the longest is about 40,000. */
const MAX_TEXT = 500_000;

/** Where a program's file is served. */
export const videoProgramUrl = (id: string): string => `/video-programs/${id}.json`;

export interface FromVideo {
  readonly from: 'video';
  /** The program's id, e.g. "s4-e1-2". */
  readonly id: string;
  /** Its name, e.g. "At the same time". */
  readonly name: string;
  /** The program file's text. */
  readonly text: string;
  /**
   * It is for a bench built as in the video, whose motors are not a robot's wheels: no robot goes
   * with it (ADR 0044 D7).
   */
  readonly bench: boolean;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** What the Videos page keeps for the Blocks page. */
export const fromVideoData = (id: string, text: string, bench: boolean): string =>
  JSON.stringify({ from: 'video', id, bench, text });

/** The hand-over read back strictly: anything that is not a program file is refused. */
export function readFromVideo(raw: string | null): FromVideo | null {
  if (!raw || raw.length > MAX_TEXT * 2) return null;
  const data = parse(raw);
  if (!isObject(data) || data.from !== 'video') return null;
  const { id, text } = data;
  if (typeof id !== 'string' || typeof text !== 'string' || text.length > MAX_TEXT) return null;
  const parsed = parseProgramFile(text, id);
  if (!parsed.ok) return null;
  const bench = data.bench === true && parsed.robot === null;
  return { from: 'video', id, name: parsed.name, text, bench };
}

/**
 * A value's JSON with its keys in order, less a block's own id and place, which a look or a drag
 * changes. A variable's id stays: another variable chosen in a block is a change.
 */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join()}]`;
  if (!isObject(value)) return JSON.stringify(value) ?? '';
  const isBlock = typeof value.type === 'string';
  return `{${Object.keys(value)
    .filter((key) => !isBlock || !['id', 'x', 'y'].includes(key))
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stable(value[key])}`)
    .join()}}`;
}

/**
 * A mark of a program file's blocks, the same while nobody has changed them: a video's program
 * just looked at is not a child's work, so the film's next one opens in its place without asking.
 */
export function blocksMark(programFile: string): string | null {
  const data = parse(programFile);
  if (!isObject(data) || !Array.isArray(data.tabs)) return null;
  const text = stable(data.tabs);
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193) >>> 0;
  }
  return `${text.length}-${hash.toString(16)}`;
}
