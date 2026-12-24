import { describe, expect, it } from 'vitest';
import { chipOf, CHIPS, lightPins, readablePins } from './chips';
import { MarkerFilter, newCode } from './markers';
import { chipFromBoot, cleanSeen, guessFrom, knownLines } from './probe';

describe('chips', () => {
  it('are read from MicroPython’s own words, and never guessed', () => {
    const id = (machine: string) => chipOf(machine)?.id ?? null;
    expect(id('Generic ESP32 module with ESP32')).toBe('esp32');
    expect(id('Generic ESP32 module with SPIRAM with ESP32')).toBe('esp32');
    expect(id('Generic ESP32S3 module with Octal-SPIRAM with ESP32-S3')).toBe('esp32s3');
    expect(id('ESP32C3 module with ESP32-C3')).toBe('esp32c3');
    expect(id('LOLIN_S2_MINI with ESP32-S2FN4R2')).toBe('esp32s2');
    expect(id('ESP32C6 module with ESP32-C6')).toBe('esp32c6');
    for (const other of ['X with ESP32-C61', 'X with ESP32-P4', 'X with ESP32-C2']) {
      expect(id(other), other).toBeNull();
    }
    expect(id('ESP module with ESP8266')).toBeNull();
    expect(id('Raspberry Pi Pico with RP2040')).toBeNull();
    expect(id('')).toBeNull();
  });

  it('offer no pin of the flash, the cable or the BOOT button for a light', () => {
    for (const chip of CHIPS) {
      const lights = lightPins(chip);
      expect(lights, chip.name).toContain(chip.light.pin);
      for (const pin of [...chip.refused, ...chip.inputOnly, ...chip.missing, chip.boot]) {
        expect(lights, `${chip.name} ${pin}`).not.toContain(pin);
      }
      expect(readablePins(chip), chip.name).toContain(chip.boot);
    }
    expect(readablePins(CHIPS[0]!)).toContain(34);
  });
});

describe('marked lines', () => {
  it('are taken out of the output wherever it is cut', () => {
    const whole =
      'one\n\n@mpb abc value 1\n\n@mpb abc value 2\ntwo\n@mpb no\n@mpb abd x\nend\n\n@mpb abc off end 1 0\n';
    for (let size = 1; size < whole.length; size += 1) {
      const filter = new MarkerFilter('abc');
      let text = '';
      const marked: string[] = [];
      for (let at = 0; at < whole.length; at += size) {
        const sorted = filter.push(whole.slice(at, at + size));
        text += sorted.text;
        marked.push(...sorted.marked);
      }
      expect(text + filter.flush(), String(size)).toBe('one\ntwo\n@mpb no\n@mpb abd x\nend\n');
      expect(marked, String(size)).toEqual(['value 1', 'value 2', 'off end 1 0']);
    }
  });

  it('have a new code for each run', () => {
    expect(newCode()).toMatch(/^[a-z0-9]{8}$/);
    expect(newCode()).not.toBe(newCode());
  });
});

describe('a board’s first words', () => {
  it('are cleaned for reading', () => {
    expect(cleanSeen('\u001b[0;32mI (31) boot\u001b[0m\r\n\x00\x07x')).toBe('I (31) boot\nx');
    expect(cleanSeen('x'.repeat(9000))).toHaveLength(4000);
  });

  it('say what is on it', () => {
    expect(guessFrom('')).toBe('silent');
    expect(guessFrom('rst:0x1\r\nMicroPython v1.20.0 on 2023-04-26; x')).toBe('busy-micropython');
    expect(guessFrom('AT version:3.4\r\nready\r\n')).toBe('other-program');
    expect(chipFromBoot('ESP-ROM:esp32c3-api1-20210207\r\n')).toBe('ESP32-C3');
    expect(chipFromBoot('ets_main.c 371 \r\n')).toBeNull();
  });

  it('go into a report only when every board of its kind says them', () => {
    const { lines, others } = knownLines(
      'ets Jul 29 2019 12:21:46\r\nsecret\r\ninvalid header: 0xffffffff secret\r\nMicroPython v1.29.0 on 2026; secret\r\n',
    );
    expect(lines).toEqual([
      'ets Jul 29 2019 12:21:46',
      'invalid header: 0xffffffff',
      'MicroPython v1.29.0',
    ]);
    expect(others).toBe(1);
  });
});
