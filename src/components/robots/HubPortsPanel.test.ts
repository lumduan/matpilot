/**
 * The words of Fill in from the hub… (./HubPortsPanel.tsx, ADR 0037): how a device of the model is
 * named in a sentence and in a row's title, and a result row's notes, in English and Thai.
 */
import { describe, expect, it } from 'vitest';
import { wordsFor } from '@/lib/i18n/words';
import type { ModelChoices } from '@/lib/ldraw/apply-model';
import type { ModelDevice, ResultRow } from '@/lib/robots/hub-ports';
import { deviceWords, kindWords, rowNotes } from './HubPortsPanel';

const en = wordsFor('en');
const th = wordsFor('th');

const START: ModelChoices = {
  left: 'A',
  right: 'B',
  motors: [{ port: 'E', name: 'Motor 1' }],
  sensors: ['C', 'D', 'F'],
};

const device = (over: Partial<ModelDevice>): ModelDevice => ({
  tag: 'L',
  role: 'left',
  index: 0,
  cls: 'motor',
  typeId: 49,
  side: 'left',
  facing: null,
  ref: null,
  ...over,
});
const LEFT = device({});
const CLAW = device({ tag: 'M1', role: 'motor', typeId: 48, side: null });
const S1 = device({ tag: 'S1', role: 'sensor', cls: 'color', typeId: 61, side: 'left' });
const S2 = device({ tag: 'S2', role: 'sensor', index: 1, cls: 'color', typeId: 61, side: null });
const S3 = device({ tag: 'S3', role: 'sensor', index: 2, cls: 'distance', typeId: 62, side: null });
const ALL = [LEFT, CLAW, S1, S2, S3];

describe('a device in words', () => {
  it('names a wheel by its side', () => {
    expect(deviceWords(en, LEFT, ALL, START)).toEqual({
      the: 'the left wheel',
      name: 'Left wheel',
    });
    expect(deviceWords(th, LEFT, ALL, START)).toEqual({ the: 'ล้อซ้าย', name: 'ล้อซ้าย' });
  });

  it('names another motor by the name the child gave it', () => {
    expect(deviceWords(en, CLAW, ALL, START)).toEqual({ the: 'Motor 1', name: 'Motor 1' });
    const unnamed = { ...START, motors: [{ port: 'E' as const, name: '  ' }] };
    expect(deviceWords(en, CLAW, ALL, unnamed).the).toBe('M1');
  });

  it('names a sensor by its side, as the only one of its kind, or by its tag', () => {
    expect(deviceWords(en, S1, ALL, START)).toEqual({
      the: 'the left colour sensor',
      name: 'Left colour sensor',
    });
    expect(deviceWords(th, S1, ALL, START).the).toBe('เซนเซอร์สีตัวซ้าย');
    expect(deviceWords(en, S3, ALL, START)).toEqual({
      the: 'the distance sensor',
      name: 'Distance sensor',
    });
    expect(deviceWords(en, S2, ALL, START).the).toBe('colour sensor S2');
  });

  it('calls the touch sensor เซนเซอร์สัมผัส in Thai, and knows a device it has no name for', () => {
    expect(kindWords(th, 63)).toBe('เซนเซอร์สัมผัส');
    expect(kindWords(en, 75)).toBe('Technic medium angular motor');
    expect(kindWords(en, 99)).toBe('device 99');
  });
});

describe('a result row’s notes', () => {
  const row = (over: Partial<ResultRow>): ResultRow => ({
    device: LEFT,
    port: 'A',
    how: 'moved',
    was: null,
    hubTypeId: 49,
    otherSize: false,
    emptyPort: false,
    ...over,
  });

  it('says nothing for a device found as the model has it', () => {
    expect(rowNotes(en, row({}))).toEqual([]);
  });

  it('says a motor of another size', () => {
    expect(rowNotes(en, row({ hubTypeId: 48, otherSize: true }))).toEqual([
      'The hub has a medium motor here; the model has a large motor.',
    ]);
    expect(rowNotes(th, row({ hubTypeId: 48, otherSize: true }))).toEqual([
      'ฮับเห็นมอเตอร์กลางตรงนี้ แต่ในโมเดลเป็นมอเตอร์ใหญ่',
    ]);
  });

  it('says where to plug in a device that is not on the hub, or that no port is empty', () => {
    const missing = row({ device: S3, port: 'C', how: 'missing', hubTypeId: null });
    expect(rowNotes(en, { ...missing, emptyPort: true })).toEqual([
      'Plug it into C (empty now), or check the model.',
    ]);
    expect(rowNotes(en, missing)).toEqual([
      'Every port is in use: unplug something to plug it in, or check the model.',
    ]);
  });
});
