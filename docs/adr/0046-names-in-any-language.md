# ADR 0046: Names in any language

- Status: **Accepted** 2026-12-29, as recommended and built (option C): proposed on 2026-12-28 on a
  branch of its own, and the maintainer took it into the site from the page of the night's ideas. They
  had asked on the 28th for blocks and variables to take Thai names, as a piece of work of its own.
- Date: 2026-12-28
- Builds on:
  - [ADR 0013](0013-block-tabs.md): blocks of your own ("functions"), their inputs, and tabs;
  - [ADR 0014](0014-python-editing-on-blocks-page.md): the Python of a tab turned back into blocks;
  - [ADR 0023](0023-make-your-own-level.md) D15: blocks of your own in a made level;
  - [ADR 0028](0028-step-through-a-run.md) and [ADR 0036](0036-debug-on-the-real-hub.md): values
    shown by name.

## Context

A child could already call a variable or a list "ระยะ". Blockly writes such a name into the Python
as `_E0_B8_A3_E0_B8_B0…`, nine characters for each Thai letter, and until this week those letters
came back to the child in Step by step, in Debug and in the Plotter. The Plotter was put right first
(#402), and showing every value by the child's own name is the pull request before this one (#404).

A block of your own, its inputs and a tab could not be named so. A name had to be a Python name in
English letters: "เดินหน้า" was refused, "turn left" became `turn_left`, and "long" was refused
because Python or the hub keeps the word. A note beside the block said why. For a child who does not
read English that is the one place where the blocks say no to their language.

The rule had a second cost, found while building this. A course level, "Round any bed" in unit 11,
has an input the level's text calls "long". Python keeps that word, so the block showed `x` while
the story, the hints and the solution all said "long".

## What a name goes through

Written down because each of these reads names, and each was checked for this decision.

| Where                                            | What it needs of a name                           |
| ------------------------------------------------ | ------------------------------------------------- |
| The generated Python, one file or several        | a Python identifier                               |
| About forty regular expressions over that Python | `\w` and `\b`, which know plain letters only      |
| Step marks and Debug's values                    | a Python name, turned back into the child's       |
| The Python turned back into blocks               | which block a `def` is                            |
| Saving, a link, GitHub, Learn to Blocks          | nothing: they carry the blocks as they are        |
| Copy, paste, a call finding its block            | the define block's id, and its name after a paste |
| A made level's file                              | a rule that a file from somebody else is held to  |
| A tab                                            | a file name on the hub, and a module name         |

## Options

**A. The child's letters in the Python itself: `def ยกแขน(องศา):`.** The nicest Python to read, and
MicroPython takes it: its lexer counts every byte from 0x80 up as a letter of a name
([`py/lexer.c` L131-L137](https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/py/lexer.c#L131-L137),
the MicroPython that pybricks-micropython v4.1.3 is built from). Tried on 2026-12-28 with this
site's own compiler and simulation: a function, its input and a variable in Thai compile and run,
and a name may be 85 Thai letters long. **Never tried on a hub.** What it costs:

- a name with a space or a sign, or a word Python keeps, still needs another name;
- every regular expression in the table has to be written again, and each is a place where a name is
  quietly missed rather than refused;
- done for variables too, every program with a Thai variable would make other Python than before;
- Debug's lines from the hub would carry letters of several bytes, which a line cut in the middle
  can break.

**B. The child's name on the block, and a plain name saved with it.** The Python stays plain. But two
names are then saved, and they can disagree: after a paste, an Undo, a file edited by hand, or two
programs joined. A saved Python name from a file must also be checked as one.

**C. The child's name on the block, and the plain name worked out each time the Python is made.** As
B for the child and for the Python, with one name saved. **Recommended, and built.**

**D. Blockly's own way, as for variables: `def _E0_B8_A2…():`.** Nothing to decide, and the Python of
a program in Thai cannot be read by anybody. A name of 30 Thai letters would also be 270 characters,
longer than the compiler takes, so it would have to be cut.

|                                          | A    | B    | C    | D    |
| ---------------------------------------- | ---- | ---- | ---- | ---- |
| A name with spaces, or Python's own word | no   | yes  | yes  | part |
| Old programs make the same Python        | yes¹ | yes  | yes  | yes  |
| The regular expressions still hold       | no   | yes  | yes  | yes  |
| One name saved, so none can disagree     | yes  | no   | yes  | yes  |
| Python a child can read                  | best | fair | fair | no   |

¹ As long as variables stay as they are.

C keeps the way to A open. Only the child's name is saved, so a later version can write it into the
Python with nothing to convert.

## Decision

### D1. Any text is a name, for a block of your own and for its inputs

- In any language, with spaces and signs: "ยกแขน", "turn left", "Dance!", "2 steps", "long".
- One line, at most 30 letters for a block and 20 for an input, as before. Marks that cannot be seen
  or that turn text round are left out (`src/lib/blocks/own-name.ts`).
- The same rule in every language. English names gain too: "turn left" stays "turn left".
- The note beside a name now speaks only when there is something to put right: nothing was typed, the
  block already has that input, the name was taken (it gets a number), or it was too long.
- A new block is still called `my_function`, and a new input `x`.

### D2. What Python calls it is worked out from the program, and saved nowhere

`functionNames` in `src/lib/blocks/function-names.ts`, each time the Python is made:

1. A name that is a Python name already is used as it is. These are given out first, so they never
   change for another's sake. **Every program from before therefore makes the same Python.**
2. Any other name keeps what is left of it in plain letters: "my arm" is `my_arm`, "ยก arm" is `arm`,
   "long" is `long2`.
3. When nothing is left: `block1`, `block2`… for a block, `x`, `y`, `z`, `x2`… for an input, in the
   order the blocks stand.
4. A name given by 2 or 3 is never a word of Python's or the program's, nor a tab, a variable or
   another block of your own. So the child never has to solve a clash they cannot see.

The number in `block2` can change when another block is added or moved before it. Nothing keeps such a name, so
nothing breaks, but the Python beside the blocks then says another number.

### D3. Tabs stay in English letters

A tab is a file on the hub and a module that other files import. The tab's own note already says so
("because it becomes a Python file name").

### D4. The child sees their own name wherever a value or a block is named

The map from Python's names to the child's (`GeneratedProgram.names`, #404) now holds blocks and inputs
too: Step by step, Debug on the hub, the AI helper's text, the Python editor's help and its messages. A
block's help card shows the same `block2(90)` as the program.

### D5. Python edited by hand keeps the names

A `def block2(y):` typed back is the block it was, and keeps "ยกแขน". A `def` with a new name, and a new
input, take the name that was typed.

### D6. A made level: the same names, and file version 10

- The level's blocks of your own and its variables take a name in any language, up to 20 and 16
  letters, each once (capital letters do not make a name different, as in Blockly).
- A level file that has such a name is version 10. One without stays the version it was, so an older
  copy of the site still opens it.
- A file's names are held to D1's rule. They are text on a block; the Python gets D2's name, so there is
  no name that can put code into it (`crafted-files.test.ts`, `fuzz.test.ts`).

## Limits

- The Python view shows `block1` and not "ยกแขน". A line above it says which is which, "block1 =
  ยกแขน", for the names nobody could tell from the Python (`src/components/blocks/CodeNames.tsx`).
- An error the hub or the simulation prints names a block by its Python name.
- A program file has no new version. An older copy of the site, kept offline and not yet brought up to
  date, opens a program with such names and shows the blocks as `my_function`; it runs the same.

## Checked

- The Python of every toolbox block, of programs with awkward names in one and two tabs, and of the
  solutions of 208 levels, before and after: the same, but for "Round any bed", whose input is now
  "long" on the block and `long2` in the Python, where it was `x` in both. A child's saved program for
  that level already has `x` in it and stays as it is.
- Names in Thai through saving, a program file (what GitHub saves), a link, Learn to Blocks, copy to
  another tab, Undo and Redo, and the Python edited by hand (`function-names.test.ts`).
- The generated Python compiled with the site's compiler, and run in the simulation.
- In a browser: `scripts/e2e/names_say_why.py`, `learn_own_more.py`.
- **Not checked:** a hub. The hub gets plain names, as it always has. A phone's own Thai keyboard: the
  browser check puts the letters in by itself.

## What the maintainer decided

Each as recommended, on 2026-12-29.

| #   | Question                                            | Recommended                                                      |
| --- | --------------------------------------------------- | ---------------------------------------------------------------- |
| Q1  | Option A, B, C or D                                 | C; A later, after a try on a hub, if the Python should show Thai |
| Q2  | The same rule for English names ("turn left" stays) | yes: one rule, and nothing to explain                            |
| Q3  | `block1` and `x` as the names where nothing is left | yes                                                              |
| Q4  | A line "block1 = ยกแขน" above the Python            | yes (built)                                                      |
| Q5  | Tabs in English letters                             | yes                                                              |

## Consequences

- Code that needs Python's name for a block of your own or an input asks `pythonOfFunction` or
  `inputsAround` while the Python is made, never the block's field. The field is the child's text.
- A new thing a child can name should do the same: the child's text saved, Python's name worked out.
- `src/lib/learn/own-names.ts` no longer keeps a list of the generator's reserved words: a made level's
  name cannot clash with them any more.
