/**
 * A lesson clip's captions, read from their WebVTT text into cues (ADR 0030, 2026-12-18 17:52).
 * The player adds them to the video with `addTextTrack` and `VTTCue` instead of `<track src>`:
 * a track loaded from a `blob:` address (a clip saved or fetched whole) is one more thing WebKit
 * may refuse, and the cues need no address at all. The clips' captions are plain: a time line
 * and its words, cue after cue.
 */

export interface Cue {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

const TIME = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})$/;
const TIMING = /^(\S+)\s+-->\s+(\S+)/;

/** Seconds from a WebVTT time: 00:00:07.426 or 00:07.426. */
export function vttSeconds(time: string): number | null {
  const match = TIME.exec(time.trim());
  if (!match) return null;
  const [, hours, minutes, seconds, millis] = match;
  return Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(millis) / 1000;
}

/** The cues of a WebVTT text, in order; what is not a cue (the header, notes) is left out. */
export function parseVtt(text: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = text.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split('\n').filter((line) => line.trim() !== '');
    const at = lines.findIndex((line) => TIMING.test(line));
    if (at === -1) continue;
    const [, from = '', to = ''] = TIMING.exec(lines[at]!) ?? [];
    const start = vttSeconds(from);
    const end = vttSeconds(to);
    const words = lines
      .slice(at + 1)
      .join('\n')
      .trim();
    if (start === null || end === null || end <= start || words === '') continue;
    cues.push({ start, end, text: words });
  }
  return cues;
}
