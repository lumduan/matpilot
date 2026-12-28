import { describe, expect, it } from 'vitest';
import { widthWithWheels } from './shape';

describe('widthWithWheels', () => {
  it('is what a ruler finds over the wheels, where they stand out past the body', () => {
    // The course robot: its LEGO model's body is 120 mm wide, its tyres 14 mm, 112 mm apart.
    expect(widthWithWheels(120, { trackMm: 112, widthMm: 14 })).toBe(126);
  });

  it('is the body’s own width where the wheels are under it', () => {
    expect(widthWithWheels(160, { trackMm: 112, widthMm: 14 })).toBe(160);
  });

  it('keeps to a tenth of a millimetre, as the model’s numbers do', () => {
    expect(widthWithWheels(100, { trackMm: 111.96, widthMm: 14.4 })).toBe(126.4);
  });
});
