# ADR 0029: The site in English and Thai

- Status: **Accepted** 2026-12-12 for D1, D2, D4 and D5, the maintainer's requirements in their own
  words (below). **D3, how "from Thailand" is told, is to be confirmed by the maintainer**: what
  they asked for (the visitor's location) needs a server or another site, which this site cannot
  have, so it is done in the browser instead, as described. **D4 amended 2026-12-15**: a Thai
  visitor no longer sees the English first (U7 of the review of 2026-12-14; see D4).
  ➡️ **D3 decided 2026-12-21 (delegated by the maintainer): as built** (see D3).
  - ➡️ **Built:** D5's steps 1 to 4 on 2026-12-12 and 2026-12-13 (PRs #226 to #229, #232 to
    #234, #236, #237, #239, #240); the blocks start in English since 2026-12-14 (#241, "The
    blocks start in English" below); D4 as amended in #245.
- Date: 2026-12-12
- Builds on:
  - the hard constraints in `CLAUDE.md`: browser-only, static export, no request to another
    origin at run time (the CSP in `src/lib/csp.ts`);
  - [ADR 0022](0022-learn-course.md): the Learn course, which children use most;
  - [ADR 0024](0024-offline-app.md): MatPilot installed as an app (the same pages, the same bar).

## Context

The maintainer, 2026-12-12: "เรื่องภาษาใน matpilot.org ต้องการให้ผู้ใช้เลือกได้ โดยเริ่มจาก อังกฤษ และ ไทย
ก่อน ในระยะแรก (ภาษาอื่นๆ ค่อยเพิ่มเข้ามาทีหลัง) โดยมีปุ่มให้เลือกภาษาบนหน้าเว็บ หรือ app ตรงมุมบนขวา แต่จะ
detect อัตโนมัติ ตาม location ผู้ใช้งาน ถ้าเข้าจาก ประเทศไทยก็จะเป็นภาษาไทย นอกนั้นเป็นอังกฤษทั้งหมด
เพราะผมสร้างขึ้นมาให้ใช้ได้ทั่วโลก เน้นภาษาอังกฤษเป็นหลักก่อน"

In short:

- the person chooses the language, English or Thai to start with, others later;
- a button at the top right of the site or the app;
- chosen by itself at first: Thai from Thailand, English everywhere else;
- English first, because MatPilot is made for the whole world.

Everything the site says is in English today, in the code: about 1,000 strings in the pages and
components, 180 Learn levels (a story, a goal and three hints each), the blocks' words, and the
Docs.

## Decisions

### D1 Languages: English and Thai, English first

English stays the language of the code and the default. Thai is the first other language; a
language is added by adding its words, nothing else.

### D2 The language button, top right

A button at the right end of every page's top bar (the same bar in the app) shows the language
("EN" / "ไทย") and opens a short list of the languages, each in its own words. A choice is kept
in this browser (`localStorage`, `matpilot.locale.v1`) and wins over the automatic choice from
then on.

> **Amendment 2027-01-02, a flag and letters** (the maintainer's ask: easier to understand and better to look at). The
> button shows the language's flag and its letters ("EN", "TH", "ES") in the place of a globe, and each name in the list
> has its flag before it (`src/components/LanguageFlag.tsx`, drawn here: Windows has no flags in its emoji font). A flag
> is a country's, and a language is spoken in many, so it never stands alone. English has the United Kingdom's; Spanish
> has Mexico's, as its words are written for Latin America ([ADR 0061](0061-spanish.md) D1). The button stays as wide as
> it was: 4 px more cost some bars a row on a phone.

### D3 The automatic choice: in the browser (to be confirmed)

Asked for: Thai when the visitor is in Thailand, by location. A static site cannot know where a
visitor is: that needs the visitor's internet address looked up by a server (MatPilot has none)
or by another site (which the CSP forbids, and which would tell that site who visits). Asking the
browser for the location (the Geolocation API) shows a permission prompt to every visitor and is
far more than a language needs.

So the browser's own settings stand in for the location, with nothing sent anywhere:

- **Thai** when the device's time zone is Thailand's (`Asia/Bangkok`, from
  `Intl.DateTimeFormat().resolvedOptions().timeZone`), or its first language is Thai
  (`navigator.languages`);
- **English** otherwise;
- a choice made with the button always wins.

(Laos and Cambodia share Thailand's time zone in some systems, but report their own name on
most; a visitor there who gets Thai can change it once.)

An alternative, for the maintainer to choose instead: Cloudflare, in front of matpilot.org, knows
each visitor's country and can pass it to the page (the `CF-IPCountry` request header, which the
preview's web server would turn into a cookie). That is the real location, but it works only on
this host: the static export would no longer behave the same on any other host.

**Decided 2026-12-21 (delegated by the maintainer):** D3 stays as built: Thai when the device keeps
`Asia/Bangkok` time or puts Thai first among its languages, else English, and the language button's
choice always wins (`chooseLocale` in `src/lib/i18n/locales.ts`, tested in `locales.test.ts`) —
it needs no server, no other origin and no prompt, and behaves the same on every static host,
while the `CF-IPCountry` alternative would tie the site to Cloudflare and need a header-to-cookie
step that Pages' static files do not have.

### D4 One address for both languages; the words change in the page

The pages keep their addresses (no `/th/…` copies). The site is built in English as today; in
the browser, the page's words come from the chosen language's table. A Thai visitor may see the
English words for a moment while the page starts. Separate Thai addresses (for search engines)
can come later, if wanted, without changing the tables.

> ➡️ **Proposed 2026-12-29: Thai addresses for the pages a parent or a teacher looks for**, `/th`,
> `/th/learn`, the projects and five Docs pages, built in Thai from the same tables:
> [ADR 0048](0048-thai-addresses.md). The addresses here stay as they are.

> ➡️ **Amended 2026-12-15: a Thai visitor no longer sees the English first** (U7 of the review
> of 2026-12-14, which the maintainer asked to be done that night: "คนไทยเห็นภาษาอังกฤษก่อน 4.7
> วินาที บนเครื่องช้า แล้วทั้งหน้าค่อยเปลี่ยนเป็นไทย", a Thai visitor saw English for 4.7 s on a
> slow machine, then the whole page changed to Thai). The "moment" above was seconds on a school
> laptop. The addresses stay as they are; what changed:
>
> - A second script in `<head>`, beside the theme's, decides the language before the page is
>   first drawn, by `chooseLocale`'s rule (`LOCALE_BOOT_SCRIPT` in `src/lib/i18n/first-paint.ts`;
>   its test runs it against `chooseLocale` for 245 devices). For Thai it sets `<html lang="th">`
>   and `data-words-wait` on `<html>`, under which the page's letters are drawn transparent
>   (`src/app/globals.css`); the frame (colours, borders, pictures, icons) is drawn as usual.
> - The words appear when the page has drawn them in Thai: `PageLanguage` in the root layout
>   (`usePageLanguage`), and the parts that load their Thai later hold them back until they have
>   (a Learn level's own words, `useLevelTexts`, which also starts loading them with the page's
>   scripts; a Docs page's Thai twin, `DocsMain`; `useHoldWords`, `useHoldWordsUntil`).
> - A page that has not started after 3 s shows its words anyway, in English, as before.
>   ➡️ Amended 2026-12-28: one that has started by then gets 3 s more for its Thai. On a slow phone
>   the Learn map's Thai came a second after its scripts, 0.8 s too late for the limit, and English
>   showed in between (`pageStarted`).
> - English visitors see no change: the script sets nothing for them. Without JavaScript nothing
>   is hidden, because only the script hides.
> - The pages start sooner too: the Learn map, the Mats and Blocks pages and the Learn levels no
>   longer load Blockly before anything is pressed, and the Blocks and Mats pages no longer load
>   the course (the review's P2; `src/lib/blocks/names.ts`, `src/lib/learn/from-learn.ts`,
>   `src/app/page-imports.test.ts`).
>
> Measured on 2026-12-15 with the CPU slowed 4x, six fresh loads of each page before and after,
> by `scripts/e2e/language.py` with `--first-view`: the Learn map showed English for up to 3.4 s,
> then Thai at 3.0 s (the median); now it shows no English, and Thai at 1.9 s. A level (1-1):
> English for up to 2.0 s, Thai at 1.9 s; now Thai at 1.3 s. The home page: English for up to
> 1.2 s, Thai at 1.0 s; now Thai at 0.8 s. A Docs page: English for up to 1.0 s, Thai at 1.2 s;
> now Thai at 1.4 s, with no English (the Docs gain nothing from P2). The Thai addresses (`/th/…`)
> remain an option for search engines.

### D5 In steps, the parts children use first

| Step | What is in Thai                                                                                                                                                                                                                                                                                | When       |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1    | The language button; the top bar; the home page's own words; the Learn map, its 18 units' names and the words on its pictures; a Learn level's kind, buttons, and its Success and Try again sign                                                                                               | 2026-12-12 |
| 2a   | The 180 levels' own words: titles, stories, goals, hints, the mats' versions' names, predict questions and real-robot steps (`src/lib/learn/texts/`); the hint buttons, the Next link, the predict result, Set it up for real, Make your own version, the 3D view's hint; the unit certificate | 2026-12-12 |
| 2b   | What a run's check says: its goals, why a run stopped, its notes, the score and the time (`src/lib/learn/said.ts`, the `check.*` words); the names of the mats' things in those sentences (`texts/th-labels.json`); the result card's words                                                    | 2026-12-12 |
| 2c   | The ruler's words, the step bar (Step by step), and how a run ended at its last step                                                                                                                                                                                                           | 2026-12-12 |
| 2d   | The rest of a Learn level's page: the Set it up sheet, the run's timeline, tooltips; the pages for made levels and the level maker; the site footer                                                                                                                                            | 2026-12-13 |
| 3    | The blocks' words (Blockly's own messages and MatPilot's blocks)                                                                                                                                                                                                                               | 2026-12-13 |
| 4    | Blocks, Robots and Mats pages; the Docs; the hub, the offline copy, the Program page and the hardware test                                                                                                                                                                                     | 2026-12-13 |

Until its step, a part stays in English in Thai mode. Step 2a's Thai was drafted by Claude in
four parts against one glossary (docs/translation/thai.md), checked by a script (every number,
every quoted block, as many hints, versions and steps as the English) and by `texts.test.ts`. Translations are checked by a Thai reader
(the maintainer) before each step is called done.

**Steps 2d and 4, built 2026-12-13** (before step 3, in five parts at once: #232, #233, #234,
#236, #237; one word per idea settled afterwards, docs/translation/thai.md "Settled on
2026-12-13"). Thai now:

- 2d: a Learn level's page (Set it up for real, Step by step's notes, the run's timeline, the
  tooltips, the Python view's buttons), a recorded controller and Record my own drive, Your levels
  on the map, a made level played, the level maker, the site footer and the trademark notice;
- 4: the Blocks page (its bar, tabs, notices, Python view, Save and Load for every kind of file,
  GitHub's settings and errors, the AI helper and its errors, the controller pane), the Robots page
  (the form, the rules checks, Measure on the floor, the measuring help, the LEGO model dialog), the
  Mats page (its tabs, tools, areas, the Path tab, the Run tab, measuring a line), the hub (connect,
  status, monitor, plotter, live values, Bluetooth and USB errors), the offline copy and install,
  the Program and Monitor page, the hardware test, the 404 page, Undo and Redo, and the ten Docs
  pages with the Docs' menu and search.

**Step 3, built 2026-12-13:** the blocks' own words (see "The blocks' words (step 3)" below):
every block, its menus and pictures' words and tooltips, Blockly's own blocks and menus, the
toolbox's categories, labels and search, the pickers that open from the blocks, what the generator
says a program has to fix, the Python editor's help, a level's "use this block" goals, the level
maker's list of blocks, and the blocks' names in Every block; the Thai texts quote the blocks in
their Thai words ([docs/translation/thai-blocks.md](../translation/thai-blocks.md)).

> ➡️ **Amended 2026-12-14 (the maintainer's ask): in Thai the blocks START IN ENGLISH, as
> before step 3, and a "แปลเป็นไทย" (Translate into Thai) button beside them shows their words
> in Thai.** English shows no button. The step 3 above is unchanged and is what the button shows;
> see "The blocks start in English (2026-12-14)" below. In the maintainer's words: "block code
> เริ่มต้นเป็นภาษาอังกฤษ เหมือนเดิม แต่ทำปุ่ม แปลเป็นไทย ในหน้า block ให้เห็นเด่นชัด แต่ไม่ต้องใหญ่มากนะ
> เมื่อผู้ใช้งาน เลือก web ui ภาษาไทย แต่ถ้าเลือกเป็นภาษาอังกฤษก็จะไม่แสดงปุ่มนี้" (the blocks start
> in English as before; a Translate into Thai button on the Blocks page, easy to see but not big,
> when the site is in Thai; none in English).

Still English in Thai mode, and why (the full list is in thai.md, "Not yet the same everywhere"):
the detail of a damaged level file; what the browser, the hub, MicroPython or GitHub say; the hardware test's report, written for
`docs/compatibility.md`; page metadata (D4; ➡️ in Thai at the Thai addresses of [ADR 0048](0048-thai-addresses.md), proposed); and the Docs' screenshots, which
show the English site. (➡️ The path list, the path plan's notes, the ruler, the LEGO model's notes
and axle check, the balance text, a run's review, `useMatRun`'s messages and the Python editor's
problems were on this list; they are Thai since 2026-12-28 at the latest. How: thai.md.)

## How it is built

- `src/lib/i18n/`: the languages and their names, the automatic choice (`chooseLocale`, pure and
  tested), and the words: `en.ts` is the source, and `th.ts` must have every one of its keys (the
  type checker refuses a missing one).
- `src/hooks/useLocale.ts`: the chosen language for React, kept in the browser, and
  `<html lang>` set to it (`usePageLanguage`, once, in the root layout). `currentLocale`
  (`src/lib/i18n/store.ts`) works the language out once and keeps it until the button or another
  tab changes it (the review of 2026-12-14, P3).
- `src/lib/i18n/tables.ts` (2026-12-28): only English is in every page's scripts. Another
  language's words are one file (`thai.ts`: `th.ts`, `th-english-blocks.ts` and the quotes of
  blocks), loaded as soon as the page's scripts run for a visitor who will see that language, and
  when the language button chooses it. `shownLocale` (`store.ts`) stays English until they are in,
  and everything on the page follows it, through `useLocale`. Before, both tables were on every
  page: 72 KB of Thai, a fifth of the home page's scripts, for a reader of English.
  - A visitor who will see Thai asks for that file at once: the head script (D4) knows the
    language before anything else, and `scripts/words-preload.mjs` writes the file's name into it
    after the build. Asked for only when the page's scripts ran, it came a second later on the
    Blocks page of a slow phone. The levels' own Thai is not asked for so early: it kept the Learn
    page's scripts waiting.
  - So a word is said when it is needed, never while a module loads: a table made then would keep
    the English. `src/app/page-imports.test.ts` keeps the Thai out of every page's own scripts.
  - Words that cannot be loaded (no internet and no copy on this device) leave the page in
    English; pressing the language button again tries again.
  - The unit tests have every language's words in from the start (`test-words.ts`).
- `src/lib/i18n/first-paint.ts`: a Thai visitor's first view, with no English first (D4 as
  amended 2026-12-15).
- `src/components/LanguageMenu.tsx`: the button and its list.
- A test keeps the two tables' keys equal and their `{…}` slots the same.
- `src/lib/learn/texts/`: the levels' own words in another language (step 2a), one JSON file per
  unit and language (`th/<unit>.json`), loaded only when that language is shown
  (`useLevelTexts`). Each level records `from`, a fingerprint of the English it was translated
  from: `texts.test.ts` fails, naming the level, when its English changes, until the translation
  is brought up to date. A level a table lacks (a made level, ADR 0023) keeps its own words.
- `src/lib/learn/said.ts` (step 2b): what a run's check says is a key of the word tables with its
  slots (`Said`), so the page says it in the language shown. The check keeps the English as
  `message` (`say` in English), which its tests read. A thing on the mat is named from the
  language's table of the mats' things (`texts/th-labels.json`, by English name; a made level's
  own names stay as written); the mats' pictures stay as drawn, as the colour sensor reads them.
  ➡️ Since 2026-12-29: [the names on the mat too](#the-names-on-the-mat-2026-12-29).
- `src/lib/i18n/phrase.ts` (step 4): a `Phrase` is a key of the word tables with its slots, and a
  slot may be another phrase or a list of them. Framework-agnostic code builds its words from the
  tables and returns both the English string it always returned (`message`, `title`, `detail`,
  …), which tests and logs read, and the phrase for the page (`sayPhrase(words, phrase)`).
- **A `Said` in `src/lib/` modules** (steps 2d and 4), as in `src/lib/learn/said.ts`: a message is
  kept as a key plus slots beside its English `message`. `GitHubError` and `AiError` carry one
  (`said`), as do a refused file or tab name (`Refusal`, `src/lib/blocks/program-file.ts`), robot
  and mat file errors, `MatError`, the rules checks (`RobotCheck.label`, `detail`), calibration
  results, a made level's goals and problems (`src/lib/learn/own-level.ts`) and the run's timeline
  (`src/lib/sim/timeline.ts`). The page says it in the language shown, so changing the language
  changes a message already on screen: `src/hooks/useSaid.ts` (and `sayIn` in
  `src/components/blocks/describe.ts`).
- **The Docs in Thai** (step 4), on the same addresses: the docs layout wraps the page in
  `DocsMain`, which swaps the English page for its Thai twin in `src/components/docs/th/<page>.tsx`
  when Thai is shown (loaded only then). A twin keeps the English's heading ids, pictures, marks and
  links. Its first line, `// from: <English file> <fingerprint>`, records the English it was
  translated from: `th/th.test.ts` (➡️ `twins.test.ts` since 2027-01-02, for Spanish too) fails, naming the file, when that English changes, and checks
  the ids, pictures, marks and links. `ByLocale` switches the Docs' parts the home page shares.
  Every block's prose is `th/every-block.json`, one entry per category, look-alike and block, each
  with the fingerprint of its English (`th/every-block.test.ts` also keeps every “…” quote of the
  English).
- **The Docs' search in Thai**, without a server: the served pages are English, so in Thai
  `useDocsSearch` draws each Thai twin in a detached element (`src/components/docs/ThaiSearch.tsx`; ➡️ `OwnSearch.tsx` since 2027-01-02)
  and reads its sections. `src/lib/docs/search.ts` matches a Thai word anywhere inside a word, as
  Thai has no spaces between words, and keeps Thai's vowel and tone marks inside their words.
- [docs/translation/thai.md](../translation/thai.md): the words the Thai uses everywhere, the
  buttons by their Thai labels, the rules (the blocks' words: thai-blocks.md), and what
  is not yet the same everywhere.

### The blocks' words (step 3)

➡️ Since 2026-12-14 the blocks show these words only after "แปลเป็นไทย" is pressed; until then
they are English in every language. See "The blocks start in English (2026-12-14)" below.

The blocks are defined once, in English, in their definitions, as before; the English is the
source and English mode is exactly what it was. Another language is a table from each English
text to its words (`src/lib/blocks/texts/th.json`, by the English it translates, as gettext
does), applied when a block is made:

- `src/lib/blocks/language.ts` (no Blockly, so the Docs read it too): the blocks' language for
  the page, `blockText(english, slots)` for a label, tooltip, picker or message made in code, and
  `localizeBlockJson` for a JSON block: its messages, tooltip, dropdown labels and pictures'
  words. `src/lib/blocks/define.ts` defines each JSON block so that its `init` reads the
  definition in the language set at that moment, instead of Blockly's `defineBlocksWithJsonArray`.
- Blockly's own blocks and menus ("if", "repeat", Undo, Delete) take Blockly's own Thai
  (`blockly/msg/th`, bundled), with the table's `blockly` messages on top where MatPilot's words
  differ or Blockly's are wrong (`VARIABLES_SET` said "until"), and where a value must not change:
  a new variable is still called `item`.
- Only what is shown changes. Block types, field values, dropdown values, variable names, saved
  programs and the Python are the same in both languages: a program saved in Thai opens in English
  unchanged, and the other way round.
- A language is loaded when it is shown (`loadBlockLanguage`, its table and Blockly's messages in
  their own chunk) and applied before the editor makes blocks (`applyBlockLanguage`). When the
  language changes, the editor makes every tab's blocks again from what the tab saves, in place
  (`setLanguage`): the same program, ids and variables, so each tab keeps its Undo history, scroll
  and zoom, and the toolbox is drawn again in the new words.
- The rejected alternative, `%{BKY_…}` keys in every definition, would have moved every block's
  English out of its definition into a table of keys, and changed every test that reads it.
- Tests: every English text has its Thai and the same `%1` slots; every block made in Thai shows
  no English but names, port letters and units; a program saved in Thai is the same program, with
  the same Python, in English; making the blocks again keeps every block. The words themselves are
  listed in [docs/translation/thai-blocks.md](../translation/thai-blocks.md).

### The blocks start in English (2026-12-14)

The maintainer's amendment to step 3 (above): the blocks' words are English in every language
until the button beside them translates them.

- **The choice:** `src/lib/i18n/block-words.ts`, kept in this browser (`matpilot.blockWords.v1`,
  `translated` or nothing), the same in every tab, English until chosen. The blocks speak
  `blockLocaleFor(locale, translated)`: the language shown when translated, else English. English
  pages never translate (there is nothing to).
- **The button:** `src/components/BlockWordsButton.tsx`, only in a language other than English:
  "แปลเป็นไทย", small, in the accent colour, with a 文A picture; once pressed, "กลับเป็นภาษาอังกฤษ",
  plain. It sits beside the tabs on the Blocks page, before the program's robot (on a phone the
  two go on a line above the tabs when they do not fit beside them, `.block-tabs-row`), and at the
  end of a Learn level's buttons (the level page, a made level, the maker's Try it). The choice
  holds on every page with blocks.
- **Everything that names a block follows the choice**, so a hint never quotes a block the child
  cannot see:
  - the editors (`useBlocksEditor`, `useLevelEditor`, through `src/hooks/useBlockLanguage.ts`)
    and the maker's list of blocks (`useBlockWords`): the blocks themselves, in place, as a change
    of language did before;
  - the site's words (`translate` in `src/lib/i18n/words.ts`, so every `Said` and every
    `useWords` text too) and the Learn levels' words (`useLevelTexts`): each quoted Thai block
    (“…”) is shown as the English block reads, from `src/lib/blocks/texts/th-quotes.json` (306
    quotes on 2026-12-14, ➡️ more since: `quotes.test.ts` holds it to the texts; made from the
    quotes step 3 changed, with the English they had before it), by
    `src/lib/i18n/block-quotes.ts`; the four Thai sentences that name a category of blocks outside
    a quote have their English-blocks wording in `src/lib/i18n/th-english-blocks.ts`;
  - the Docs' Thai pages and Every block (their quotes, bold block names and the blocks' chips);
  - the block search: with English blocks on a Thai page it still finds a block by its Thai words
    and Thai search words (`setPageTexts` in `src/lib/blocks/language.ts`; `setSearchOnlyTexts` until 2026-12-29).
- **Tests:** `src/lib/blocks/texts/quotes.test.ts` fails when a Thai text quotes a block the
  table lacks, when an entry's English names no English block, or when no text quotes an entry;
  `src/lib/i18n/block-words.test.ts` covers the choice and the quotes; the search test finds a
  block by its Thai words with English blocks.
- **Why not one setting with the language?** The maintainer wants Thai pages with English
  blocks by default: the blocks' English matches Pybricks, the Python and competition material,
  and a child can still see the Thai when it helps.

### Thai in the blocks' small text (2026-12-21)

The maintainer's report from a phone, level 14-6's warning in Thai: its lines ran into each
other (the marks on "สั่ง" hidden by the line above), "ถูกใช้" read as "ถูภ" in Blockly's bold,
and "ใน สอง ช่อง" had spaces round the number word.

- **The cause, in Blockly 13's `TextBubble`** (the warning mark's bubble): each line of the note
  is an SVG `<text>`, the first with its baseline 1em from the top and each next one 1em lower
  (`createTextFragments`), and the bubble is sized to the box of the lines (`updateBubbleSize`).
  One em is less than a line of type is tall. Thai type reaches about 1.06em above the baseline
  (a tone mark on an upper vowel) and 0.45em below it (Noto Sans Thai), so 1em apart its lines
  overlapped by half an em; Latin letters overlapped a little too. The bubble's text is
  `.blocklyText`, which the Zelos renderer draws bold.
- **The lines:** `src/lib/blocks/bubble-text.ts` wraps `createTextFragments`. Each line is
  measured once Blockly makes it, and the lines are set the same distance apart: at least
  1.5 times the type's size (WCAG 1.4.12), 1.7 times with Thai in the note (Safari measures a
  line by the page's font, not the Thai font it falls back to), and never less than the tallest
  line's type plus 0.2em. The first line's type starts at the top, so Blockly sizes the bubble
  from the moved lines as before. It is the same rule in English, whose lines are about 1.6em
  apart now (they touched before). `bubble-text.test.ts` fails when a Blockly upgrade renames
  what it wraps.
- **The weight:** a warning's bubble is in a normal weight when the blocks are Thai
  (`src/app/globals.css`, `:lang(th)`). The editor puts the blocks' language on the element that
  holds them (`lang`, `src/lib/blocks/editor.ts`), so English blocks on a Thai page, and their
  bubble, keep Blockly's bold; screen readers also read the blocks in their own language.
  ➡️ Since 2026-12-29 the bubble's note is in the page's language, and so is its weight:
  "What is wrong, in the page's language" below.
- **The number word:** "two places" is a sentence of its own in `src/lib/blocks/tasks.ts`, not
  "two" in the `{count}` slot, so Thai writes ในสองช่อง, and ใน 3 ช่อง for a digit
  ([docs/translation/thai.md](../translation/thai.md)).
- **Checked and left as they are** (headless Chromium, Noto Sans Thai, phone 390 x 844 and
  laptop 1366 x 768): the blocks' labels and the toolbox's blocks (bold, one line each, letters
  apart at the editor's sizes; their weight is the renderer's, which also measures each block,
  so changing it would change every block's size), the flyout's labels, a field and its editor
  (one line, nothing cut off), the categories, the dropdowns and the block menu (HTML, normal
  weight), the help card (HTML, normal weight, 1.45 line height) and the comment bubble (a
  textarea, normal weight, the font's own line height).
- **Check:** `scripts/e2e/block_bubble_lines.py` (level 14-6's bubble, Thai and English blocks,
  phone and laptop: the lines clear of each other and inside the bubble, the weight, ในสองช่อง).

### The names on the mat (2026-12-29)

A Thai child's goal says “ขับเข้าไปในบ้านสีเขียว”, the page answers “หุ่นหยุดห่างจากบ้านสีเขียว 50 มม.”, and
the mat said “Green house”. Found while the clip about the Learn page was made. The mat now says the
name the sentences say, from the same table (`texts/th-labels.json`): in the 3D view, on a flag as it
fades, in Watch how to pass, and on the picture to print for the real mat.

- **The sensors see no difference.** Step 2b left the picture alone “as the colour sensor reads it”. It
  does not: every run reads `scenePixels` (`src/lib/learn/scene.ts`), the shapes with no names, and the
  names are written on the picture after (`scene-picture.ts`).
- **The mat is drawn once.** It waits for the names (`useMatNames`), which come with the page's other
  Thai words, so no English name is seen first.
- **A longer name is written smaller**, down to 0.7 of its size, and only then narrower.
- **As they were:** English; a name the table lacks (a made level's own), which stays as it was typed;
  the level maker, which shows what the child types; the map's small pictures of the levels
  (`public/learn-thumbs/`) and the lesson clips, which are of the English site.

### What is wrong, in the page's language (2026-12-29)

When the blocks began to start in English, what the generator says about the program went with
them: `blockText` speaks the blocks' language, and it said the problems too. So a child on the
Thai site read "“turn right 90°” is not attached to “when the program starts”, so it does not
run." under a Thai heading, and "Port A is empty, but …" in the yellow box that stops Run: the
two boxes that say what to do next. It was seen while the how-to clip of the Blocks page was made.
The reason above, that a hint must never quote a block the child cannot see, asks only for the
**quotes** to follow the blocks.

- **A sentence about the program is in the page's language, and each block it quotes reads as the
  blocks do:** “repeat forever” ไม่ได้ต่ออยู่กับ “when the program starts” จึงไม่ทำงาน. So the
  site's own words and the levels' have been since 2026-12-14.
- **`sentenceText`** (`src/lib/blocks/language.ts`) says them: the program's problems and
  warnings, blocks that do not run, what the hub lacks, and the Python editor's problems and help.
  `blockText` stays for what is on a block, in the toolbox or in a block's menu. While the blocks
  are English, the page's words are given by `usePageTexts` (`src/hooks/`), for both editors; the
  editor says what is wrong again when they come (`sayAgain`).
- **The quotes** come from `th-quotes.json` as everywhere (16 more). `sentences.test.ts` reads
  every such sentence in the code and fails when one would quote a block in Thai beside English
  blocks.
- **A warning's bubble** says the same sentence, so its weight follows the page's language now
  (`:root:lang(th)`), not the blocks' ("Thai in the blocks' small text" above).
- **Left as it is:** Blockly's own questions (a new variable's name) and the messages in the same
  small windows, which are in the blocks' language with the menus they open from.

## Consequences

- Every new string in a translated part goes in both tables. The type checker and a test say so.
- Thai text is product content, as candy-closet's is: the code, comments and docs stay English.
- The page may show English for a moment before Thai on a slow start (D4). ➡️ Superseded
  2026-12-15 (D4 as amended): a Thai visitor sees the page's frame without words until the Thai
  is drawn; English shows only if the page has not started after 3 s, or its Thai has not come
  3 s after that.
- The location rule is an approximation (D3) until the maintainer chooses otherwise.
  ➡️ Kept as the rule on 2026-12-21 (D3, decided as built).
- Since 2026-12-14 every Thai text that quotes a block needs that quote's English in
  `src/lib/blocks/texts/th-quotes.json` (a test names any that lacks it), and a Thai sentence
  that names a block outside a quote needs its English-blocks wording in
  `src/lib/i18n/th-english-blocks.ts`.
