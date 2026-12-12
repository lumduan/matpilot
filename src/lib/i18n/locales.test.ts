import { describe, expect, it } from 'vitest';
import { chooseLocale, isLocale, LOCALES } from './locales';

describe('chooseLocale (ADR 0029, D3)', () => {
  it('is English for the world', () => {
    expect(chooseLocale({})).toBe('en');
    expect(chooseLocale({ timeZone: 'Europe/London', languages: ['en-GB', 'en'] })).toBe('en');
    expect(chooseLocale({ timeZone: 'Asia/Tokyo', languages: ['ja'] })).toBe('en');
    // A Thai name second does not make the page Thai.
    expect(chooseLocale({ timeZone: 'America/New_York', languages: ['en-US', 'th'] })).toBe('en');
  });

  it('is Thai on a device that keeps Thailand’s time, whatever its language', () => {
    expect(chooseLocale({ timeZone: 'Asia/Bangkok', languages: ['en-US'] })).toBe('th');
  });

  it('is Thai when Thai is the first language, wherever the device is', () => {
    expect(chooseLocale({ timeZone: 'Europe/Berlin', languages: ['th-TH', 'en'] })).toBe('th');
    expect(chooseLocale({ timeZone: null, languages: ['TH'] })).toBe('th');
  });

  it('keeps the choice made with the button, over everything else', () => {
    expect(chooseLocale({ saved: 'en', timeZone: 'Asia/Bangkok', languages: ['th'] })).toBe('en');
    expect(chooseLocale({ saved: 'th', timeZone: 'Europe/London', languages: ['en'] })).toBe('th');
  });

  it('ignores a kept value that is not one of the languages', () => {
    expect(chooseLocale({ saved: 'fr', timeZone: 'Asia/Bangkok' })).toBe('th');
    expect(chooseLocale({ saved: '', timeZone: 'Europe/Paris' })).toBe('en');
    expect(LOCALES.every(isLocale)).toBe(true);
    expect(isLocale('xx')).toBe(false);
  });
});
