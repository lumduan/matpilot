# ADR 0041: List blocks

- Status: **Accepted** 2026-12-28, D1 to D8 as recommended and built: proposed on 2026-12-26 on a
  branch of its own, and the maintainer said yes to it on the page where every idea of those days
  was shown. Live since
  that day (PR #367, in with #382; released with #400).
- Date: 2026-12-26
- Builds on:
  - [ADR 0010](0010-simple-blocks.md): the simple blocks, pictures on blocks;
  - [ADR 0013](0013-block-tabs.md): tabs, and which variables belong to which;
  - [ADR 0014](0014-python-editing-on-blocks-page.md): every block's Python reads back into it;
  - [ADR 0025](0025-tasks.md): two things at the same time;
  - [ADR 0028](0028-step-through-a-run.md) and [ADR 0036](0036-debug-on-the-real-hub.md): the values
    shown while a program is stepped through;
  - [ADR 0023](0023-make-your-own-level.md): the blocks a made level may offer.

## Context

A block program can keep one thing in a variable. It has no way to keep many:

- **A route is a list of turns.** The season about finding the way needs one that the robot can write
  down as it goes, follow, and follow backward.
- **An arm taught by hand** remembers a place at each press of a button, then goes through all of them.
  Nobody knows beforehand how many there will be.
- Two of MatPilot's videos had to write "pipe 1, pipe 2, pipe 3, pipe 4" and "first, second, third" as
  separate variables.

Everyday lists are something every child has: a shopping list, a queue at a door, the way home.

In Python this is a list. MicroPython's lists have `append`, `pop` and `clear`
([`objlist.c#L437-L450`](https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/py/objlist.c#L437-L450),
the MicroPython of Pybricks v4.1.3), so no Pybricks name is needed. What Python does not have is a
message a child can read: item 7 of a list of 3 is `IndexError: list index out of range` under a
traceback.

## Decisions

### D1. Which blocks

_Recommended and built: **B**._

- A. Only "add" and "for each". It plays back a route, but a queue, a way back or a changed place is
  not possible.
- **B. Seven blocks**, the smallest set with which each example above can be built:

  | Block                            | What it does                                 | For example            |
  | -------------------------------- | -------------------------------------------- | ---------------------- |
  | add `90` to `my_list`            | puts a thing at the end                      | remember a place       |
  | for each `item` in `my_list`     | runs the blocks inside once for each thing   | drive the route        |
  | item `1` of `my_list`            | the thing at a place, counted from 1         | what is next?          |
  | how many in `my_list`            | a number; 0 when it is empty                 | until nothing is left  |
  | take out the first / last of …   | gives the thing, and the list is one shorter | a queue / the way back |
  | set item `1` of `my_list` to `0` | another thing at a place                     | put one place right    |
  | clear `my_list`                  | takes everything out                         | teach it again         |

- C. Everything Python's lists have: put in or take out in the middle, sort, turn round, find, join.
  Each is one more block for a nine-year-old to look past, and none of the examples needs one.

"Take out" is one block that gives the thing and removes it, with a choice of first or last. Two blocks
(read, then delete) would let a child forget the second, and a queue that never gets shorter is hard to
find.

### D2. What a list looks like, and how one is made

_Recommended and built: **A**._

- **A. A named thing of its own**, like a variable, with a colour of its own (purple) and a picture of
  boxes in a row. The category **Lists** stands after Variables, always there. Its blocks are there
  before any list is, for one called `my_list`, and dragging one out makes it; **Create list…** makes
  another. It starts empty each time the program starts.
- B. A list is a value in an ordinary variable, as in Python (`set route to [ ]`). Then every variable
  block offers lists and numbers alike, "change route by 1" is a mistake waiting to be made, and a
  child must learn the empty list first.
- C. A block "make a list of 1, 2, 3" with ⊕. Good for a ready-made route, and a fair next step. It
  needs a way to say when the list is filled again.

The plain variable blocks never offer a list, and the list blocks never offer a number. A list
belongs to its tab, as a variable does.

### D3. Counting from 1 or from 0

_Recommended and built: **from 1**._ Children count from 1, and so do Scratch's lists. Python counts
from 0, so the Python says so where it matters: the blocks call `list_item(my_list, 1)`, and that
helper's comment reads "The blocks count from 1 and Python counts from 0". Writing `my_list[0]`
instead would make the block say 1 and the Python 0 for the same thing, on the same screen.

### D4. A place that is not there

_Recommended and built: **A**._

- **A. Stop the program and say why, in one plain sentence.** Every motor stops, as at every end.

  | What happened                       | What the child reads                             |
  | ----------------------------------- | ------------------------------------------------ |
  | item 7 of a list of 3               | There is no item 7: the list has 3.              |
  | item 1 of an empty list             | There is no item 1: the list is empty.           |
  | take out the first of an empty list | There is nothing to take out: the list is empty. |
  | add to a list with 1000 things      | The list is full: it holds 1000 at most.         |

- B. Give 0 and go on. The robot then does something nobody asked for: "turn 0", or "drive to place 0"
  with an arm.
- C. Python's own error, with its traceback.

The helper prints the sentence and raises `SystemExit`, as a lost controller already does, so the
program's `finally` stops the motors. The hub says nothing more about a `SystemExit` than that the
program was stopped
([`micropython.c#L76-L83`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L76-L83),
[`#L265-L268`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L265-L268)).
The sentence is printed in English, because a program is the same in every language; the Blocks page,
the Learn page and the mats show it in the language chosen (`src/lib/blocks/list-mistakes.ts`).

A place that is not a whole number ("item 1.5") is a place that is not there. "For each" over an empty
list does nothing, which is right: there is nothing to do.

### D5. Simple, detailed, or both

_Recommended and built: **one set, in the simple part**._ MatPilot has simple and detailed blocks for
motors and sensors because Pybricks has more to say about them (acceleration, how to stop). A list has
nothing more to say, and two sets would be two words for one thing.

### D6. One list and two places at the same time

_Recommended and built: **allowed, with nothing to learn**._ In "at the same time" and "when …"
(ADR 0025) the places take turns, and only where a block waits. No list block waits, so each one is
done whole before another place gets its turn: two places can add to one list and nothing is lost.
"For each" goes through the things the list had when it started, so a block inside it, or in another
place, may add or take out without the loop skipping one or going on for ever.

### D7. A limit, for the hub's memory

_Recommended and built: **1000 things a list**_, one line in the program's settings (`LIST_MAX`).
"Repeat forever: add …" is one slip away. The hub keeps its stored programs and everything the running
one remembers in 272 KB together
([`pbdrvconfig.h#L49`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_f4/pbdrvconfig.h#L49),
[`storage.c#L357-L359`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/storage.c#L357-L359),
[`micropython.c#L364`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L364)),
and a full list asks for room for twice as many
([`objlist.c#L228-L236`](https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/py/objlist.c#L228-L236)).
Without a limit the end of that is Python's `MemoryError`, at a moment nobody can predict. A thousand
places are far more than any route or lesson needs, and their list takes 4 KB.

It is a limit for each list, not for all of them together, and long texts take more than numbers do.

### D8. Levels made on the Learn pages

_Recommended and built: **one entry, "a list"**_, with all seven blocks, for one list called
`my_list`. A maker ticks one box, not seven. A level that offers it, or uses a list in its program or
solution, is written as **file version 9**, so a page from before says "made with a newer MatPilot"
instead of "unknown block" (ADR 0023). [ADR 0035](0035-supporting-matpilot.md) D6 B, not built, then
takes the next free number.

## What the child sees while it runs

Where a program's variables are shown, a list is one of them, and nothing new was added to the page:
Learn's step-through and Debug on the hub show `my_list` as `[90, -90, 90]`. A long one shows its end,
where things are added, and how many there are: `[... 5, 5, 5, 5, 5] (22)`.

## What was not built

- **A list shared between tabs**, as shared variables are (ADR 0013). A function in the same tab can
  use the list; one in another tab cannot.
- **A list as an input of a block of one's own**, or the whole list as a value: printed, sent as a
  message, or copied.
- **A ready-made list** (D2 C), and typing one in the Python: `route = [90, -90]` is refused with a
  sentence that says how to add things.
- **Put in, or take out, in the middle.**
- **Tables**: a list with two columns. They were asked for apart, and they need their own look.
- **Learn levels** with lists.

## Not checked on a real hub

The generated Python was compiled with the same compiler the site uses and run in the simulation's
MicroPython. Still to try on a hub: the sentence of D4 in the Monitor, that every motor stops, and a
list of 1000 numbers.

## Consequences

- `my_list` and the other list names are Python names beside the variables, so one name cannot be a
  list and a number, a function, a tab or a shared variable; the page says which two clash.
- The words "item 1" and "first" are now MatPilot's for a place in a list, and รายการ for a list in
  Thai (`docs/translation/thai-blocks.md`).
- The category list is one longer. On a phone it scrolls, as it did.
