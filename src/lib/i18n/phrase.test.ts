import { describe, expect, it } from 'vitest';
import { classifyRequestDeviceError, describeGattError } from '../ble/errors';
import { SUPPORT_STATEMENT, SUPPORTED_BROWSERS, SUPPORTED_PLATFORMS } from '../compat/support';
import { LIVE_COLORS } from '../devices/hub-source';
import { deviceName } from '../devices/live';
import { EXAMPLE_PROGRAMS } from '../program/examples';
import { describeUsbError } from '../usb/errors';
import { EN } from './en';
import { english, isWordKey, phrase, sayPhrase } from './phrase';
import { TH } from './th';
import { wordsFor } from './words';

const thai = wordsFor('th');

describe('phrases (ADR 0029, step 4)', () => {
  it('says a phrase, its phrases and its lists in a language', () => {
    const said = phrase('hwtest.step.checks.fail', {
      failed: [phrase('compat.api.title'), 'Something else'],
    });
    expect(english(said)).toBe(
      'Failed: Web Bluetooth API, Something else. Fix this, then click Run checks again.',
    );
    expect(sayPhrase(thai, said)).toBe(
      'ไม่ผ่าน: Web Bluetooth API, Something else แก้ไขแล้วกด ตรวจอีกครั้ง',
    );
    const nested = phrase('hub.error.firmware', { reason: phrase('hub.error.firmware.mpy') });
    expect(sayPhrase(thai, nested)).toBe(
      'ฮับไม่รับโปรแกรมแบบ MicroPython .mpy v6 อัปเดตฮับเป็นเฟิร์มแวร์ Pybricks v4.0.1 ขึ้นไป',
    );
  });

  it('knows which texts are keys', () => {
    expect(isWordKey('hub.device.49')).toBe(true);
    expect(isWordKey('hub.device.200')).toBe(false);
    expect(isWordKey('toString')).toBe(false);
  });

  it('keeps a hub error’s English and gives it the words of any language', () => {
    const outcome = classifyRequestDeviceError(new DOMException('nope', 'SecurityError'));
    expect(outcome.kind).toBe('error');
    if (outcome.kind !== 'error') return;
    expect(outcome.error.title).toBe('The browser blocked the Bluetooth request');
    expect(outcome.error.words && sayPhrase(thai, outcome.error.words.title)).toBe(
      'เบราว์เซอร์บล็อกคำขอ Bluetooth',
    );
    const read = describeGattError(new DOMException('x', 'NotFoundError'), 'read-capabilities');
    expect(read.message).toBe(
      'The hub does not expose its Pybricks hub capabilities in the Device Information service. It may not be running Pybricks firmware.',
    );
    expect(read.words && sayPhrase(thai, read.words.message)).toContain('ความสามารถของฮับ Pybricks');
    expect(describeUsbError(new Error('x')).title).toBe('Could not connect to the hub over USB');
  });

  it('names every device the live values know, as src/lib/devices/live.ts does', () => {
    for (let id = 0; id < 256; id += 1) {
      const name = deviceName(id);
      const key = `hub.device.${id}`;
      if (name === `device ${id}`) expect(isWordKey(key), key).toBe(false);
      else expect(isWordKey(key) && EN[key], key).toBe(name);
    }
  });

  it('names every colour the live values report', () => {
    for (const color of LIVE_COLORS) expect(isWordKey(`hub.color.${color}`), color).toBe(true);
  });

  it('has every example program’s title and description, as src/lib/program/examples.ts', () => {
    for (const example of EXAMPLE_PROGRAMS) {
      const title = `program.example.${example.id}.title`;
      const description = `program.example.${example.id}.description`;
      expect(isWordKey(title) && EN[title], title).toBe(example.title);
      expect(isWordKey(description) && EN[description], description).toBe(example.description);
    }
  });

  it('states the support policy as src/lib/compat/support.ts does, in every language', () => {
    expect(EN['compat.support']).toBe(SUPPORT_STATEMENT);
    for (const name of [...SUPPORTED_BROWSERS, ...SUPPORTED_PLATFORMS]) {
      expect(TH['compat.support'], name).toContain(name);
    }
  });
});
