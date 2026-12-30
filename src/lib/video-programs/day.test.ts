import { describe, expect, it } from 'vitest';
import { dayAsked, dayWords } from './day';

const SUNDAY = Date.parse('2027-01-17T14:00:00Z');

describe('an episode’s day in words (ADR 0051 D4)', () => {
  it('is in the visitor’s time zone, in English and in Thai, with no year', () => {
    expect(dayWords(SUNDAY, 'en', 'Asia/Bangkok')).toEqual({
      day: 'Sunday 17 January',
      weekday: 'Sunday',
      date: '17',
      month: 'January',
      time: '21:00',
    });
    expect(dayWords(SUNDAY, 'th', 'Asia/Bangkok')).toEqual({
      day: 'วันอาทิตย์ที่ 17 มกราคม',
      weekday: 'วันอาทิตย์',
      date: '17',
      month: 'มกราคม',
      time: '21:00',
    });
    expect(dayWords(SUNDAY, 'en', 'America/New_York').time).toBe('09:00');
    // Where it is Monday already.
    expect(dayWords(SUNDAY, 'en', 'Pacific/Auckland')).toMatchObject({
      day: 'Monday 18 January',
      time: '03:00',
    });
    // Midnight is 00:00, not 24:00.
    expect(dayWords(SUNDAY + 3 * 3600_000, 'en', 'Asia/Bangkok').time).toBe('00:00');
  });
});

describe('the day the page is looked at (ADR 0051 D6)', () => {
  it('is read from the address: a day’s last minute, or a time', () => {
    expect(dayAsked('?day=2027-01-17')).toBe(new Date(2027, 0, 17, 23, 59).getTime());
    expect(dayAsked('?show=all&day=2027-01-17T20:00')).toBe(new Date(2027, 0, 17, 20).getTime());
    expect(dayAsked('?day=2027-01-17T14:00:00Z')).toBe(SUNDAY);
  });

  it('is none without one, or with something that is no day', () => {
    for (const query of ['', '?show=all', '?day=', '?day=soon', '?day=2027-13-40']) {
      expect(dayAsked(query), query).toBeNull();
    }
  });
});
