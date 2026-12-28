import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROJECTS } from '@/lib/learn/cards';
import { inBoth, projectPicture, shareCard } from './share';

/** A JPEG's size, from its start-of-frame segment. */
function jpegSize(bytes: Buffer): [number, number] | null {
  for (let at = 2; at < bytes.length && bytes[at] === 0xff;) {
    const marker = bytes[at + 1]!;
    if (marker >= 0xc0 && marker <= 0xc2)
      return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}

describe('the card of a shared link', () => {
  it("names the page's own address, never the site's", () => {
    expect(shareCard().openGraph?.url).toBe('./');
    expect(shareCard({ title: 'A title' }).openGraph?.url).toBe('./');
  });

  it('leaves the title and the words to the page where none are given', () => {
    expect(shareCard().openGraph).not.toHaveProperty('title');
    expect(shareCard().twitter).not.toHaveProperty('description');
  });

  it('says it in English, then in Thai', () => {
    expect(inBoth('Staying in the lane', 'ขับให้อยู่ในเลน')).toBe('Staying in the lane · ขับให้อยู่ในเลน');
    expect(inBoth('A level', undefined)).toBe('A level');
  });

  it.each(PROJECTS)('has a picture for the project $id, 1200 × 630', (project) => {
    // A new project's: scripts/docs-pictures/readme_pictures.py --only share (SHARE_LEVELS there).
    const file = join('public', projectPicture(project).url.split('?')[0]!);
    expect(existsSync(file), `${file} is missing`).toBe(true);
    expect(jpegSize(readFileSync(file))).toEqual([1200, 630]);
  });
});
