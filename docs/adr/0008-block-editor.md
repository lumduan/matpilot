# ADR 0008: The block editor: Blockly, with MatPilot's own blocks for Pybricks

- Status: Accepted; decision 6 amended 2026-11-05 (see the end); decisions 2 and 3 amended for the
  simple blocks by [ADR 0010](0010-simple-blocks.md)
- ➡️ Built 2026-11-05 (PR #12; the full-window amendment, PR #14). Later ADRs extended the blocks
  and the generator: [ADR 0012](0012-controller-blocks.md) (controller blocks),
  [ADR 0013](0013-block-tabs.md) (tabs and functions, one file per tab),
  [ADR 0014](0014-python-editing-on-blocks-page.md) (editing the Python),
  [ADR 0016](0016-robots-and-mats.md) (a program's robot), [ADR 0025](0025-tasks.md) (Tasks,
  `run_task`), [ADR 0028](0028-step-through-a-run.md) (the marked copy for Step by step) and
  [ADR 0036](0036-debug-on-the-real-hub.md) (the hub's debug copy); pointers below
- Date: 2026-11-05

## Context

Milestone 4 adds block programming. The maintainer asked for a block editor that works like the
one in Pybricks Code as a baseline, with categories for setup, output, input, flow, tasks,
variables and other, and to add MatPilot's own parts (such as a controller choice) later.

- **Pybricks Code's block editor cannot be reused.** The public Pybricks Code repository is MIT
  licensed, but its `package.json` has no Blockly dependency at the commit checked
  ([pybricks-code `package.json` @ `ea9af98`](https://github.com/pybricks/pybricks-code/blob/ea9af98d1fd0a842ed76d3a7f83767f363bc1b17/package.json)).
  The block editor on code.pybricks.com is not in that repository, so there is no source or
  licence to build on. MatPilot builds its own blocks and copies no artwork, icons or text.
- **Blockly** (Apache-2.0, [RaspberryPiFoundation/blockly](https://github.com/RaspberryPiFoundation/blockly))
  is the standard block library. It runs with this site's Content Security Policy: it needs inline
  styles and `data:` images, which the policy already allows, and no `eval`. The maintainer's
  other project uses it the same way, with self-hosted media.
- **The hub's MicroPython is not CPython.** At Pybricks v4.0.1 it has `math` and `random`, but no
  `numbers` module and no `sys.exit`. Every citation is in `src/lib/blocks/pybricks.ts`.
- **Generated programs must follow the hub code rules** in [CLAUDE.md](../../CLAUDE.md).

## Decision

1. **Blockly 13.4.0**, pinned exactly. It loads only on `/blocks`, through a dynamic import in
   `src/hooks/useBlocksEditor.ts`. (➡️ Upgraded since; the version pinned now is the one in
   `package.json`.)
   - ➡️ **2026-12-15:** the Learn levels' editor loads it the same way (`useLevelEditor`, ADR
     0022). Until then four block-type names, read from the modules that define the blocks, had
     also put Blockly into the first scripts of the Learn map, the Mats and Blocks pages and every
     Learn level (the review of 2026-12-14, P2). The names are now in `src/lib/blocks/names.ts`,
     which imports nothing, and `src/app/page-imports.test.ts` fails when any page imports Blockly
     statically.
   - Its images and cursors are copied to `/vendor/blockly-media/` by
     `scripts/vendor-assets.mjs`; `scripts/verify-export.mjs` fails the build if they are missing.
   - Its sounds are not copied, and the editor runs with `sounds: false`.
   - The Content Security Policy is unchanged.
2. **One block, one Pybricks call.**
   - The Python of every block is in `src/lib/blocks/generator.ts`. ➡️ Later block groups keep
     their Python beside their definitions (for example `simple-generator.ts`, ADR 0010;
     `controller-generator.ts`, ADR 0012; `functions.ts`, `tasks.ts`, `navigator.ts`);
     `generator.ts` still puts the program together.
   - Every Pybricks name it uses is cited in `src/lib/blocks/pybricks.ts`.
   - Blockly's built-in blocks are used for conditions, loops, numbers, text and variables. Their
     Python is replaced where MicroPython differs (`math_change`, which imports `numbers`).
3. **Devices are typed Blockly variables.**
   - The "set up" block holds one block per device, with its name, port, and (for motors) its
     forward direction.
   - Other blocks choose a device by name.
   - The toolbox offers the next free port of the maintainer's bench layout. New blocks name the
     first device of their type. ➡️ Since 2026-12-19, a program with a robot gets the robot's
     ports instead (`newSetupPort` in `toolbox.ts`; [ADR 0016](0016-robots-and-mats.md), the
     amendments "new sensor blocks take the robot's ports" and "new motor blocks take the
     robot's ports"); without a robot, as here.
4. **The generated program has a fixed shape:** Config (ports), Setup (hub, devices, timer, and
   variables starting at 0), then Main. The hub code rules apply as follows:
   - **Rule 1:** when any motor is set up, Main runs inside `try`/`finally`, and `finally` stops
     every motor. Stop raises `SystemExit` in the program, so `finally` runs.
   - **Rule 2** (catch `OSError` around controller reads): there are no controller blocks yet.
     Milestone 5 adds them and must keep this rule. ➡️ Added 2026-11-06 by
     [ADR 0012](0012-controller-blocks.md), which keeps it (its decision 4, `read_controller()`).
   - **Rule 3:** ports are the Config section. Numbers typed into blocks stay where they are: the
     block is where a block programmer tunes them, and turning each into a named constant would
     make the Python harder to read. A named value is a variable.
   - **Rule 4:** ports appear only in Config; the program uses device names.
   - ➡️ **The shape grew later:** Helpers ([ADR 0010](0010-simple-blocks.md)); Functions, Shared
     variables, and one file per tab with `setup.py` ([ADR 0013](0013-block-tabs.md)); and a
     program with "at the same time", "when" or "Where am I" blocks makes `main()` async and
     runs it with `run_task`, inside the same `try`/`finally` ([ADR 0025](0025-tasks.md),
     [ADR 0027](0027-navigation.md)). `generator.ts` is where the shape is made.
5. **Problems disable Run** until they are fixed. They are shown in a list and as warnings on the
   blocks:
   - a device that is used but not set up;
   - two devices on one port;
   - a device set up twice;
   - a missing or second "when the program starts" block.

   The Python is still shown while there are problems.

6. **The Python is visible beside the blocks.** It is read-only, with Copy and "Edit as Python" (renamed **Open in Program page** by [ADR 0014](0014-python-editing-on-blocks-page.md), which added editing the Python on this page),
   which opens it on `/program`.
7. **Run works exactly as on `/program`.** The program is compiled in the browser and uploaded
   through `HubConnection` ([ADR 0007](0007-ble-transport-writes.md)), and output goes to the
   same Monitor and Plotter. The "plot" block prints `name: value`, which the plotter draws.
   ➡️ Run still sends the Python shown. Two other copies came later, each refused for Run by
   `src/lib/pybricks/upload.ts`: the marked copy that only the simulation runs, Step by step
   ([ADR 0028](0028-step-through-a-run.md), 2026-12-08), and the hub's debug copy that only the
   Debug button sends ([ADR 0036](0036-debug-on-the-real-hub.md), 2026-12-18).
8. **The workspace is saved in the browser** after every change. Saved data that cannot be loaded
   falls back to the starter program, with a notice.
9. **Not in this first set:**
   - **Tasks** (`multitask`): inside `run_task`, sensor reads and motor moves return awaitables
     and must be awaited
     ([`pb_type_async.c#L113-L151`](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/pybricks/tools/pb_type_async.c#L113-L151),
     [`pb_type_device.c#L86-L130`](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/pybricks/common/pb_type_device.c#L86-L130)),
     so tasks need their own generator mode.
     ➡️ Proposed 2026-12-06 in [ADR 0025](0025-tasks.md), with that mode only for programs that
     use the new blocks; waiting for the maintainer. ➡️ **Accepted 2026-12-07 (PR #179) and
     built:** the simulation's `run_task` (15a, PR #172), "at the same time" (15b, PR #181) and
     the "when" blocks (15c, PR #189); `tasks.ts`, `async-python.ts`, `events.ts`.
   - Controller blocks (milestone 5), functions, and lists. ➡️ Controller blocks built 2026-11-06
     ([ADR 0012](0012-controller-blocks.md)); functions the same day
     ([ADR 0013](0013-block-tabs.md)); lists are still not offered.

## Consequences

- `/blocks` loads about 0.8 MB of extra JavaScript; other pages do not load it. (➡️ The Learn
  pages' block editors load it too, on demand, as decision 1's pointer says.)
- **Tests:**
  - every generated test program is compiled with the real compiler;
  - the starter program's Python is compared line for line;
  - Blockly runs headless in Node with `jsdom`, a development dependency only. Blockly's package
    maps `jsdom` to `false` for browsers, so it is never shipped.
- **Hardware checks** are a checklist in [compatibility.md](../compatibility.md#blocks-checks-milestone-4).
- **Upgrading Blockly:**
  - check the `jsdom` peer range and the media file list;
  - check that the built-in blocks' Python still imports nothing MicroPython lacks;
  - check that no `eval` appears.

## Amendment, 2026-11-05: a full-window editor

After the first run on a hub, the maintainer reported that the block area was too narrow: a child
who tried it preferred MakeCode and Minecraft Education, where the blocks fill the screen. The
maintainer asked for the changes below, which replace decision 6.

- **The block area fills the window.** `/blocks` has its own slim top bar (view switch, Start
  over, Run, and a Connect button in the corner) instead of the site header, the hub card and the
  page text. The page does not scroll.
- **Python is a panel that opens and closes** beside the blocks (a sheet over them on phones), and
  a **Blocks | Python** switch shows the Python alone, filling the window, like Minecraft
  Education. The Python stays read-only; Copy and "Edit as Python" are unchanged. The choices are
  remembered in the browser. ➡️ **Changed 2026-11-07 by
  [ADR 0014](0014-python-editing-on-blocks-page.md):** the panel's **Edit** makes the open tab's
  Python editable, and "Edit as Python" became **Open in Program page**.
- **The introduction folds away.** It shows for five seconds after the page loads (longer while the
  pointer or focus is in it), then folds up; a chevron opens it again. It also carries the footer's
  notices. ➡️ **Removed 2026-11-08** (PR #45, when the Docs came): the blocks get the whole
  window, and the page links to the Blocks guide in the Docs instead.
- **The Monitor and Plotter open in a drawer** at the bottom, side by side when both are open.
  While closed, their buttons show how many lines arrived and whether the plot has new values.
- **A device bar above the blocks** shows what is plugged into each port, with live values
  ([ADR 0009](0009-live-device-values.md)).

## Amendment, 2026-12-30: a category's blocks on a phone, in columns (accepted 2026-12-30)

On a phone the categories are a row above the program, and Blockly lays all of a category's blocks
in one row under them, its hints in that row too. At 390 wide, ten of the nineteen categories that
have blocks opened with a sentence and not one whole block; Movement and Motors were two of them.

- **A hint stands above its own blocks**, and blocks that are low stand under one another, in columns
  as high as half the program's window (`src/lib/blocks/phone-flyout.ts`, over Blockly's own flyout:
  only where things stand changes, so dragging down still takes a block out and dragging sideways
  still scrolls). Movement shows three whole blocks at once instead of none.
- **Advanced opens in the same row** as the other categories. Its six groups stood under one another
  and took 130 px of the program's height for as long as it was open.
- A Learn level on a phone keeps its one row: its few blocks are always open, over the program.
- Nothing changes on a wider window.

## Amendment, 2027-01-02, evening (proposed): a program built with a finger

Two things stopped somebody on a phone in the second unit, seen with fresh eyes on the site of that day.

- **A swipe along the toolbox's blocks moves them, also when the finger lands on one.** Blockly 13.5 takes
  the block under the finger whichever way the finger goes, and let go over the toolbox the block is thrown
  away: nothing seemed to happen. In a level the blocks fill their row, so "repeat", off its right end, could
  be reached by the thin scroll bar only. Now a finger that goes along the row (within 30° of it) scrolls, and
  one that goes toward the program takes the block out, as Blockly did until version 12
  (`src/lib/blocks/toolbox-swipe.ts`). A mouse drags as before. The amendment of 2026-12-30 above says
  "dragging sideways still scrolls": that was true between the blocks only.
- **Add puts a block inside too.** Add to the program always put a tapped block under the last one, so an
  empty "repeat" could be filled by dragging only. When the program ends with a block that holds others, the
  card has two buttons, each with a little drawing: **Add inside** and **Add below**
  (`programInside` in `src/lib/blocks/help/join.ts`). Inside means after what it holds already. Under "repeat
  forever" nothing can go: there is then Add inside alone. In every other case the card is as it was.

`scripts/e2e/blocks_by_finger.py` checks both on a phone, a tablet and with a mouse.
