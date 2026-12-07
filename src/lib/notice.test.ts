/**
 * NOTICE names every package the site ships (package.json's dependencies), at the version
 * package.json pins: an update that forgets NOTICE fails here, naming the package. The site serves
 * NOTICE as /NOTICE.txt (scripts/vendor-assets.mjs).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const notice = readFileSync(join(root, 'NOTICE'), 'utf8');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>;
};

/** NOTICE's sections, each with its whitespace made single spaces. */
const sections = notice
  .split(/^={20,}$/m)
  .map((section) => section.replace(/\s+/g, ' '))
  .filter((section) => section.trim() !== '');

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/**
 * The version NOTICE gives a package: "Version used: …" in the section about that npm package
 * ("Blockly (npm package blockly, …)" or "@pybricks/mpy-cross-v6 (npm package, …)"), or
 * "<name> <version>" in a section's list of packages.
 */
function noticeVersion(name: string): string | null {
  const own = sections.find(
    (section) =>
      new RegExp(`npm packages? ${escape(name)}[ ,)]`).test(section) ||
      section.trim().startsWith(`${name} (npm package`),
  );
  const used = own ? /Version used: (\S+)/.exec(own) : null;
  if (used) return used[1]!;
  for (const section of sections) {
    const listed = new RegExp(`(?:^|[ ,(:])${escape(name)} (\\d[\\w.+-]*)`).exec(section);
    if (listed) return listed[1]!.replace(/[,.]$/, '');
  }
  return null;
}

describe('NOTICE', () => {
  it.each(Object.entries(pkg.dependencies))(
    'names %s at the version package.json pins',
    (name, version) => {
      expect(noticeVersion(name), `${name} in NOTICE`).toBe(version);
    },
  );
});
