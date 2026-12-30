import { describe, expect, it } from 'vitest';
import { PROJECTS, UNITS } from '@/lib/learn/cards';
import { PICTURED } from './UnitPicture';

describe('the little picture of each unit and project', () => {
  it('has one for every unit and project, and none for what is gone', () => {
    // A new unit or project needs its drawing in UnitPicture.tsx.
    expect([...PICTURED].sort()).toEqual([...UNITS, ...PROJECTS].map((each) => each.id).sort());
  });
});
