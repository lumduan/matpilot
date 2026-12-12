# ADR 0029: The site in English and Thai

- Status: **Accepted** 2026-12-12 for D1, D2, D4 and D5, the maintainer's requirements in their own
  words (below). **D3, how "from Thailand" is told, is to be confirmed by the maintainer**: what
  they asked for (the visitor's location) needs a server or another site, which this site cannot
  have, so it is done in the browser instead, as described.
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

### D4 One address for both languages; the words change in the page

The pages keep their addresses (no `/th/…` copies). The site is built in English as today; in
the browser, the page's words come from the chosen language's table. A Thai visitor may see the
English words for a moment while the page starts. Separate Thai addresses (for search engines)
can come later, if wanted, without changing the tables.

### D5 In steps, the parts children use first

| Step | What is in Thai                                                                                                                                                                                                                                                                                | When         |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 1    | The language button; the top bar; the home page's own words; the Learn map, its 18 units' names and the words on its pictures; a Learn level's kind, buttons, and its Success and Try again sign                                                                                               | 2026-12-12   |
| 2a   | The 180 levels' own words: titles, stories, goals, hints, the mats' versions' names, predict questions and real-robot steps (`src/lib/learn/texts/`); the hint buttons, the Next link, the predict result, Set it up for real, Make your own version, the 3D view's hint; the unit certificate | 2026-12-12   |
| 2b   | What a run's check says: its goals, why a run stopped, its notes, the score and the time (`src/lib/learn/said.ts`, the `check.*` words); the names of the mats' things in those sentences (`texts/th-labels.json`); the result card's words                                                    | 2026-12-12   |
| 2c   | The ruler's words, the step bar (Step by step), and how a run ended at its last step                                                                                                                                                                                                           | 2026-12-12   |
| 2d   | The rest of a Learn level's page: the Set it up sheet, the run's timeline, tooltips; the pages for made levels                                                                                                                                                                                 | next         |
| 3    | The blocks' words (Blockly's own messages and MatPilot's blocks)                                                                                                                                                                                                                               | after step 2 |
| 4    | Blocks, Robots and Mats pages; the Docs                                                                                                                                                                                                                                                        | after step 3 |

Until its step, a part stays in English in Thai mode. Step 2a's Thai was drafted by Claude in
four parts against one glossary (docs/translation/thai.md), checked by a script (every number,
every quoted block, as many hints, versions and steps as the English) and by `texts.test.ts`. Translations are checked by a Thai reader
(the maintainer) before each step is called done.

## How it is built

- `src/lib/i18n/`: the languages and their names, the automatic choice (`chooseLocale`, pure and
  tested), and the words: `en.ts` is the source, and `th.ts` must have every one of its keys (the
  type checker refuses a missing one).
- `src/hooks/useLocale.ts`: the chosen language for React, kept in the browser, and
  `<html lang>` set to it.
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
- [docs/translation/thai.md](../translation/thai.md): the words the Thai uses everywhere, and
  the rules (the blocks' words stay English until step 3).

## Consequences

- Every new string in a translated part goes in both tables. The type checker and a test say so.
- Thai text is product content, as candy-closet's is: the code, comments and docs stay English.
- The page may show English for a moment before Thai on a slow start (D4).
- The location rule is an approximation (D3) until the maintainer chooses otherwise.
