/** The trademark statement is the same on the site, in README.md and in NOTICE. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TRADEMARK_DISCLAIMER } from './project';

const root = join(__dirname, '..', '..');
/** A file's text with its line breaks and runs of spaces made single spaces. */
const flat = (file: string) => readFileSync(join(root, file), 'utf8').replace(/\s+/g, ' ');

describe('the trademark statement', () => {
  it.each(['README.md', 'NOTICE'])('is in %s word for word', (file) => {
    expect(flat(file)).toContain(TRADEMARK_DISCLAIMER);
  });
});
