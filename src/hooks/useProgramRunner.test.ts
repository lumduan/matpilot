import { beforeEach, describe, expect, it, vi } from 'vitest';
import { keepWatch } from '@/lib/storage/keep';
import { keepSource, saveProgramForEditor, storedOwnSource } from './useProgramRunner';

const SOURCE = 'matpilot.program.source.v1';
const EXAMPLE = 'matpilot.program.example.v1';
const kept = new Map<string, string>();
let full = false;

beforeEach(() => {
  kept.clear();
  full = false;
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (full) throw new Error('QuotaExceededError');
        kept.set(key, value);
      },
      removeItem: (key: string) => void kept.delete(key),
    },
  });
});

describe('keeping the Program & Monitor page’s Python (ADR 0031, D2)', () => {
  it('says so when the browser will not keep it, until it does again', () => {
    expect(keepSource('print(1)')).toBe(true);
    expect(keepWatch.shown).toEqual([]);
    full = true;
    expect(keepSource('print(2)')).toBe(false);
    expect(keepWatch.shown).toEqual(['python']);
    expect(storedOwnSource()).toBe('print(1)');
    full = false;
    expect(keepSource('print(3)')).toBe(true);
    expect(keepWatch.shown).toEqual([]);
  });

  it('takes Python from another page as nobody’s example, or says it was not kept', () => {
    kept.set(EXAMPLE, 'hello');
    expect(saveProgramForEditor('print("from blocks")')).toBe(true);
    expect([kept.get(SOURCE), kept.has(EXAMPLE)]).toEqual(['print("from blocks")', false]);
    kept.set(EXAMPLE, 'hello');
    full = true;
    expect(saveProgramForEditor('print("more")')).toBe(false);
    expect([kept.get(SOURCE), kept.has(EXAMPLE)]).toEqual(['print("from blocks")', true]);
    expect(keepWatch.shown).toEqual(['python']);
  });
});
