import { describe, expect, it } from 'vitest';
import { LIGHT_COLOR_OPTIONS } from '../blocks/pybricks';
import { buttonColour } from './button';

describe('the button’s colours', () => {
  it('has one for each colour a block offers', () => {
    for (const [, name] of LIGHT_COLOR_OPTIONS) {
      expect(buttonColour(name), name).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(buttonColour('GRAY')).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('is dark for none, and for a name there is not', () => {
    for (const name of [null, 'NONE', '', 'toString', 'PINKISH']) {
      expect(buttonColour(name), String(name)).toBeNull();
    }
  });
});
