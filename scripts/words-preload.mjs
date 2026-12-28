// Runs after `next build`: writes into every page's head script the names of the files that hold
// the words that page needs in each language other than English (src/lib/i18n/first-paint.ts,
// `wordsFiles`), so a visitor who will see that language asks for them at once, beside the page's
// scripts: the site's words, and on the Learn pages the levels' own. Without it they are asked for
// only once the scripts run: on a slow phone the Blocks page's Thai came a second later. The build
// gives a file a name of its own each time, so they can only be written afterwards.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT_DIR = 'out';
const CHUNKS = join(OUT_DIR, '_next', 'static', 'chunks');
const LANGUAGES = ['th'];

const chunks = readdirSync(CHUNKS)
  .filter((file) => file.endsWith('.js'))
  .map((file) => ({ file, text: readFileSync(join(CHUNKS, file), 'utf8') }));

/** The address of the one built file with `mark` in it. */
function fileWith(mark, what) {
  const holding = chunks.filter(({ text }) => text.includes(mark)).map(({ file }) => file);
  if (holding.length !== 1) {
    throw new Error(`${what} are in ${holding.length} files, not one: ${holding.join(', ')}`);
  }
  return `/_next/static/chunks/${holding[0]}`;
}

const files = readdirSync(OUT_DIR, { recursive: true })
  .map(String)
  .filter((file) => /\.(html|txt)$/.test(file));
for (const language of LANGUAGES) {
  // What src/lib/i18n/thai.ts holds, and nothing else does.
  const site = fileWith(`matpilot-words-file:${language}`, `The ${language} words`);
  // The fingerprint a level's words carry (src/lib/learn/texts/index.ts).
  const unit = readFileSync(`src/lib/learn/texts/${language}/moves.json`, 'utf8');
  const { from } = JSON.parse(unit)['moves-1'];
  const levels = fileWith(from, `The levels' ${language} words`);
  const place = `%words:${language}%`;
  const pages = { site: 0, learn: 0 };
  for (const file of files) {
    const path = join(OUT_DIR, file);
    const text = readFileSync(path, 'utf8');
    if (!text.includes(place)) {
      if (file.endsWith('.html')) throw new Error(`${path} has no place for the ${language} words`);
      continue;
    }
    const learn = /^learn[./\\]/.test(file);
    writeFileSync(path, text.replaceAll(place, learn ? `${site} ${levels}` : site));
    if (file.endsWith('.html')) pages[learn ? 'learn' : 'site'] += 1;
  }
  console.log(
    `Words in ${language}: ${site}, named in ${pages.site + pages.learn} pages, ` +
      `and the levels' ${levels}, in the ${pages.learn} of Learn.`,
  );
}
