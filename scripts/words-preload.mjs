// Runs after `next build`: writes into every page's head script the name of the file that holds the
// site's words in each language other than English (src/lib/i18n/first-paint.ts, `wordsFile`), so a
// visitor who will see that language asks for it at once, beside the page's scripts. Without it the
// file is asked for only once the scripts run: on a slow phone the Blocks page's Thai came a second
// later. The build gives the file a name of its own each time, so it can only be written afterwards.
//
// And in the pages built in such a language (`/th/…`, ADR 0048), `<html lang>`: the root layout is
// one for the whole site and cannot know which page it is drawn for. The head script reads there
// what language the page is built in.
//
// Not the Learn levels' own words, which are more: asked for at once as well, they kept the page's
// scripts waiting, and the level's Thai came later (measured 2026-12-28).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';

const OUT_DIR = 'out';
const CHUNKS = join(OUT_DIR, '_next', 'static', 'chunks');
const LANGUAGES = ['th', 'es'];

const files = readdirSync(OUT_DIR, { recursive: true })
  .map(String)
  .filter((file) => /\.(html|txt)$/.test(file));
for (const language of LANGUAGES) {
  // What src/lib/i18n/thai.ts (or spanish.ts) holds, and nothing else does.
  const mark = `matpilot-words-file:${language}`;
  const holding = readdirSync(CHUNKS).filter(
    (file) => file.endsWith('.js') && readFileSync(join(CHUNKS, file), 'utf8').includes(mark),
  );
  if (holding.length !== 1) {
    throw new Error(`The ${language} words are in ${holding.length} files, not one: ${holding}`);
  }
  const place = `%words:${language}%`;
  let pages = 0;
  let own = 0;
  for (const file of files) {
    const path = join(OUT_DIR, file);
    let text = readFileSync(path, 'utf8');
    if (
      file === `${language}.html` ||
      (file.startsWith(`${language}${sep}`) && file.endsWith('.html'))
    ) {
      if (!text.includes('<html lang="en">')) throw new Error(`${path} has no <html lang="en">`);
      text = text.replace('<html lang="en">', `<html lang="${language}">`);
      own += 1;
    }
    if (!text.includes(place)) {
      if (file.endsWith('.html')) throw new Error(`${path} has no place for the ${language} words`);
      continue;
    }
    writeFileSync(path, text.replaceAll(place, `/_next/static/chunks/${holding[0]}`));
    if (file.endsWith('.html')) pages += 1;
  }
  console.log(`Words in ${language}: ${holding[0]}, named in ${pages} pages; ${own} built in it.`);
}
