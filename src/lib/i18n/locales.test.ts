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

  it('is Spanish when Spanish is the first language, of any country (ADR 0061 D2)', () => {
    for (const first of ['es', 'es-MX', 'es-419', 'es-AR', 'es-ES', 'ES-co']) {
      expect(chooseLocale({ timeZone: 'America/Bogota', languages: [first, 'en'] })).toBe('es');
    }
    // A place says nothing: many languages are spoken in Mexico City, and an English device there
    // belongs to somebody who chose English.
    expect(chooseLocale({ timeZone: 'America/Mexico_City', languages: ['en-US', 'es'] })).toBe(
      'en',
    );
    expect(chooseLocale({ timeZone: 'America/Sao_Paulo', languages: ['pt-BR', 'es'] })).toBe('en');
    // Thailand's time still comes first, as it does before English.
    expect(chooseLocale({ timeZone: 'Asia/Bangkok', languages: ['es'] })).toBe('th');
  });

  it('keeps the choice made with the button, over everything else', () => {
    expect(chooseLocale({ saved: 'en', timeZone: 'Asia/Bangkok', languages: ['th'] })).toBe('en');
    expect(chooseLocale({ saved: 'th', timeZone: 'Europe/London', languages: ['en'] })).toBe('th');
  });

  it('follows the address the tab was opened at, after the choice and before the device', () => {
    const device = { timeZone: 'Europe/London', languages: ['en-GB'] };
    expect(chooseLocale({ ...device, opened: 'th' })).toBe('th');
    expect(chooseLocale({ ...device, opened: 'th', saved: 'en' })).toBe('en');
    expect(chooseLocale({ ...device, opened: null })).toBe('en');
    expect(chooseLocale({ ...device, opened: 'learn' })).toBe('en');
    // An English address says nothing: a Thai device sees Thai there, as before.
    expect(chooseLocale({ timeZone: 'Asia/Bangkok', opened: null })).toBe('th');
  });

  it('ignores a kept value that is not one of the languages', () => {
    expect(chooseLocale({ saved: 'fr', timeZone: 'Asia/Bangkok' })).toBe('th');
    expect(chooseLocale({ saved: '', timeZone: 'Europe/Paris' })).toBe('en');
    expect(LOCALES.every(isLocale)).toBe(true);
    expect(isLocale('xx')).toBe(false);
  });
});
