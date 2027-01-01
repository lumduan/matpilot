import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROBOT_PARTS, WHEEL_PICTURES } from '@/components/robots/part-pictures';
import { ROBOT_ABOVE, ROBOT_SIDE } from './robot-picture';

/** A lossy WebP with see-through parts says its size in its VP8X header: width and height less one. */
function sizeOf(src: string): readonly [number, number] {
  const file = readFileSync(join(process.cwd(), 'public', src));
  expect(file.toString('latin1', 12, 16), src).toBe('VP8X');
  return [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1];
}

describe('the pictures of the robot and its parts', () => {
  it.each([ROBOT_ABOVE, ROBOT_SIDE])('$src has the shape its edges say', (picture) => {
    const [width, height] = sizeOf(picture.src);
    const mm = (picture.right - picture.left) / (picture.top - picture.bottom);
    expect(width / height).toBeCloseTo(mm, 2);
  });

  it.each(Object.entries({ ...ROBOT_PARTS, ...WHEEL_PICTURES }))(
    '%s is there, no bigger than it must be',
    (_, src) => {
      const [width, height] = sizeOf(src);
      expect(Math.max(width, height)).toBeGreaterThanOrEqual(130);
      expect(Math.max(width, height)).toBeLessThanOrEqual(400);
    },
  );
});
