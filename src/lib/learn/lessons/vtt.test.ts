import { describe, expect, it } from 'vitest';
import { parseVtt, vttSeconds } from './vtt';

const CAPTIONS = `WEBVTT

00:00:00.400 --> 00:00:05.113
Learn with MatPilot. Unit 1: First moves.

00:00:07.426 --> 00:00:14.546
Unit 1, First moves: drive in millimetres,
and turn in degrees.

NOTE not a cue

00:01:04.000 --> 00:01:06.500 line:90%
เรียนกับ MatPilot บทที่ 1
`;

describe('a lesson clip’s captions', () => {
  it('read WebVTT times as seconds', () => {
    expect(vttSeconds('00:00:07.426')).toBeCloseTo(7.426);
    expect(vttSeconds('01:04.000')).toBe(64);
    expect(vttSeconds('1:02:03,500')).toBeCloseTo(3723.5);
    expect(vttSeconds('soon')).toBeNull();
  });

  it('become cues, in order, their words kept whole, notes and the header left out', () => {
    expect(parseVtt(CAPTIONS)).toEqual([
      { start: 0.4, end: 5.113, text: 'Learn with MatPilot. Unit 1: First moves.' },
      {
        start: 7.426,
        end: 14.546,
        text: 'Unit 1, First moves: drive in millimetres,\nand turn in degrees.',
      },
      { start: 64, end: 66.5, text: 'เรียนกับ MatPilot บทที่ 1' },
    ]);
  });

  it('read Windows line ends, and skip a cue that ends before it starts', () => {
    expect(parseVtt('WEBVTT\r\n\r\n00:00:01.000 --> 00:00:02.000\r\nHi\r\n')).toEqual([
      { start: 1, end: 2, text: 'Hi' },
    ]);
    expect(parseVtt('WEBVTT\n\n00:00:03.000 --> 00:00:02.000\nBackwards\n')).toEqual([]);
  });
});
