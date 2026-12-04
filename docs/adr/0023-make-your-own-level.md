# ADR 0023: Make your own level, and share it

- Status: **Accepted** 2026-12-04. The maintainer asked for the feature: "ผมอยากให้มี ฟีเจอร์
  สร้างบทเรียนเอง และสามารถ เซฟ และ โหลด ได้ ทั้งจาก local และ github เผื่อ จะมีโจทย์ ท้าทายใหม่ๆ
  มาแชร์กัน" ("I would like a feature to make your own lessons, and to save and load them, both
  locally and on GitHub, so that new challenges can be shared"). They were away when they asked.
  The agent chose D1–D10 below, following the course's own rules (ADR 0022). Each choice is open
  to the maintainer's review.
- Date: 2026-12-04
- Builds on:
  - [ADR 0022](0022-learn-course.md), the Learn course: a made level is a level like the course's,
    played on the same page with the same robot, simulation and stars;
  - [ADR 0011](0011-save-load-github.md) and [ADR 0016](0016-robots-and-mats.md): saving and
    loading in the team's GitHub folder, beside programs, robots and mats.

## Context

The course's 83 levels are written in code (`src/lib/learn/units/`), and each is proved solvable by
a test that runs its solution through the generator and the simulation (ADR 0022). A child, a
parent or a coach cannot add one without a programmer.

The maintainer wants new challenges to be made and passed around: one child makes a problem,
another solves it. "Local" and "GitHub" are the two places MatPilot already saves programs, robots
and mats: a file on this computer, and the team's GitHub folder (ADR 0011).

## Decisions

- **D1. Two new pages, and a part of the map.**
  - `/learn/make?level=<id>` is the level maker.
  - `/learn/play?level=<id>` plays a made level.
  - The map (`/learn`) gets **Your levels**, at its end, after the course. It has ➕ Make a level,
    Load a level…, and a card for each made level, with its picture, stars, Play and Edit.
  - The site stays a static export: both pages are built once, and the level they show comes
    from this browser, named in the address.
- **D2. A made level is made of the course's pieces, and is played by the course's page.**
  - The mat: its size, the grid, walls, coloured zones, black lines, parcels and fixed blocks
    (`scene.ts`). A zone can be hidden, as the course's are: a place a goal checks, such as
    "just before the line", that is not drawn on the mat. The maker shows it dashed.
  - The robot's start, the goals, the blocks it offers, a time limit, a story, the goal in a
    sentence, and up to three hints.
  - It is shown on a mat picture drawn from the same shapes. Dragging moves a piece, and every
    number can be typed, in millimetres.
  - It becomes an ordinary `Level` (`own-level.ts`, `ownToLevel`), so the level page, the
    simulation, the checks and the stars are the course's, unchanged.
  - Kinds: **Build it** (no blocks to start with), **Fix the bug** (a starting program with a
    mistake), and **Challenge**.
  - Goals: all the course's kinds. These are stop in a zone, stop wholly inside one, keep off one,
    pass over one, a parcel in a zone, carry a parcel and let it go, never bump into anything, end
    facing a way, and use a kind of block.
  - **Not in the first version:**
    - versions of the mat (trials);
    - predict levels;
    - controller recordings;
    - blocks of your own;
    - guides.

    The file has room for them later (D6).
- **D3. The blocks a level offers are chosen from a fixed list** (`own-blocks.ts`): the course's
  blocks, in groups.
  - The groups are:
    - Drive (move, turn, wait);
    - Repeat (repeat, repeat until);
    - Sensors (move until, colour is, if/else);
    - Lines (follow, line up);
    - Walls (square up);
    - Claw (close, open, go to position, set position to 0);
    - Variables (set, change, the value, compare, a number).
  - A level file names them by id. It never carries a toolbox of its own, so a file from someone
    else cannot put an unknown block in the editor.
  - A level with variables names them (up to three).
- **D4. A level is proved by solving it: ▶ Try it.**
  - The course's rule is that every level has a solution that passes. A made level follows the
    same rule, with its maker as the test.
  - Try it plays the level, with a note at the top. The first program that passes is kept as the
    level's solution, and its number of blocks becomes the level's best (three stars at that many
    or fewer).
  - The proof is for the level as it was tried. A fingerprint of everything that decides whether
    a program passes is kept with it: the mat, the start, the goals, the blocks offered, the
    variables and the time limit. When any of these changes, the level is no longer proved until
    it is tried again. The words, the hints and the starting program can change freely.
  - An unproved level can still be saved, shared and played. It says "Not solved by its maker
    yet", and every pass of it earns three stars.
  - In Try it, a Fix the bug level's starting program is made in the same editor: **Use these
    blocks as the starting program**.
  - A program with a block the level does not offer (left in the editor from an earlier try)
    neither proves the level nor becomes its starting program; the page says why.
- **D5. Kept in this browser as it is made.**
  - Levels are kept in local storage (`matpilot.learn.own.v1`), up to 50, with nothing to press.
  - Progress in a made level (stars, the program left in it) is kept like the course's, by the
    level's id. It does not count towards the course's units or certificates.
- **D6. The file: `<name>.matpilot-level.json`** (`own-file.ts`).
  - The format is `matpilot-level`, version 1: the level's data, when it was saved, and nothing
    else.
  - It is checked as it is opened, because a shared file is someone else's data:
    - its size, its text's lengths, the number of pieces and the mat's size have limits;
    - every piece lies on the mat (a parcel or block hanging over an edge is moved on);
    - every goal names its zone or parcel by a proper id;
    - its programs are rebuilt from what the list's blocks can be (`cleanProgram`): each block's
      type, id, place, fields (short texts, numbers, variable ids), only the inputs its block has,
      and only two kinds of extra state, an "if"'s parts (at most 20 "else if") and the motors
      the claw's open block has. Locked, hidden or commented blocks, and anything else, are not
      kept. A block of a type the list does not know makes the file refused.
  - A file that fails is refused with the reason in words. Words from a file are shown as text,
    never as links or HTML.
  - **Not finished is not refused.** A level whose goal names a zone or parcel the mat does not
    have, or whose starting program has a block it no longer offers, opens, but is not played: its
    page lists what to mend, with a link to the maker. The maker can leave a level like this while
    it is being made (a goal added before its zone), and it can be saved so.
  - **The levels kept in this browser** are read with the same check, but more forgivingly: a
    program that cannot be read is left out instead of the level, so a level is never lost
    because of a state the maker allowed. (Added 2026-12-04 after a review found the first
    version dropped such levels, and the next save erased them.)
  - **A proof in a file** is kept only when its solution uses only the level's blocks. It is not
    run again when the file is opened, so a file edited by hand could claim a proof it does not
    have; the cost is stars, not safety. Re-running a loaded level's solution in the simulation
    is possible later.
  - A file from a newer MatPilot (a higher version) is refused, with a note to reload the page.
- **D7. Save and load: on this computer and on GitHub**, with the dialogs the Robots and Mats
  pages use (`src/components/files/`).
  - **On this computer:** Save downloads the file, and Load opens one.
  - **On GitHub:** the team's folder set up for programs (ADR 0011), beside programs, robots and
    mats, told apart by the ending `.matpilot-level.json`. The same rule applies: a teammate's
    newer version is never replaced without asking.
  - No new origin is used. The page talks to `https://api.github.com` only when Save or Load is
    pressed, as for programs.
- **D8. A loaded level that is already here, or has the id of one that is:**
  - if a level here is the same level (the same fingerprint, words and program), whatever its id,
    that one opens, and takes the loaded one's proof when it is better (proved, or by fewer
    blocks), so loading the same file again never adds a copy;
  - otherwise one with the same id is kept beside it, with its own id, as the Mats page does with
    mats.
- **D9. "Made by" is optional.**
  - It is empty to start with, and shown on the level's page when filled.
  - It travels in the file. Saving a level with a name to a public repository asks first, as
    saving a competition mat does.
  - The course's own pages never ask for a name.
- **D10. Remix.**
  - A level's maker page has **Make a copy**. A level that was loaded can be changed and saved
    under another name, so a shared challenge can be made harder.
  - Every course level with blocks has **✏️ Make your own version of this level**
    (`own-remix.ts`). It copies the level's first mat, its start, its goals, the blocks a made
    level can offer, its words, and a Fix the bug level's program into a new made level, and opens
    it in the maker.
  - Left out: the other versions of the mat, blocks of your own and a controller recording. Guides
    and controller levels have no button.
  - The copy is not proved: its maker passes it with ▶ Try it.
  - A test makes a copy of every course level with blocks, and checks that the file check accepts
    it and that it can be tried at once.

## How it fits together

    src/lib/learn/own-level.ts   OwnLevel, limits, new pieces, ownToLevel, fingerprint, problems
    src/lib/learn/own-blocks.ts  the blocks a made level may offer, and the block types they allow
    src/lib/learn/own-file.ts    the .matpilot-level.json file: text, parse and check
    src/lib/learn/own-edit.ts    the maker's mat: choosing, dragging, adding and removing pieces
    src/lib/learn/own-remix.ts   a course level copied into a made level (D10)
    src/lib/learn/own-store.ts   the levels kept in this browser (pure helpers)
    src/hooks/useOwnLevels.ts    the store on the page, and files in and out
    src/components/learn/LevelPlayer.tsx     the level page's body, for the course and made levels
    src/components/learn/make/               the maker: the mat editor, the panels
    src/app/(studio)/learn/make, .../play    the two pages

## Consequences

- The level page's body becomes `LevelPlayer`. The course's `LevelPage` wraps it with the unit,
  the level's number and the next level, and a made level's page wraps it with its maker's name
  and Try it's note.
- A test (`own-levels.test.ts`) runs a made level through the generator and the simulation, as
  `levels.test.ts` does for the course. A program that uses every block in the list compiles.
- `src/lib/github/files.ts` gains `LEVEL_FILES`.
- Hardware check 31 (`docs/compatibility.md`): save a made level to a real GitHub repository on
  one computer, and load and play it on another.
