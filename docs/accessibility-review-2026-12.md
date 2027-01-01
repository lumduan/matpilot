# Phone and accessibility review, December 2026

Done on 2026-12-05 on the built site (main after PR #139), by a read-only review in headless
Chromium, and fixed in PR #141. MatPilot is used by children of about 8 to 10 with a parent, on
computers, tablets and phones; Web Bluetooth needs Chrome on a computer, but Learn, the Docs and
the editors should work on a phone.

## How it was checked

- 21 pages (the editors, Learn, a level, the maker, the hardware test and the ten Docs pages) at
  375 × 667 and 390 × 844 (phones, touch), 768 × 1024 (tablet), 1280 × 800, 320 × 640 (WCAG
  1.4.10's width) and 640 × 400 at twice the pixels (about 200 % zoom), in the light and dark
  schemes.
- Per page: sideways scroll, tap targets, names (Chrome's accessibility tree), text contrast
  against the background actually behind it, headings and landmarks, 40 Tab presses with and
  without focus, running animations under reduced motion, and screenshots looked at by eye. The
  dialogs and panes were opened at phone width; nothing that talks to a hub or to GitHub was
  pressed.

## Found and fixed (PR #141)

| Finding                                                                                                                                                          | Fix                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Phone: on `/blocks`, a category's blocks opened 691 px wide from the side toolbox, covering the whole workspace, cut off at the screen's edge                    | Under 600 px the categories go along the top, in one row that scrolls sideways, and a category's blocks open below them across the screen |
| Phone: the Blocks page's status line ("Connect a hub to run the program.") was cut to "C…"                                                                       | It wraps onto its own row above the panel buttons                                                                                         |
| WCAG 1.4.10: `/program` scrolled 67 px sideways at 320 px (the example picker was as wide as its longest option)                                                 | A card header's row and a select are never wider than the card                                                                            |
| WCAG 1.4.3: the Docs' numbered marks, white on #d9480f, 4.3:1 (129 of them)                                                                                      | #c2410c, 5.2:1                                                                                                                            |
| WCAG 1.4.3: the Learn map's level-kind badges, 90 % over the picture, 4.48:1 (60 of them); a phone rule for their size never applied                             | Opaque #c2410c; the dead rule removed                                                                                                     |
| WCAG 1.4.3: placeholders in the dark scheme, Chrome's grey, 3.6:1                                                                                                | The muted text colour, 7.4:1 (5.7:1 light)                                                                                                |
| WCAG 2.4.7: the pressed option of every two-way switch (Blocks/Python and others) showed no focus ring: an accent ring on an accent button                       | The pressed option's ring is the accent's text colour                                                                                     |
| WCAG 1.4.11: Blockly's zoom, re-centre and bin at 40 % (1.5:1), its focus ring yellow on the light workspace (1.1:1), the "Advanced" arrow black on dark (1.3:1) | 75 %; the text colour in light (yellow kept in dark); the arrow inverted in dark                                                          |
| Small targets: Blockly's category rows 22 px tall at a finger; "Set it up for real" tappable on its words only (22 px)                                           | 36 px rows on a touch screen; the whole row opens it                                                                                      |
| Screen readers: emoji read aloud in names ("toolbox Set it up for real", "snake Python"); stars and unit progress labelled on a plain span                       | The emoji are hidden from them; the stars and progress are images with their labels                                                       |
| iOS zooms into a text field under 16 px when it is tapped                                                                                                        | Text fields are 16 px on a phone                                                                                                          |
| Reduced motion: the Python view's scroll to a line was always smooth                                                                                             | Instant when less motion is asked for                                                                                                     |

The Docs pictures were retaken where these changed what they show.

## Left open

- **The Blocks page on a phone is still cramped**: about 270 px of bars above the workspace, and a
  pane (Python, Monitor, Plotter, AI) takes 45 % of the height, so blocks cannot be edited while
  one is open. Showing panes as a sheet over the workspace, or a more compact top bar, is a
  design choice for the maintainer. ➡️ **A clickable mockup was made 2026-12-06 (night)**, at
  the maintainer's choice; it is an Artifact page sent to them, not in the repository.
  - It shows today's screenshots against A (one compact top bar), B (panes as a sheet over the
    blocks) and both.
  - Room for blocks at 390 × 844 px, pane closed / Python open: today 469 / 149 px; A 610 / 290;
    B 469 / 405 with the sheet low; A + B 610 / 546. A and B are worked out from today's
    measured sizes, not built.
  - Waiting for the maintainer's P1 to P3.
- **Keyboard: Blockly's categories cannot be reached with Tab on `/blocks`**: Tab goes from the
  search box into the workspace. Typing in Search opens the blocks, which Tab then reaches. Not
  fixed: it is Blockly's keyboard navigation, and needs a look at how the search box takes the
  toolbox's place. ➡️ **Fixed 2026-12-06** (night, the maintainer's choice):
  - The search box is the categories' first row, and it kept every key, Down included. Down now
    goes to Movement (`src/lib/blocks/search.ts`).
  - Blockly's own Up and Down go on from there, and Up from Movement comes back to the box.
  - Tab still goes from the box to the blocks it found, then into the workspace.
  - Checked by `scripts/e2e/keyboard.py`.
  - ➡️ **2026-12-31 (night, a proposal):** the blocks were 26 presses of Tab from the top of the
    Blocks page and 30 in a level. The first Tab now shows **To the blocks**, which goes there
    (`src/components/SkipToBlocks.tsx`). Blockly's own keys do the rest: a level was passed with
    three stars by the keys alone, on the site as it was. Nothing said which keys, so Docs ›
    Blocks has "With the keys, without a mouse". The same check plays level 1-1 from the first
    Tab to its stars, with the keys the Docs name.
- ➡️ **Fixed 2026-12-05 night** (PR #155): **levels' headings**: on a level page the page's `h1`
  was a hidden "Learn" and the level's title an `h2`; the level's title is now the `h1`.
- **Smaller items:**
  - undo and redo drawn over the top of the program on a narrow screen (➡️ fixed 2026-12-06,
    asked for by the maintainer: under 900 px wide they sit at the bottom right, beside the
    bin. Looked at again first: under 600 px they were not over the program but under the
    categories' row along the top, so a phone showed no undo or redo at all; from 600 to
    899 px wide blocks at the top ran under them. Wider screens keep them at the top right);
  - the device bar's line cut off on a phone (➡️ fixed 2026-12-06: it wraps);
  - the Docs' menu took four rows above each page on a phone (➡️ fixed 2026-12-06: one row that
    scrolls sideways, with this page's link brought into view);
  - the same page titles for an editor and its Docs page (➡️ fixed 2026-12-05 night: a Docs
    page's title is "Robots – Docs – MatPilot");
  - number fields in blocks open a letter keyboard on a phone (Blockly's field editor; left open:
    iOS's number keyboards have no minus sign, and most of the blocks' numbers may be negative);
  - dialogs open with the focus on Close (➡️ fixed 2026-12-06, night: a dialog opens on its first
    field to type in or choose from, or with none, on its title, which a screen reader reads
    first; `src/components/Dialog.tsx`, checked by `scripts/e2e/keyboard.py`).
- **Passed, though small**: links and buttons between 24 and 44 px pass WCAG 2.5.8 (24 px or
  spacing) but are small for children's fingers.

## A second look, 2026-12-28

The site had grown since (Thai, lesson clips, projects, own levels, backups), so it was looked at
again on the built site with [axe-core](https://github.com/dequelabs/axe-core) 4.14.0 in headless
Chromium: 31 pages, each four ways (English light at 1280 px and dark at 390 px, Thai light at
390 px and dark at 1280 px); and, on eight pages, every button pressed once on a fresh page and what
it opened checked too. No hub, GitHub or AI
provider was called. Twenty more windows and panes that open from another one were then checked on
the mended build. No real screen reader was used.

| Finding                                                                                                                                                                                 | Fix                                                                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WCAG 1.4.3: in light, four of the Python view's colours on the page's background, 3.7 to 4.3:1 (names of modules, numbers, brackets, escapes); more of them on a marked line, both ways | Those colours darker in light; a paler mark with a solid bar at its left in dark. `src/lib/theme/readable.test.ts` holds every Python colour to 4.5:1 on the page, the edited and a marked line |
| WCAG 1.4.3: in dark, white on the red Stop (3.8:1) and the pressed Measure's pink (3.6:1)                                                                                               | #d23f3f (4.6:1) and #ff5c8a (5.6:1), in the same test                                                                                                                                           |
| A file field with no name in the Load windows and in a mat's run panel: hidden from the eye, not from a screen reader                                                                   | `hidden`; the button beside it opens it, as before                                                                                                                                              |
| The Blocks page's tabs were a `tablist` that also held the pencil, the cross and +, which are not tabs                                                                                  | A named group; the open tab is the current one                                                                                                                                                  |
| `/learn/projects` went from its `h1` to `h3`                                                                                                                                            | `h2` there, `h3` still on the map                                                                                                                                                               |
| The ports note's name was on a paragraph, which cannot have one                                                                                                                         | Its words are in the note                                                                                                                                                                       |
| The LEGO model window's table of changes had an empty heading                                                                                                                           | A plain empty cell                                                                                                                                                                              |
| WCAG 2.5.3: the language button's name lacked the "EN" it shows, and a mat line's Remove, in Thai, the word it shows                                                                    | Both names hold the words shown                                                                                                                                                                 |

Left as they are: the names of the lesson clips' tiles and the race's boxes, which hold the words
shown, in another order; Blockly's own (its workspace is a `listbox` with blocks in it; an `aria-owns` that
names a part drawn later), and long lines of Python on "Every block" that scroll sideways, which
Chrome and Firefox let the keyboard reach by themselves.

## Checked and fine

No other page scrolls sideways at any of the widths. Every page has `lang`, one `h1`, no skipped
heading levels, `main` and `nav` landmarks, a title, and a viewport that allows zoom. Chrome's
accessibility tree found no unnamed button, link, field or image. All other text passes contrast
in both schemes. No Tab stop was invisible and there were no keyboard traps. Under reduced
motion nothing animates. At 200 % the Learn pages, the maker and the Docs reflow cleanly. No page
logged a console error.
