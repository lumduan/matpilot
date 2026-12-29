# ADR 0045: A block and its Python

- Status: **Accepted** 2026-12-28, as built: proposed on 2026-12-26 on a branch of its own, and the
  maintainer said yes to it on the page where every idea of those days was shown. Live since
  that day (PR #383, in with #382; released with #400).
- Date: 2026-12-26
- Builds on:
  - [ADR 0008](0008-block-editor.md) and [ADR 0014](0014-python-editing-on-blocks-page.md): the
    Python beside the blocks, read-only until Edit is pressed;
  - [ADR 0013](0013-block-tabs.md): a file for each tab with functions, and `setup.py`;
  - [ADR 0028](0028-step-through-a-run.md): the marked copy a step through a run uses.

## Context

The Python stands beside the blocks, but nothing says which line is which block's. A child who
wonders what "repeat 4 times" became has to work it out from the words. And a block's help card
showed Every block's one example for its type, so "move forward for 100 mm" showed the Python of one
turn of the wheels.

## Proposal

### D1. Selecting a block marks its lines; pressing a line selects its block

Wherever the read-only Python stands beside its blocks: the Blocks page (at the side, and filling
the window) and a Learn level.

- The lines of the selected block get a soft band in the block's own colour, a bar at the left edge
  and bold numbers, and come into view. Only the Python scrolls, and only when they are out of view.
- A pressed line selects its block, as Blockly's own selection, and brings it into view. A line no
  one block makes does nothing.
- With the keyboard: ↑ and ↓ go through the lines, each marking its block's, and Enter goes to the
  block.
- Where the Python fills the window, the blocks are hidden: a pressed line marks its block's lines,
  and the block is selected on going back to the blocks.
- On a narrow screen the Python at the side lies over the lower part of the blocks: the block of a
  pressed line is brought up from under it, as far as Blockly scrolls. The last blocks of a program
  can stay under it: Blockly brings the end of a program no higher than the middle of its view.
- When the focus is elsewhere than on the block, the block keeps a thin outline, so the two are
  always seen together.
- No new button and no new words. Neither is a change to the program: Undo, the block sounds and the
  saved program do not hear of it.

### D2. Which lines are a block's

- A statement block: its own lines, with those of the blocks inside it and of its comment.
- "define" and "when …": their whole function. "when the program starts": the Main section less the
  other hats' functions, so `main()`, `try:` and the `finally:` that stops the motors.
- "set up" and its devices, "set movement motors", "set wheel size" and "use the … controller": the
  lines they put in Config and Setup, in as many pieces as they are in.
- A round or pointed block has none of its own: it marks those of the statement block it sits in.
- The imports, the headings, the helper functions, the variables' `= 0`, and the ports and devices
  that simple blocks share are no block's.

### D3. Worked out from a second copy with both ends marked

The generator runs once more with a comment line before and after each block's Python
(`src/lib/blocks/block-edges.ts`), and the copy is read and thrown away (`block-lines.ts`).

- **Not from the copy of ADR 0028:** that one says where a block starts, for a run to stop there, not
  where it ends. After the last block of a "when …" come the hat's own lines at the same indent, a
  block's comment stands before its marker, and "break" carries its loop's marker too, so the ends
  would be guessed from the text.
- **Checked:** the copy less its comments must be exactly the Python shown, or nothing is marked.
- **Once for each change of the program, and only when asked for:** with the Python closed, nothing is
  worked out until a help card asks.

### D4. A tab is never opened by a selection, only by a pressed line

When the Python shown is another tab's than the selected block's, nothing is marked. A line of
another tab's file, or of `setup.py`, opens the tab its block is in, because the child asked for
that block; the file stays the one shown.

### D5. The help card shows the block's real Python

- A block of the program: its own lines, at most 8, then "…". A round or pointed block: its own piece.
- A block of the toolbox, or a loose one: what it would make, from a copy of the block in a small
  program of its own that is thrown away (`src/lib/blocks/help/example.ts`); an empty place reads "…".
- "when the program starts", "when …" and "set up" in the toolbox, and any block whose Python cannot
  be made so, keep Every block's example. "if", "if … else" and "if … else if" each take their own
  entry of it, words and all.

## Consequences

- A new block needs nothing for this when its Python is made where Blockly joins blocks. One whose
  lines ./generator.ts writes itself (in Config or Setup) needs `madeBy` around them;
  `block-lines.test.ts` runs every toolbox block and fails when a block has no lines.
- While the Python is edited, and while a run is stepped through or debugged, nothing is marked.
