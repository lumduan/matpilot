# ADR 0061: The site in Spanish

- Status: **Accepted** 2027-01-01, and its steps 1 and 2 on 2027-01-02. The maintainer chose the language and asked for the work to start: "ไม่รู้จักเจ้าของภาษา
  หา asr ก่อน และเริ่มทำได้" (they know no native speaker; find the open speech recognisers first; start).
  The same evening they saw the plan and agreed to the order of the languages (D7) and to the footer's line (D4); D3's
  steps were in that plan. On 2027-01-02 they tried step 1 and said "ใช้ได้" (it is good), and it went to the dev
  site; the same day they tried step 2, the guide and its addresses, and said the same. Each step goes to matpilot.org
  only on their word for it. **The first half of step 3, the captions, is Proposed 2027-01-02** ("Step 3, the
  captions").
- Date: 2027-01-01
- Builds on [ADR 0029](0029-languages.md) (English and Thai), [ADR 0048](0048-thai-addresses.md) (addresses in a
  language), [ADR 0030](0030-lesson-videos.md) (the clips).

## Context

More languages were always the maintainer's plan: MatPilot is free so that children with few chances get one. They asked
which language reaches many children who want to learn, and leaned to Spanish, spoken in Latin America and in Spain.

The research of 2027-01-01 compared eleven languages by children, internet, need, what is there already and the work.
Spanish came third after English and Thai: 74.4 million children of 5 to 14 (World Bank projections, 2025), 60.6 million
of them online by their countries' rates, one script with ours, and the strongest sign of wish: 101 of the 582 teams
listed at the World Robot Olympiad's final of 2025 came from 14 Spanish-speaking countries. Against it: there is more
block coding in Spanish already than in Arabic or Indonesian, the next two.

## Decisions

### D1 Spanish as written for Latin America

One Spanish, not one for each country: the words a child in Mexico, Guatemala or Peru reads without stopping, with tú.
Nine of ten of the children counted live there, and the need is greater there than in Spain. The language's code is `es`:
a child in Spain reads it too. [docs/translation/spanish.md](../translation/spanish.md) has the rules and the words.

### D2 Shown by itself where the browser's first language is Spanish

As D3 of ADR 0029, with nothing sent anywhere: `es`, `es-MX`, `es-419` and the rest. Not by the time zone, as Thailand's
is: Spanish-speaking countries share theirs with others. The language button's choice always wins.

### D3 In steps

| Step | In Spanish                                                                                |
| ---- | ----------------------------------------------------------------------------------------- |
| 1    | Every page's own words, the Learn levels and projects, the blocks, each block's help card |
| 2    | The Docs, and the Spanish addresses (`/es`, as `/th`) for those who search or get a link  |
| 3    | The clips: Spanish subtitles first, then a Spanish voice                                  |

Until its step, a part is in English on a Spanish page. Step 1 goes out whole, not page by page: a child who meets
Spanish on the map and English in the level has been promised something that is not there.

### D4 Right, without a native speaker

With Thai, the maintainer reads every word. Nobody here can do that for Spanish, so four things stand in for it:

1. **One list of words**, each taken from where a child has met it: Scratch's own Latin American Spanish, and the World
   Robot Olympiad's Spanish rules.
2. **A second reader** of each part, who did not write it, reads the Spanish first and the English after.
3. **Back into English** by a third who has not seen the English: where the two differ in meaning, a number or a "not",
   the sentence is written again.
4. **Checks by program**, which stay in the tests: every key, `{slot}`, number and quoted block; no word used in Spain
   only, none that is rude somewhere; no "derecho" for straight on; ¿ and ¡ in place.

These find what is wrong. They do not find what is right but sounds odd, so the site says so itself: on a Spanish page
the footer has one line, that the Spanish was made with AI and that a better word is welcome, with a link to GitHub's
page for it. The first teacher who offers to read it is worth more than the four together.

The speech recognisers the maintainer asked for are found and tried, for step 3: NVIDIA's Parakeet v3 and OpenAI's
Whisper, both open and run on our own machine. Of 58 made voices, 18 with a mistake put in on purpose, the pair caught 12
and doubted 2 of the 40 right ones. They check that a voice says what is written, never that what is written is good
Spanish.

### D5 The blocks start in English

As on a Thai page: the blocks show English until the button beside them, En español, is pressed. What the page
quotes of a block follows it.

### D6 The clips stay as they are, in the language they have

Until step 3 a Spanish page plays the English clips and says that they are in English. The list of the clips' languages
is its own (`CLIP_LOCALES`), no longer the site's.

➡️ Since the captions (proposed 2027-01-02, below), a unit's clip is read in Spanish there while it speaks English. The
clips with their words drawn in the picture are still as this says.

### D7 What a third language costs from now on, and the next ones

Every new word of the site is written three times, and the tests fail until it is. A change to a level's English asks for
its Thai and its Spanish. That is some minutes of each piece of work, and the reason to add one language at a time, the
next only when this one has shown that it is used or asked for. The order, agreed on 2027-01-01: Spanish, then Arabic
(written from right to left: every page turns round), then Indonesian.

## Step 2 as built (2027-01-02)

- **The Docs:** all thirteen pages, the five parts they share and the eighteen sheets for teachers, in
  `src/components/docs/es/`, as the Thai ones are in `th/`. Each names the English it was made from with a fingerprint,
  and one test holds both languages to it (`src/components/docs/twins.test.ts`). The note that a page is in English is
  gone; a page with no twin yet would be shown in English, as before it.
- **The blocks they quote** read as the blocks are shown, English first (D5): `BlockQuotes.tsx` asks for the page's
  language. So does the Docs search, which draws each page in the language and reads that (`OwnSearch.tsx`).
- **The addresses:** `/es`, `/es/learn`, `/es/learn/projects` with each project, `/es/docs` and five of its pages, the same
  list as Thai's ([ADR 0048](0048-thai-addresses.md)), each with a title and a description of its own (`src/app/es/`). The
  build's check 13 reads that each is in Spanish and names its twins, and `scripts/e2e/spanish_addresses.py` walks them.
- **The clips are not in Spanish yet**, and the Learn page, the page for teachers and the guide's first page say so: those
  words go when step 3 brings the voice. ➡️ They say "voice in English, captions in Spanish" since the captions, below.
- **Found on the way:** the ruler under a level's mat named its places in English on the Thai and the Spanish site
  ("from the middle of the Bakery"). It names them in the page's language now (`src/lib/learn/ruler-words.ts`).

## Step 3, the captions (Proposed 2027-01-02)

The 18 units' clips have Spanish captions, and their voice stays English (or Thai) until somebody decides on a Spanish
one. How they are served and what the buttons do is [ADR 0030](0030-lesson-videos.md) D12; how they are written is in
[docs/translation/spanish.md](../translation/spanish.md), "The clips' captions".

- **Checked as the rest of the Spanish is (D4), with one thing less.** The programs read every cue: the units' and levels'
  names as the site has them, each quoted block against the blocks' own Spanish, two rows of 42 letters at most, 17
  letters a second at most, no word of Spain's. Five of the 18 files were read back into English and compared. But the
  same hand did both, so D4's second and third readers are still to come.
- **The pictures are English:** the films show the English site. So a caption that names a block says it in Spanish and
  then as the picture has it: “seguir la línea” (follow the line).
- **The clips about a page, and the one about installing,** have their words in the picture. They need a film of their own
  and stay as they are.

## Consequences

- `es` joins `LOCALES`; what asked "is it Thai?" asks for the language's own table instead.
- A Spanish reader downloads the Spanish words only, as a Thai one the Thai; an English reader downloads neither. One
  small list is an exception: the Videos page's own names of the films and programs, in every language in one file.
- Buttons and bars get longer words than they were drawn for. The sweeps for words that do not fit run in Spanish too.
