# Instructions for AI coding agents

This file is for AI coding agents (Claude Code and similar) working in this repository. Human
contributors: see [CONTRIBUTING.md](CONTRIBUTING.md).

MatPilot is a browser-only, block-based programming and control web app for LEGO SPIKE Prime hubs
running Pybricks firmware. Tested firmware baseline: Pybricks v4.1.3 (moved from v4.0.1 on
2026-11-08; a baseline, not a hard
requirement). Read [docs/architecture.md](docs/architecture.md) and the ADRs in
[docs/adr/](docs/adr/) before changing structure. Do not revisit an accepted ADR without being asked.

## Commands

The toolchain runs in Docker ([ADR 0005](docs/adr/0005-containerised-toolchain.md)). Do not
install Node.js or pnpm on the host. Run scripts through the `dev` service:

```sh
docker compose run --rm dev pnpm lint        # ESLint with zero warnings, plus Prettier check
docker compose run --rm dev pnpm typecheck   # next typegen && tsc --noEmit
docker compose run --rm dev pnpm test        # Vitest
docker compose run --rm dev pnpm build       # static export to out/, then scripts/verify-export.mjs
docker compose run --rm dev pnpm format      # Prettier write
docker compose up dev                        # dev server, http://localhost:3300
docker build --target export --output type=local,dest=out .   # the checks above, then out/
python3 scripts/e2e/run.py out               # the browser checks on out/ (on the host: needs Chrome)
```

**Docker networks:** every network in `compose.yaml` pins exactly one `/24` subnet (the default
network uses `10.210.120.0/24`, overridable with `MATPILOT_SUBNET`). Never add a network without a
pinned subnet, never use `192.168.0.0/16` or `172.16.0.0/12`, and never `docker network create`
without `--subnet`. Docker's automatic allocation once handed this project a range that contained a
home network and cut those devices off from the host. CI enforces the rule.

Run all of `lint`, `typecheck`, `test`, and `build` before calling a change done. Node.js 26.13.0
(`Dockerfile`, `.nvmrc`) and pnpm 12.16.1 (`Dockerfile`, `packageManager`) must stay in agreement;
CI checks this.

CI also runs the browser checks (`scripts/e2e/`, job `browser`) on every pull request, over ten
machines (`run.py`'s seconds share them out). **Merge only when the job `All checks` is green**
(CONTRIBUTING.md, "What a pull request must pass"): it stands for every check, and a new job goes in
its `needs` and its list. A new one goes on the list in `scripts/e2e/run.py`, which stops when it is missing.
They all use Chrome; `scripts/engines/run.sh out` (job `safari`) looks at every page and dialog in
Safari's engine beside it ([scripts/engines/README.md](scripts/engines/README.md)): run it after a
change to a page's layout.

## Hard constraints

1. **Browser-only.** No backend of any kind: no server, API routes, Route Handlers, Server Actions,
   middleware, `getServerSideProps`, or databases. All logic runs in the browser.
2. **Static export only.** `output: 'export'` stays in `next.config.ts`; `out/` must deploy to any
   static host unchanged. Do not use the default `next/image` loader (`images.unoptimized` stays
   `true`).
3. **No runtime requests to third-party origins.** No CDN scripts, remote fonts, analytics, or
   telemetry. Self-host every asset. `scripts/verify-export.mjs` and the production CSP meta tag
   enforce this; do not weaken either. The policy is written once, in `src/lib/csp.ts`; the
   preview image also sends it as an HTTP header (`docker/security-headers.conf`, kept equal by
   `src/lib/csp.test.ts`), which is what holds the Web Workers to it, and Cloudflare Pages sends
   the same headers from `out/_headers`, made from that file by the build
   (`src/lib/hosting/headers.ts`, [ADR 0032](docs/adr/0032-cloudflare-pages.md)): change a header
   in `docker/security-headers.conf` only. **Two exceptions, both in
   `connect-src`:**
   - `https://api.github.com` ([ADR 0011](docs/adr/0011-save-load-github.md)), which the page
     calls only when the user saves or loads a block program on GitHub (the GitHub client in
     `src/lib/github/`);
   - the AI helper's providers ([ADR 0015](docs/adr/0015-ai-helper.md)):
     `https://api.anthropic.com`, `https://api.openai.com` and `https://api.deepseek.com`, called
     only after an adult has turned the helper on with their own key, and only when Ask is
     pressed (`src/lib/ai/`; the list is `src/lib/ai/providers.ts`).

   `verify-export.mjs` pins the CSP's sources to exactly these, and a unit test keeps its list
   equal to `providers.ts`. Add no other origin without a new ADR. (`media-src` also allows
   `blob:`: the page's own lesson clips held in memory, [ADR 0030](docs/adr/0030-lesson-videos.md)
   D10; that is no other origin.)

   A link a person follows is not a request: other sites' pages are in `src/lib/links.ts`.
   **Links to YouTube are to MatPilot's own videos only, from `src/lib/videos.ts`**
   ([ADR 0034](docs/adr/0034-links-to-our-own-videos.md)): the one list, and the one function that
   makes a watch address from an id on it; a new tab with `rel="noopener noreferrer"`, never an
   embedded player or a picture from YouTube. `videos.test.ts` fails on a YouTube address anywhere
   else in `src/`, and `verify-export.mjs` check 9 on any other link to YouTube in the built pages.
   An id may go on the list any day before, while its video is private (**never unlisted**: the
   repository is public). The pages link to it from the first build after YouTube says it is public
   ([ADR 0051](docs/adr/0051-films-follow-youtube.md)): `scripts/videos-public.mjs` asks before each
   build of `main` and `dev`, and `.github/workflows/videos.yml` about every ten minutes, which has `main`
   built again when a film has come out. Never a film's day in the site, never a question to YouTube
   from a page. Pages read `MATPILOT_VIDEOS` (public), never `LISTED_VIDEOS`.

4. **One service worker, `src/lib/offline/sw.ts`** ([ADR 0024](docs/adr/0024-offline-app.md)):
   it keeps this site's own files, listed with their hashes in `out/offline-files.json`
   (`scripts/offline-files.mjs`), only on a device that asks for the copy, and answers only this
   site's own `GET` requests. Never cache or answer a request to another origin, nor for the
   lesson clips in `/lessons/` ([ADR 0030](docs/adr/0030-lesson-videos.md)); no push, no
   background sync. `verify-export.mjs` checks 7 and 10 and `scripts/e2e/offline.py` hold it to
   this.
5. **English only** for all code, comments, identifiers, documentation, and commit messages.
6. **Conventional Commits** for commit messages (`feat(ble): ...`, `fix(compat): ...`, `docs: ...`).
7. **Millimetres** for every spatial unit ([ADR 0004](docs/adr/0004-millimetre-units.md)).

## Pybricks facts must be cited

**Never state a Pybricks API, protocol, UUID, command, firmware string, or behaviour without citing
the upstream source**, as a GitHub permalink that includes a commit hash, in the code comment or doc
where the claim is made. The primary sources are:

- https://github.com/pybricks/pybricks-micropython (firmware; protocol in `lib/pbio/include/pbio/protocol.h`
  and `lib/pbio/src/protocol/`)
- https://github.com/pybricks/pybricksdev (reference tooling)

The protocol subset MatPilot uses is already documented, with citations, in
[docs/protocol/pybricks-ble.md](docs/protocol/pybricks-ble.md). Extend that page (same commits, or
re-cite everything) before code uses another command, event, or flag.

A claim verified on hardware instead must say so, with hub, firmware version, browser, OS, and date.
If the upstream source cannot be found or is ambiguous, **stop and report what is missing**. Do not
guess, and do not rely on memory, blogs, or third-party tutorials. Ported constants also need an
entry in [NOTICE](NOTICE).

## Code organisation

- `src/lib/` is **framework-agnostic TypeScript**: no React, no Next.js (ESLint enforces this). All
  Web Bluetooth and Pybricks protocol code lives here:
  - `src/lib/ble/`: Bluetooth transport and the hub probe; `hub-connection.ts` also connects over
    a USB cable through `src/lib/usb/`; `run-guard.ts` keeps anything from starting on the hub for a
    second after Stop or a program's end (ADR 0007, amendment of 2026-12-22): code that starts a
    program asks it first (`mayStart`, as `useHubRunner` does), and the page shows its button off with
    `aria-disabled`, never `disabled`, since a press during the wait begins it again. A page or
    dialog that goes away calls `leave()` (STOP waits its turn, then the link is cut; the next
    connection waits in `letting-go.ts`), never `dispose()`, which is for a closing tab
  - `src/lib/usb/`: the USB link for hubs on Pybricks v4.1.1 or newer
    ([ADR 0018](docs/adr/0018-usb-connection.md)): Web Serial, SPIKE-variant COBS frames
    (`cobs.ts`, ported from the firmware), the messages and one request at a time
    (`serial-link.ts`), and a fake hub for tests. Its Pybricks facts are in
    [docs/protocol/pybricks-usb.md](docs/protocol/pybricks-usb.md), cited at v4.1.3; extend that
    page before code uses another USB message
  - `src/lib/pybricks/`: UUIDs (single source of truth: `uuids.ts`), version parsing, baselines
  - `src/lib/compat/`: browser compatibility checks, and the note a browser too old for the site
    shows (`too-old.ts`, a script in every page's `<head>`, fetches `public/too-old.js`). **The oldest browsers the site is built
    for are package.json's `browserslist`** (docs/compatibility.md, "How old a browser may be"):
    `verify-export.mjs` check 11 fails on syntax they cannot read; a regular expression that looks
    behind itself (`(?<!…)`) is one, and the build cannot rewrite it. What they read but do not
    have is stood in for by `src/lib/mats/older-browsers.ts` (pdf.js) and
    `src/lib/blocks/older-browsers.ts` (Blockly in Firefox 115: `editor.ts` imports it first).
    Also which app's own browser the page is open in (`in-app.ts`,
    [ADR 0049](docs/adr/0049-opened-inside-another-app.md)): LINE, Facebook and the rest keep a
    child's work in the app and save no file, so `InAppNotice.tsx` says it once above Learn, a level
    and the Blocks page, with documented ways out only. Every file is saved through
    `src/hooks/downloadFile.ts`, whose answer `false` means "not saved here" (`RefusedFile.tsx` says
    why): never say it was saved then. `scripts/e2e/in_app_browser.py`
    What the page's address decides is `address.ts` ([ADR 0057](docs/adr/0057-a-copy-for-a-school.md)): at a plain
    `http://` address in a room browsers give no Bluetooth, USB, clipboard, `crypto.subtle` or service worker. A
    feature that needs one says that it is the address, never the browser. `scripts/e2e/school_copy.py`.
  - `src/lib/monitor/`: stdout line splitting, the monitor log, and the plotter's parser and scale
  - `src/lib/program/`: example programs for the Program and Monitor page (each cited)
  - `src/lib/blocks/`: the block editor ([ADR 0008](docs/adr/0008-block-editor.md),
    [ADR 0010](docs/adr/0010-simple-blocks.md), [ADR 0012](docs/adr/0012-controller-blocks.md),
    [ADR 0013](docs/adr/0013-block-tabs.md)):
    Blockly block definitions (the detailed blocks in `definitions.ts`, the simple blocks in
    `simple-definitions.ts`, the Controller blocks in `controller-definitions.ts`, the function
    blocks in `functions.ts`, the shared-variable blocks in `shared.ts`, "switch on" in
    `switch.ts`, "when ⟨question⟩" in `events.ts` (ADR 0025 D1 C: a stack of its own, each an
    `async def when_1()` run beside `main()` by `run_task(multitask(…, race=True))`), "at the same
    time" in `tasks.ts` (ADR 0025: a program that uses it, or a robot's
    in a team, runs with `run_task`, its Python made async by `async-python.ts`, whose list of the
    calls that give something to await is cited there: a new block that calls another Pybricks
    method that waits must be checked against it; a place cut short stops the motors its blocks
    use and those the blocks of your own it calls command, `movesOfCalls` in
    `generator-context.ts`, so a new block that only sets a motor's or the robot's speed passes
    `'settings'` to `portDevice` or `robotName`), the Messages blocks in `messages.ts` (ADR 0026
    D3: Pybricks' `BLERadio`, robot A's or B's channels from `GenerateOptions.radio`), the "Where am I" blocks in
    `navigator.ts` (ADR 0027 step 17b: `navigator()`, a task beside `main()` as a "when" block is,
    adds the wheels' distance along the gyro's heading and puts x or y right at the "a line at"
    blocks' lines, where the program's robot says its colour sensors are; it prints `@nav` lines;
    MicroPython's `math` has no `hypot`), ⊕ on the
    motor blocks (more motors at once) in `more-motors.ts`, the search box
    in `search.ts`: give a new block other words there if a child would look for it by another
    name), saved programs brought up to date as they open (`upgrade.ts`: when a block type is
    removed or renamed, convert it there so programs that used it still open), their picture fields
    (`fields/`), toolbox, themes, tabs (`tabs.ts`: tab names, and the registry that lets a block
    see the other tabs), a little picture before each category's name (`category-pictures.ts`, drawn
    by `toolbox-category.ts`: **a new category needs one**, and the test says so), copy and paste between tabs (`clipboard.ts`), and the Python generator,
    which makes one file per tab with functions plus `setup.py`. A variable or a list may have a name
    in any language: its Python name is Blockly's, cut where the hub's compiler would refuse it
    (`python-names.ts`). Every Pybricks name a block generates
    is cited in `src/lib/blocks/pybricks.ts`; add the citation there before adding a block.
    A block's help card (`help/`, the maintainer's ask of 2026-12-14) replaces Blockly's tooltip
    for blocks: Every block's words in the site's language (`help/texts.ts`, the Thai through
    `useBlockHelp`), its Python, and a small moving picture of the block's own values: every
    block has one (`help/scene.ts` picks it, the first blocks drawn by `help/draw.ts`, the rest by a
    group in `help/scenes/`, drawn with `help/kit.ts`; still when the device asks for less motion;
    no words in a picture). **A new block needs a picture**: `help/all.test.ts` fails until its
    group draws it; see the pictures with `scripts/help-pictures/` (build.mjs, shoot.py).
    The card stays wholly inside the window and never covers its block (`help/place.ts`, the
    maintainer's ask of 2026-12-15; `scripts/e2e/block_help_place.py`): Blockly 13 puts its
    tooltip box inside the workspace, which cuts it off, so the card is fixed to the window and
    moved right after Blockly places it. On a touch screen (`help/sheet.ts`, 2026-12-15;
    `scripts/e2e/block_help_touch.py`) a tap on a toolbox block shows the card as a sheet, with
    Add to the program (Blockly's `Gesture.doBlockClick` wrapped for a touch's tap only:
    `help/gesture.test.ts` names the Blockly internals it reads), the block menu has "What does
    this block do?" first, and a tip shows once; a mouse is unchanged.
    On a phone a category's blocks stand in columns with their hint above them (`phone-flyout.ts`,
    ADR 0008, amendment of 2026-12-30; `scripts/e2e/blocks_phone_columns.py`).
    A warning's bubble spaces its lines so Thai's marks never meet (`bubble-text.ts`, wrapping
    Blockly's `TextBubble.createTextFragments`; `bubble-text.test.ts` names what it wraps), and
    is in a normal weight on the Thai site (`globals.css`; ADR 0029, "Thai in the blocks' small
    text"; `scripts/e2e/block_bubble_lines.py`).
    **What is said about a program goes through `sentenceText`, never `blockText`** (ADR 0029,
    "What is wrong, in the page's language"): a problem, a warning, the Python editor's messages
    are in the page's language with the blocks they quote as the blocks read; `blockText` is for
    the words on a block, in the toolbox and in menus (`sentences.test.ts`).
    Blockly is browser-loaded lazily (`editor.ts`): no page may import it, or a module that
    does, statically (`src/app/page-imports.test.ts`), so a block-type name that code outside
    the editor needs goes in `names.ts`, which imports nothing. The generator also runs headless in tests,
    where every test program must compile with the real compiler. **What a saved program holds is
    never code** (a security review of 2026-12-22): a text goes into the Python through
    `quoteText` (`generator.ts`: control characters as escapes), a name or a comment through the
    generator's own cleaning, a block's saved state is checked as it loads (`upgrade.ts` refuses
    the blocks of Blockly's gear bubbles, `HELPER_BLOCKS`), and blocks whose Python cannot be made
    give `failedProgram`, one problem that stops Run, never an exception. `fuzz.test.ts` puts a
    mark in every field and every part of the saved state of every block there is, found by
    asking the blocks, so a new block is covered with nothing to add. Keep the detailed blocks: the
    simple blocks sit beside them, not instead of them.
  - `src/lib/hub/picture.ts`: the one picture of the SPIKE Prime hub and where its lights, button and
    ports are in it, for whatever shows a hub (the port pickers, the light window, the help
    pictures, a run's view; the maintainer's ask of 2026-12-30). It, and the motor and sensors on
    the blocks (`PART_PICTURES` in `blocks/fields/images.ts`), are drawn from their LDraw parts by
    `scripts/part-pictures/` into `public/parts/`, as are the Robots page's motors, wheel, sensors and
    robot (`src/components/robots/part-pictures.ts`): never draw a hub by hand, never show LEGO's logo,
    and keep the sensors white, so that they are seen on a block's colour.
  - `src/lib/blocks/from-python/`: the Python of a tab turned back into its blocks
    ([ADR 0014](docs/adr/0014-python-editing-on-blocks-page.md)), and `python-editor.ts`, the
    editor for it (CodeMirror 6, loaded only when Edit is pressed). **Every block needs a reader
    in `from-python/reader.ts`:** when you add a block or change the Python it makes, change its
    reader in the same change. `from-python/tab.test.ts` reads every toolbox block back and fails
    when the Python differs. Give the block a word in `from-python/vocabulary.ts` too, so the
    editor suggests and explains it; its example must become the block (the test checks).
    `python-colors.ts` colours Python (VS Code-like) for the editor and the read-only view.
  - `src/lib/devices/`: live device values ([ADR 0009](docs/adr/0009-live-device-values.md)): the
    reader that `HubConnection.runInRepl()` pastes into the hub's REPL (`hub-source.ts`; every
    Pybricks name it uses is cited there, and tests compile it with the real compiler) and the
    parser for its `@mpv` lines. The reader only reads; it must never move a motor or change a
    light, sound or display.
  - `src/lib/debug/`: Debug on the real hub, the Blocks page's Debug button
    ([ADR 0036](docs/adr/0036-debug-on-the-real-hub.md)): the hub's own debug copy, made from the
    simulation's marked copy (`copy.ts`: `_mp_dbg` markers, `_mp_dbg.py` beside the files, the
    devices handed over where Setup makes them; **each file less its debug lines is the plain
    file**, which `copy.test.ts` checks for every toolbox block), its MicroPython helper
    (`hub-module.ts`: every Pybricks name and fact it uses is cited there; it pauses with every
    motor held, reads one-letter commands from stdin and the hub's right button, and never
    awaits), the `@stp` lines it prints (`lines.ts`; the Monitor hands them over and hides them),
    and the page's session (`session.ts`: its commands go as stdin through
    `HubConnection.writeStdin`). The hub's upload refuses `_mp_dbg` unless Debug sends it, and
    `_mp_step` always (`src/lib/pybricks/upload.ts`)
  - `src/lib/hwtest/`: the hardware test page's session, steps, and report (the steps mirror
    docs/compatibility.md; it reuses the read-only hub probe and adds no Bluetooth code)
  - `src/lib/controller/`: the Xbox controller as block programs report it
    ([ADR 0012](docs/adr/0012-controller-blocks.md)): the `@xbx` lines, their button order (the
    generator writes the same list), and the state the Controller pane shows. The hub reads the
    controller; the page only displays it. `tape.ts` is a driver's recording of the controller,
    which the simulation's `XboxController` plays back in a Learn level (ADR 0022, unit 8);
    `recorder.ts` makes one from a controller plugged into the computer (the Gamepad API, read in
    `useGamepad`), and `preview.ts` moves the robot roughly while it is recorded.
  - `src/lib/robots/`: robot profiles ([ADR 0016](docs/adr/0016-robots-and-mats.md)): the
    profile and its `.matpilot-robot.json` file (`profile.ts`), its speeds by the firmware's
    rules (`motion.ts`, every Pybricks fact cited there), short drive-base programs
    (`drive-program.ts`, cited), the Python helpers that find a line, shared by the simple
    blocks and a path's program (`line-program.ts`, cited; ADR 0021), the calibration helper's
    two programs and corrections
    (`calibrate.ts`; its dialog runs them through `useHubRunner`), its shape and turning circle
    (`shape.ts`), the arrows that show on the Robots page's drawing
    what each box measures (`measures.ts`) and what is still to be measured on a robot made there
    (`to-measure.ts`, marks kept in this browser, never in the robot; both 2026-12-30: a new length
    needs its arrow, its moving picture in `src/components/robots/measure-pictures.tsx`, which begins
    and ends at rest, and its place in `MEASURES`), what a robot that
    drives the wrong way has the other way round, from what it did (`wrong-way.ts`), competition rules checks with quoted rules (`rules.ts`), and which of a LEGO
    model's motors and sensors is on which of the hub's ports (`hub-ports.ts`,
    [ADR 0037](docs/adr/0037-ports-from-the-hub.md): the classes, the match, the steps as a
    reducer given each live values reading and the time, the result rows and the new choices;
    it only watches the readings, never writes to the hub; the LEGO model dialog's Fill in from
    the hub… is `src/components/robots/HubPortsPanel.tsx` through `useHubPorts`, with
    `scripts/e2e/robots_hub_ports.py` and its pretend hub `fake_ports_hub.js`). Frames: ROBOT
    (origin between the drive wheels, +x forward, +y left) and MAT (origin bottom-left, +x right,
    +y up), counter-clockwise positive; Pybricks turns clockwise positive, so negate at the
    boundary. A program keeps a copy of its robot in its meta (`blocks/program-meta.ts`), and
    `generateTabs(tabs, { robot })` takes the drive base from it; "set movement motors" and "set
    wheel size" still win. The Blocks page always shows the ports a program will use, offers a
    robot to a program with none and asks before Run, and a new program starts with the robot
    last opened (`blocks/program-robot.ts`, ADR 0016's amendment of 2026-12-18); an opened
    program keeps exactly its own robot, none included. A sensor block the child adds takes its
    port from the program's robot, the one on its left of two (`newSensorPort` in
    `blocks/simple-toolbox.ts`, `newSetupPort` in `blocks/toolbox.ts`; ADR 0016's amendment of
    2026-12-19), and a motor block its other motor (the claw), never a wheel (`newMotorPorts`;
    ⊕ reads the robot through `TabActions.programRobot`, which a Learn level leaves empty; ADR
    0016, amendment "new motor blocks take the robot's ports", `blocks/motor-ports.test.ts`), and
    a port picker names the robot's ports in the blocks' language, the value staying the letter
    (`robotPortNames`, `FieldPortList` in `blocks/fields/port.ts`, `blocks/port-names.test.ts`): only
    the toolbox's flyouts, and ⊕ when pressed, may choose a port from the robot; opening, paste,
    Undo, Python read back and a hand-over keep a block's port (`blocks/sensor-ports.test.ts`).
    After another robot is chosen, the page offers "Move these blocks to …'s ports?" beside the
    ports, never moves them by itself, and not after No robot: each port to the new robot's port
    for the same thing, only where certain (`robotPortMoves`, `blockPortMoves` in
    `blocks/program-robot.ts`), every port field in every tab (`blocks/port-fields.ts`), as one
    group of events (one Undo; ADR 0016, amendment "move the blocks to another robot's ports").
  - `src/lib/geometry/`: rectangles that may be turned, and inside/overlap tests (from
    lumduan/wro-2026), for robots and mats.
  - `src/lib/mats/`: mats ([ADR 0016](docs/adr/0016-robots-and-mats.md)): the mat, its areas and
    the robot's pose (`mat.ts`, MAT frame), a PDF's real size from its TrimBox (`pdf-box.ts`),
    drawing it with pdf.js (`picture.ts`, loaded only on demand; its worker and decoders are
    served from `/vendor/pdfjs/`, the worker made from `pdf-worker.ts` by
    `scripts/vendor-assets.mjs`: pdf.js's build for older browsers, on the page and in the worker,
    after `older-browsers.ts`), IndexedDB storage
    (`store.ts`), the robot on a mat (`pose.ts`), and a path made on the mat's Path tab made into
    moves (`path.ts`: points tapped forward or backward, and drives, turns, waits and speeds of
    its own, each the simple block it becomes, and "To a line", planned from the mat's picture
    (ADR 0021); `lines.ts`: the lines on a mat, picked on its picture and measured on the real
    mat, one set per robot; `path-edit.ts`: the list being edited and how it is
    kept per mat in this browser; `path-handles.ts`: the turn dial's and drive handle's
    arithmetic; the Blocks page adds them as blocks through `src/lib/blocks/incoming.ts`, and a
    new kind of move needs its block there too), and an area's colour: the one chosen, a name from
    `src/lib/palette.ts` (the made levels' colours too; a file holds the name, and anything else is
    dropped as it is read), else the mat's own there (`area-colour.ts`). In 3D the areas are a picture
    laid on the mat (`areas-picture.ts`), for the eye only: the sensor never reads it, and its looks are
    `.mat-area`'s in `globals.css`, kept the same by its test. The side panel's pictures and
    their colours are `src/components/mats/panel-pictures.tsx`: a new tool, kind of area or move needs
    one there. The bar over the mat (`PathBar.tsx`) is there only where the panel is under the mat
    (`usePanelBelow`); the panel has everything it has.
  - `src/lib/ldraw/`: a robot from its LEGO model ([ADR 0017](docs/adr/0017-lego-part-builder.md)):
    reading an LDraw `.ldr`/`.mpd` with its submodels (`model.ts`), BrickLink Studio's names for parts the LDraw library calls otherwise, each with its evidence, how to tell a Studio export, and the colours Studio gives the hub and motors (`studio.ts`: a name that means another part in LDraw changes only in a Studio export), every part's size from the size
    table and the SPIKE parts' facts (`parts.ts`: the motors' shafts, the sensors' fronts, the
    wheels, each read from the part's LDraw file and checked against the table by a test), the
    robot profile worked out in the ROBOT frame (`robot-from-model.ts`; LDraw is right-handed with
    −Y up, so left = up × forward), the profile with the child's ports, and the moving parts following their motor's port when it changes (`apply-model.ts`; ADR 0037 D7), its moving parts' boxes and axles and its body's boxes for the physics (`moving.ts`, ADR 0020 13c; the example claw robot and game block are `fixtures/`, and `claw-build.test.ts` checks that the robot is pinned together, holds its hub and motors on pins along more than one line, keeps the claw's axles from sliding, and that the claw works as built, by the library's holes, through the tests' `test-connections.ts`; its building guide is laid out from `scripts/build-guides/claw-bot/claw-bot-guide.ldr`, the same parts in the order a child builds it, made by `scripts/build-guides/guide_model.py` and checked by `guide-model.test.ts`), how its parts hold together by the holes the library draws, and whether each moving part turns with its axle and a motor turns it (`connections.ts`: the Robots page's axle check, ADR 0020, reading the files the 3D view packed), its weight from its parts' published weights, each with its page, and their size for the rest, and where that weight sits (`weights.ts`, ADR 0020 D6 as amended 2026-12-01; replace a figure when the part is weighed), whether the robot stands on its wheels and what else touches the floor, and what tips it over when its drive base stops, starts or turns at its own rates, on the support polygon those make (a triangle with a ball caster), with a load it carries counted in (`balance.ts`: the Robots page's balance note and its With a load, ADR 0020 as of 2026-12-03 and 2026-12-18; the load is kept as `RobotModel.load`; `balance.test.ts` holds it to the research report's `tipcheck.py` tables; `claw-build.test.ts` checks by it that the example stands on its wheels and ball caster, and `fixtures/claw-bot-tipped.ldr` is the example as first built, which tipped), the
    model packed with every LDraw file it needs (`pack.ts`: three.js's LDrawLoader fails a whole
    model on one missing file, so nothing is left to fetch), how a packed model is read (`read-model.ts`:
    each part made once and the page given a turn between parts, through the loader's own caches, which
    `read-model.test.ts` names: read a model with it, never with `loader.parse`), and the 3D views (`view3d.ts`, the
    only module that imports three.js, loaded on demand: the model in the Robots dialog, and a run
    on a mat, ADR 0020 step 13b, through `useRunView3d`), and where a run's camera may go
    (`run-camera.ts`, the maintainer's ask of 2026-12-11: the middle of the view stays on the mat,
    the camera above it, neither too near nor too far; pressing a Learn level's chosen view
    again puts it back; `scripts/e2e/learn_camera.py`), where a sign over that view goes so that it
    does not cover the robot (`sign-side.ts`; `scripts/e2e/learn_near_miss.py`), and the Robots
    dialog's camera (`model-camera.ts`, asked for the same day: the middle of the view stays inside the model's box, neither too near
    nor too far, all the way round, the underside too; "Put the view back";
    `scripts/e2e/robots_camera.py`). In a run's 3D view the drive wheels turn as their motors did
    (the maintainer's ask of 2026-12-24, ADR 0020, "The wheels turn as the robot drives"): the
    engine keeps each wheel's own turn in every frame (`Frame.wheels`, read at a moment by
    `wheelsAt` in `src/lib/sim/wheels.ts`: never add an angle up while a run plays),
    `robot-from-model.ts` says which parts turn with a wheel (`turning`), and `gatherWheels` puts
    them in a group of their own before `mergeStill` joins the rest; `scripts/e2e/run_wheels.py`.
    **Where 3D cannot be drawn, or is slow, a Learn level is drawn from straight above**
    ([ADR 0054](docs/adr/0054-levels-without-3d.md)): `flat-view.ts` is a `RunView` as the 3D view is,
    chosen by `useRunView3d` (`useFlatView.ts` keeps why), so **what a run's view gains must be drawn in
    both**; the course robots from above are `public/parts/robots/` (`src/lib/learn/robot-top.ts`),
    taken again when a course robot changes. `scripts/e2e/learn_without_3d.py`.
    The size table, the shapes subset
    (`library/`, `shapes.json`), the colours and the library's licence files are in
    `third_party/ldraw/`, made by
    `scripts/ldraw-library.mjs` from a pinned LDraw release and served from `/vendor/ldraw/`: never
    edit them by hand, and keep NOTICE's LDraw section when moving to another release. A robot
    keeps its model (`RobotProfile.model`): `robotRecord` writes it to storage and robot files,
    `robotData` (a program's copy, and how robots are compared) leaves it out.
  - `src/lib/learn/`: the Learn course ([ADR 0022](docs/adr/0022-learn-course.md)): levels as
    data (`level.ts`, the units in `units/`, their order in `course.ts`), each level's mat drawn
    from shapes for both the colour sensor and the 3D view (`scene.ts`, `scene-picture.ts`), the
    course robot, the example claw robot with fixed ports, each device on its own side of the hub
    (left: wheel B, colour D, distance F; right: wheel A, colour C, claw E; until 2026-12-23 the left
    colour sensor was C and the right one D, and `old-ports.ts` changes a child's program from then
    over, once, as it is read: a new block that names a colour sensor's port goes in its list,
    which `old-ports.test.ts` checks) (`course-robot.ts`; a level's page reads
    each robot from one file with its 3D drawing packed, `robot-pack.ts`, made by
    `scripts/robot-packs.mjs` before `next dev` and `next build`: a new course robot in
    `COURSE_ROBOTS` gets one by itself; the site serves
    `fixtures/claw-bot.ldr` at `/vendor/learn/`; unit 12's levels say `robot: 'parking'`, the
    same robot with a distance sensor at its back on F, `fixtures/claw-bot-parking.ldr`, which
    `parking-build.test.ts` keeps equal to claw-bot.ldr plus its last step; project 2's say
    `robot: 'cruise'`, the same robot with the distance sensor at its front on F, looking forward
    from the claw motor's left side, `fixtures/claw-bot-cruise.ldr`, which `cruise-build.test.ts`
    keeps equal to claw-bot.ldr plus its last step, the claw out of its view; project 6's say
    `robot: 'bumper'`, the same robot with a touch sensor there on F, its button the robot's front,
    `fixtures/claw-bot-bumper.ldr`, checked by `bumper-build.test.ts`), the run's input (`run-input.ts`: its `LEVEL_SEED` makes "random integer" the same in every run of a level), a level with two robots (`partner`, ADR 0026: `team.ts` makes each robot's Python, with run_task and its radio channels, `check.ts`'s checkTeamRun checks the team's run, the page runs both in one worker, `runTeamOnMat` in `src/lib/sim/run.ts`, and the 3D view draws both, `partners` in `view3d.ts`), the goals
    checked from the run and the program's blocks (`check.ts`, `program.ts`), and progress in
    this browser (`progress.ts`), a level's program handed to the Blocks page to run on the
    real robot (`to-blocks.ts`), how many colour sensors the
    child's real robot has (`real-robot.ts`: one means the left one, D; the Blocks page is then
    handed a robot without the right one; `LevelCard.colour`, worked out from each level's own
    solution, says which levels need more: write `cards.json` again after changing a solution), and the blocks a level gives, which its Python may become when
    edited on the level's page (`offered.ts`; `offered.test.ts` types every level's solution as
    Python). **Watch how to pass** (the maintainer's ask of 2026-12-17; `watch.ts`): under a
    level's goal, the level's own solution (robot B's too) run once in the simulation's worker
    (`src/hooks/useWatchToPass.ts`, after the page's editor has loaded, kept per level for the
    page) and played in a small run view, looping (`src/components/learn/WatchToPass.tsx`, through
    `useRunView3d`): **never the program**, only the run's playback (`playbackOnly`: poses, pushed
    objects, the claw, the wheels), and its words and names are its own (`WatchToPass.test.ts` draws it for
    every level). A level opens with its button; a run that does not pass shows it, and it stays
    shown on that level (`LevelProgress.watch`, in the learner's progress) until put away; a
    competition table (`watchAfterFailOnly`) has no button before such a run (a challenge has one,
    the maintainer's ask of 2026-12-18); never
    on a guide or a predict level, nor a made level. It holds still while the child's own run
    plays; `scripts/e2e/learn_watch.py`. **Lesson clips** ([ADR 0030](docs/adr/0030-lesson-videos.md),
    the maintainer's ask of 2026-12-18): each unit's row on the map starts with its clip's tile
    (`src/components/learn/LessonClip.tsx`), never a level nor counted; it plays in a dialog, one
    MP4 per language with its voice in it (D5, the maintainer's decision of 2026-12-18, after an
    iPhone stuttered on a separate voice: never a voice file beside a silent picture again), in ONE
    `<video>` element with the captions of the site's language; a language change keeps the moment
    and puts the other file in the same element (`lessons/clip-element.ts`, `useLessonPlayer`). The clips are **not in git**: `lessons/clips.json` lists
    a GitHub Release's files with their sizes and SHA-256, and `scripts/lesson-clips.mjs` fetches
    and checks them (`public/lessons/`, gitignored, for dev, e2e and the preview image; CI's deploy
    job into `out/lessons/`). Never in the offline copy, and the service worker leaves `/lessons/`
    to the browser. Where a clip in a language plays from (`lessons/source.ts`, `useLessonSource`,
    D10): its saved copy; else the host's address where it answers range requests (matpilot.org);
    else its files fetched whole and checked (`*.pages.dev`, where an iPhone showed no picture),
    both played from `blob:` addresses; captions given as cues (`lessons/vtt.ts`); a failure says
    why, with one technical line for a screenshot (`lessons/diagnose.ts`, D11). Kept on this
    device on request, one language at a time (`lessons/saved.ts`, D8, the maintainer's ask of
    2026-12-18): Save for offline and Also save the other language in the player, a mark on the
    tile, Remove, and Save all / Remove all in the top bar's
    dialog for MatPilot on this device, in a cache of their own (`matpilot-lessons`). The clip about putting Pybricks on a hub (`INSTALL_CLIP`, no unit's, in a release of its own; `src/components/docs/InstallClip.tsx`) is on the home page and in Docs › Get started: when the installer changes, change the clip and `PybricksInstall.tsx`'s words together.
    The clips about using a page (`PAGE_GUIDES`, the maintainer's ask of 2026-12-28, in a release of their own) are behind How to
    in the top bar of Learn, Blocks, Robots, Mats, a level and the level maker (`src/components/PageGuide.tsx`, `scripts/e2e/page_guides.py`): they show
    those pages, so when a button a clip presses moves or changes its name, the clip is made again.
    A new unit needs its clip on the list (`lessons.test.ts`) and its 400 × 250
    picture in `public/lesson-thumbs/`; a new set of clips is a new release. `scripts/e2e/learn_lessons.py`.
    Levels made on the page ([ADR 0023](docs/adr/0023-make-your-own-level.md)):
    the level, its goals' words and its proof (`own-level.ts`: a level is proved when its maker passed it,
    and a fingerprint of what decides a pass undoes the proof when that changes), the blocks one may
    offer, by id (`own-blocks.ts`: a file never carries a toolbox, and its programs may hold only
    these blocks' types), its `.matpilot-level.json` file, checked as it is opened (`own-file.ts`),
    editing its mat (`own-edit.ts`), the levels kept in this browser (`own-store.ts`, through
    `useOwnLevels`), and a loaded level's proof run again in the simulation before it is kept
    (`own-proof.ts`, which imports Blockly: the page loads it only then); a made level can have
    versions of its mat and be a predict level (ADR 0023 D12, D13), be driven by a recording of
    the controller, have blocks of your own (`own-names.ts`: the Python generator's reserved
    words, kept in step by `own-names.test.ts`: when the generator gains a helper name, add it
    there), and be a guide (`own-guide.ts`: its links only to MatPilot's own pages) (D14-D16); `useMakeLevel` makes a new one for the map's two buttons (the picture at its top, `LearnGo`, and at Your levels); the pages are `/learn/make` and `/learn/play`, and the course's level page body
    is `LevelPlayer`, which plays both. The map shows each level as its 3D view (`public/learn-thumbs/`,
    taken by `scripts/docs-pictures/docs_pictures.py --thumbs-only`; `idea.ts` gives the words on
    it): retake a level's picture when its mat or the course robot changes. Adding or removing a
    level also means retaking the README's infographic (`readme_pictures.py --only infographic`,
    which counts the levels on the built site) and changing the README's counts:
    `readme-numbers.test.ts` fails, naming which number moved, until both agree with the course.
    **A new unit or project needs its little picture** in `src/components/learn/UnitPicture.tsx`
    (`UnitPicture.test.ts`): the map's rows, the column of units beside it and the round button on a
    phone (`UnitFinder.tsx`, `scripts/e2e/learn_find_unit.py`) show it.
    **The page has a change to the blocks a frame or two late.** A press outside the blocks brings it at once
    (`usePressCatchesUp`, `EditorHandle.catchUp`); code that starts something without a press calls `catchUp()` itself.
    **After a change to a level's layout** look at it in low windows too: `scripts/e2e/learn_low_window.py`, and
    `ONE_COLUMN` in `in-view.ts` is the style sheet's border between one column and two.
    **The four help tiles** (`HelpTile.tsx`, ADR 0022, proposed 2026-12-30): beside a level on a wide
    window, Watch, Hint, Think and Ask AI are one row of pictures (`tile` on each of the parts), what a
    press shows under all four (`.learn-help`: its wrappers are `display: contents`); in one column
    they are the buttons they were. A new way out for a stuck child is a tile there, never a row.
    **Ask your own AI** (the maintainer's ask of 2026-12-24; `ask-ai/`): under a level's hints, on a
    unit's row and on a project's page, a text to copy to an AI app of the learner's own choice; the
    site connects to nothing. `prompt.ts` makes it from the level's data, the program in the words on
    its blocks (`outline.ts`, which imports Blockly: loaded only then) and a run that did not pass
    (`run.ts`), at most 4,000 characters; its words are `askAi.*` in `en.ts` and `th.ts`, the
    instructions to the AI `askAi.p.how.*`. For what went wrong, `say-it.ts` has sentences to press for
    a child who has no words for it (`askAi.saw.*`): what can be seen on the mat, never why. **Never the answer:** `prompt.test.ts` makes every
    level's texts with the solution and hints made to throw when read. **A new unit or project needs
    its sentence, `askAi.idea.<id>`, in both tables.** `src/components/learn/AskYourOwnAi.tsx`,
    `src/hooks/useAskAi.ts`, `scripts/e2e/learn_ask_ai.py`.
    **The thinking helper** (ADR 0039; `coach/`, `useCoach`, `ThinkingHelper.tsx`) asks, points at a
    moment of the child's own run and never says what to change: what it can say is the fixed list in
    `coach/talk.ts`. What the child found with it goes to Ask your own AI in the child's own voice
    (`coach/tell.ts`, words `coach.tell.*`), made only from what the conversation said already: a
    new idea needs its `coach.tell.idea.<idea>`, and a new answer about the mat its line there and
    its colour and picture in `ThinkingHelper.tsx` (never green or red). **A level gets the helper by
    being measured:** a new level with nothing to push needs a row from `coach/measure.test.ts`
    (`COACH_CASES=6 COACH_LEVELS='^<level>$'`), and `coach/scope.ts` lists it only as
    `scope.test.ts` allows. A new block on a level needs its small changes in `coach/changes.ts`,
    or a line in `changes.test.ts` that it has none.
    **Today's level** ([ADR 0055](docs/adr/0055-todays-level.md); `today.ts`) is made from the date in the browser: the
    weekday's idea, the week's mat, never chance and never a server. `today.test.ts` runs all 182
    levels that can come: a new idea or mat is a function there, and the test covers it. It is beside
    the course: never in its counts, and Carry on leaves it out (`withPlayed`, `withPass`). Its page
    is `/learn/today` (`TodayPage.tsx`), its mats' pictures `TodayPicture.tsx`.
    `scripts/e2e/learn_today.py`.
    **Draw with the robot** ([ADR 0059](docs/adr/0059-draw-with-the-robot.md); `draw.ts`): a level with `free`, which
    asks nothing: `LevelPlayer` shows `FreeParts` in place of the goal, the verdict and the help. The robot's line and
    the dots are `paper-picture.ts`, overlays of the run's view.
    **Two at one computer** ([ADR 0060](docs/adr/0060-two-at-one-computer.md); `pair.ts`, `usePair`, `PairStrip.tsx`): a
    pass is written through `pass()` of `useLearnProgress`, never `update(withPass)`, or the friend beside the learner
    gets no star. The page stays the first learner's. With one learner nothing of it may show. `scripts/e2e/learn_two.py`.
    **A judge level** (`kind: 'judge'`, `Level.aiAnswer`; a trial, ADR 0033) asks whether an AI's
    program is right before Run (`ai-answer.ts`, `useJudgement`, `JudgeAnswer.tsx`): its answer is
    written beforehand, never fetched; every judge level has the same goal and first hint, and
    `ai-answer.test.ts` wants at least two right and two wrong answers among them; the trial's
    eight levels are `projects/ai-wrote-this.ts` (`ai-answer-3` to `-8`: one for each episode of
    the videos' season 3). `Project.trial` frees a
    project from the video and the guide only.
    **A race** (`kind: 'race'`, `Level.race`; project 9, `projects/two-plans.ts`, on trial;
    [ADR 0040](docs/adr/0040-race-levels.md)) has no robot, mat or blocks: a plan is a picture flow
    chart, raced against one MatPilot wrote and shows as the AI's. Its rules are `race/` (pure: the
    jobs, a plan and its moves, `run.ts`'s simulation, the way through a race in `flow.ts`, where
    all is drawn in `layout.ts`), its page `RacePlayer.tsx` with `useRace`, never `LevelPlayer`.
    **`races.test.ts` tries every plan the boxes can make:** the best one passes, none is better, the
    first one does not pass. One main button, Undo and boxes to drag, and a few words at most: the
    maintainer's rule. Code that asks whether a level has a program asks `hasProgram(level)`.
    `scripts/e2e/learn_races.py`.
    **No page brings all the levels to the browser** (a fifth of a Learn page's scripts until
    2026-12-28): the pages read their cards (`cards.ts`: a level's title, number, place and
    picture's words), and a level's page is built with its own level (`forItsPage` in
    `level.ts`). Client code imports `cards.ts`, never `course.ts` or `projects.ts`
    (`page-imports.test.ts`). **After adding or changing a level, unit or project, write the cards
    again:** `docker compose run --rm dev pnpm test src/lib/learn/cards.test.ts -u`; the test
    fails until then. The map fetches a level's page ahead only once it has stayed in the window
    a moment (`useRestedInView`), never every level scrolled past.
    **A level's page says "as few as it can take" only where that is true:** run
    `SHORTER_LEVELS='^<level>$'` with `levels.test.ts` for a new level (its header says how), and give
    it a lower `best`, or `par: true`, when a shorter program passes.
    **Every level needs a solution:** `levels.test.ts` runs it
    through the generator and the simulation and fails if it does not pass in the level's best
    number of blocks, or uses a block the level does not offer. A level with other versions of its
    mat (`trials`) also needs a `blind` program, which passes the first version without looking
    and must fail another. A version can be a slightly different robot (`Trial.drift`, a seed of
    ADR 0027's "drive like a real robot", unit 17). The pages are `/learn` and
    `/learn/<level>` (`src/components/learn/`, `useLearn`, `useLevelEditor`).
    Projects ([ADR 0033](docs/adr/0033-projects-in-learn.md)): a few levels for each of MatPilot's
    tech videos, after the units on the map and at `/learn/projects/<project>`
    (`ProjectRow.tsx`, `ProjectPage.tsx`): `projects.ts` (`PROJECTS`, and `ALL_LEVELS`, the
    course's levels and the projects', which the level pages and every level test read), each
    project's words and levels in `projects/<project>.ts`, its Thai in `texts/th/<project>.json` (the project's words
    under its id, with a fingerprint, beside its levels'). **A project's levels are held to every
    rule a course level is, and counted apart from the course:** project 2 (`adaptive-cruise.ts`,
    on the cruise robot) has two goals of its own, `stop-gently` and `keep-gap`, checked in
    `check.ts` (`stopsOf`, `widestGap`; `follow.test.ts`); project 3 (`where-am-i.ts`, levels
    `tunnel-1` to `tunnel-5`, the claw robot as it is) uses unit 17's navigator, and its mats'
    versions are robots that drift (`Trial.drift`, the seeds chosen in its header); project 4
    (`warehouse-robots.ts`, levels `shelf-1` to `shelf-5`, the claw robot as it is, one robot
    only: the other is an object on the mat) uses the same navigator and robots, a shelf's floor
    code stopped at by "move until the line" and put in as "a line at", and a card; project 5
    (`robots-that-talk.ts`, levels `crossing-1` to `crossing-5`, the claw robot as it is, one
    robot only) has robot B, the bus, as a `partner` whose program is done, the same in every
    level and counted in each best, and unit 15's messages at a crossing; its real part is a red
    and a green paper card; project 6
    (`robot-vacuum.ts`, levels `vacuum-1` to `vacuum-5`, on the bumper robot) has a floor of tiles
    (`Scene.tiles`, `tiles.ts`), the goal `clean` that counts them, and dust that goes as the run
    plays (`dust-picture.ts`, an overlay of the 3D view); project 7 (`two-minutes.ts`, levels
    `minutes-1` to `minutes-5`, the claw robot as it is) has several jobs, each a block of its own,
    and one clock (a level's `seconds`): its limits come from every order of the jobs run in the
    simulation, listed in its header, so time them again when a job or the room changes. `LEVELS`
    stays the course's (the
    README's counts, the map's Start and Carry on, the units' certificates); a project has its own
    Start, "x of 5" and certificate. A project is listed only with its levels; a project's address
    and its levels' ids never change once a video's description carries them, and no level is
    called `make`, `play` or `projects` (`projects.test.ts`). A new project
    also needs its link picture (`public/share/`, `readme_pictures.py --only share`), which Facebook
    or LINE shows for a link to it or to one of its levels (`src/app/share.ts`: every page names its
    own address, `verify-export.mjs` check 12).
  - `src/lib/sim/`: running a program on a mat ([ADR 0016](docs/adr/0016-robots-and-mats.md), 7c
    and 7d): the engine on a virtual clock (`engine.ts`, citing the firmware), the sensors on the
    mat (`sensors.ts`: the colour sensor's firmware steps, each cited, from the picture at
    1 px/mm; distance and touch against the mat's edges and solid objects), how sure a run is
    (`spread.ts`: seeded pretend runs from the robot's drift), driving like a real robot
    (`drift.ts`, ADR 0027 17a: off by default, one seeded wrong robot inside the run; the gyro
    that `hub.imu.heading()` and `use_gyro` read is real in every run), the simulated `pybricks`
    package in Python (`pybricks.ts`: when a block generates a new Pybricks name, add it here
    too; the generator tests run every block's Python through it; `run_task` and `multitask` run
    there by Pybricks' rules, ADR 0025 step 15a, tested in `tasks.test.ts`; `pybricks.messaging`'s
    `BLERadio` too, its encoding ported from the firmware, ADR 0026), two or more robots on one mat
    (`team.ts`, ADR 0026 step 16a: each robot's program in its own MicroPython, all on one clock a
    5 ms round at a time, the other robots solid, a shared radio, and the run's touches and
    messages; a waiting robot skips the rounds where what it waits for cannot have happened, and
    `team.scenarios.test.ts` checks that this changes nothing; step 16b: one physics world for the
    team, each round each robot's `Simulation.beginStep`, the world's one step, then each robot's
    second half, tested in `team-physics.test.ts`), the runner that loads
    MicroPython (`runner.ts`, also run by the tests in Node), the Web Worker and its watchdog,
    the Blocks page's hand-over of its Python, and the review of a run; `nav-trace.ts` reads the
    navigator's `@nav` lines back (ADR 0027, 17c: the ghost in the 3D and 2D views, and
    `src/components/NavReport.tsx`). Step through a run
    ([ADR 0028](docs/adr/0028-step-through-a-run.md)): a copy of the program with a numbered
    `_mp_step(n)` before every block, made by the generator with `steps: true`
    (`../blocks/step-marks.ts`, `../blocks/steps.ts`), which only the simulation runs (the hub's
    upload refuses it, `../pybricks/upload.ts`); the runner notes each step, sensor reading and
    variable (`SimResult.steps`); `stepping.ts` turns them into what the Learn page goes through
    (`src/components/learn/StepBar.tsx`). A new block must keep "the marked Python less its
    markers is the plain Python" (`src/lib/blocks/steps.test.ts`). MicroPython is served from
    `/vendor/micropython/`, never bundled. **The worker is closed off once the engines are loaded
    and before any program runs** (`lockdown.ts`, a security review of 2026-12-22): everything on
    its global scope goes but the names it lists, so nothing in a run may fetch, import or store;
    load what a run needs before `beforeStart`. What a run keeps of what a program prints is
    limited (`output.ts`: `RunOutput`, `shorten`), and the page says when it was cut
    (`src/components/OutputCut.tsx`); a new thing a program can add to its result needs a limit
    too. `scripts/e2e/sim_worker.py` looks from Python inside the real worker.
  - `src/lib/physics/`: solid objects on the mat ([ADR 0020](docs/adr/0020-physics-on-the-mat.md),
    13a): what an object covers seen from above and how the robot's outline meets it
    (`footprint.ts`, used by the simulation for walls-like stops and by the sensors), and the
    objects the robot can push, run by Rapier's deterministic build (`world.ts`: handed the
    engine, never importing it; the page serves it from `/vendor/rapier/`, the tests import the
    package; one world can hold a team's robots, ADR 0026 step 16b, each robot's simulation on its
    `view(k)` and the team's runner stepping it with `stepAll`). With physics, `src/lib/sim/engine.ts` stops the robot's wheels and stalls its
    motors by the firmware's rule (cited in its header); without, a run is as before.
  - `src/lib/ai/`: the AI helper ([ADR 0015](docs/adr/0015-ai-helper.md)): the providers
    (`providers.ts`, also the CSP's list), the settings and keys' format, the daily limit and the
    prompt journal (`usage.ts`), the request (`prompt.ts`: fixed instructions first, with the
    blocks' words from `from-python/vocabulary.ts`, then the program, then the prompt), the prompt
    checklist, answer parsing, and the client (`client.ts`) over the official SDKs
    (`@anthropic-ai/sdk`, `openai`), loaded only when used. The key goes only to its provider:
    never into program files, GitHub saves, the journal or logs. Tests answer with a fake
    provider (`client.test.ts`); never use a real key in tests.
  - `src/lib/github/`: saving and loading block programs, robots, mats and made Learn levels in a GitHub repository
    ([ADR 0011](docs/adr/0011-save-load-github.md), extended by
    [ADR 0016](docs/adr/0016-robots-and-mats.md) and [ADR 0023](docs/adr/0023-make-your-own-level.md)): the REST client (with `src/lib/ai/client.ts`,
    the only code that talks to another origin; it reads files of 1 to 100 MB raw), repository
    and folder names, the kinds of file in the one folder (`files.ts`), and the save rule that
    never silently replaces a teammate's newer file. The program file format is
    `src/lib/blocks/program-file.ts`. Robots and Mats share the Save and Load dialogs in
    `src/components/files/`; theirs and the Blocks page's are drawn cards, yellow for this computer and
    purple for the team's GitHub (`FilePlaces.tsx`, the maintainer's ask of 2026-12-30: pictures, few
    words, never GitHub's own mark). `scripts/e2e/file_windows.py`.
  - `src/lib/i18n/`: the site in English, Thai ([ADR 0029](docs/adr/0029-languages.md)) and Spanish
    ([ADR 0061](docs/adr/0061-spanish.md)): the
    languages and the automatic choice (`locales.ts`: Thai on a device that keeps Thailand's time or
    puts Thai first, Spanish where the browser puts it first, else English; the language button's
    choice wins), the words (`en.ts` is the source; `th.ts` and `es.ts` must have every key,
    `words.test.ts` checks the keys and `{slots}`), and the
    choice kept in this browser (`store.ts`, through `useLocale`), and a Thai visitor's first
    view (`first-paint.ts`: the root layout's head script hides the built English words until
    the Thai ones are drawn, at most 3 s, or 6 once its scripts run; a part that loads its Thai later holds them back with
    `useHoldWords`, as `useLevelTexts` does, or `useHoldWordsUntil`, as `DocsMain` does). **Only
    English is in a page's own scripts**: the Thai words are a file loaded when Thai is shown
    (`tables.ts`; `page-imports.test.ts` keeps them out), so say a word when it is needed, never
    in a constant made while a module loads; `scripts/words-preload.mjs` names the file in the
    head script after the build, so a Thai visitor asks for it at once. In a
    translated part (ADR 0029 D5), a new string goes in both tables and the page takes it from
    `useWords()` or `<Say k>`.
    The repo's browser tools keep UTC (`docs_pictures.Page`), so they see the English site.
    The Learn levels' own words in Thai are `src/lib/learn/texts/th/<unit>.json` (through
    `useLevelTexts`): **when you change a level's words, change its Thai too**; `texts.test.ts`
    fails, naming the level, until you do and set its `from` to the fingerprint it prints. The
    words and rules the Thai keeps to are [docs/translation/thai.md](docs/translation/thai.md).
    **Spanish goes with Thai everywhere but the clips:** what this file says of a Thai twin, a
    `th-…` file or "both tables" holds for its `es` beside it (`texts/es/`, `es-labels.json`,
    `blocks/texts/es.json` and `es-quotes.json`, `es-english-blocks.ts`, the Docs in `docs/es/`),
    and its tests name what is missing. Its words and rules are
    [docs/translation/spanish.md](docs/translation/spanish.md) (Latin America's, tú; no native speaker
    has read it, so keep to the list), some held by `spanish-rules.test.ts`. The clips are
    English there so far. Ask for a language's table, never "is it Thai?".
    **A sentence made in `src/lib/`** from numbers and names (why a file is no model, a path's
    problems, a run's review) is a `Phrase` (`phrase.ts`: a key and its values), said by the page:
    never a finished English string; tests read it with `english()`. What the simulation's worker
    runs imports `phrase` from `phrase-key.ts`: the word tables stay out of it (`page-imports.test.ts`). What names a block follows the
    blocks' language: `sentenceText()` for a sentence of the blocks' code that quotes one
    (`src/lib/blocks/language.ts`); the Mats page's list of moves is in the page's (2026-12-30).
    What a run's check says is a `Said` (`src/lib/learn/said.ts`): a new message in `check.ts` is
    a `check.*` key in both tables, and a new thing on a mat needs its Thai name in
    `texts/th-labels.json` (`texts.test.ts` names any that lack one). **The blocks start in
    English in every language** (the maintainer's ask of 2026-12-14): the "แปลเป็นไทย" button
    beside them (`src/components/BlockWordsButton.tsx`, only when the site is not English) shows
    their Thai words, a choice kept in this browser (`block-words.ts`; the editors read it through
    `useBlockLanguage`, never the site's language alone). Every Thai text that quotes a block
    (“…”) is shown as the blocks are: **a new Thai quote of a block needs its English in
    `src/lib/blocks/texts/th-quotes.json`** (`quotes.test.ts` names any that lacks it), and a
    Thai sentence naming a category outside a quote needs its English-blocks wording in
    `th-english-blocks.ts`.
    **Thai and Spanish addresses** ([ADR 0048](docs/adr/0048-thai-addresses.md),
    [ADR 0061](docs/adr/0061-spanish.md)): the pages in `addresses.ts` have an address more in each,
    under `/th` and `/es`, the same page built in that language (`src/app/th/`, `src/app/es/`,
    `src/components/BuiltIn.tsx`, `BuiltInSpanish.tsx`; its title and description are in its
    `page.tsx`: **change them with the English ones**). A tab opened at one stays in its language
    (`LOCALE_TAB_KEY`), unless the reader chose another. On those pages a link to a page of the site is `PageLink`, never `next/link`, and a
    page's metadata takes `languagePair(path)` (`src/app/share.ts`). Code that asks which page it is
    on reads `withoutLocale(usePathname())`. A new page a grown-up may look for: a line on the list
    and a file in `src/app/th/` and in `src/app/es/`. `verify-export.mjs` check 13,
    `scripts/e2e/thai_addresses.py` and `spanish_addresses.py` hold it to this. An address in a video's description never changes.
  - `src/lib/share/`: sharing by a link and a QR code
    ([ADR 0042](docs/adr/0042-share-a-program-by-link.md)): what is packed and its limits (`pack.ts`,
    `part.ts`), a program (`link.ts`, its words in `words.ts`), a level someone made (`level-link.ts`,
    `level-words.ts`: **never change either table, links sent out are read with it**), the QR code
    (`qr.ts`), the device's share sheet (`send.ts`); the hooks are in `useShare.ts`, a level's in
    `useShareLevel.ts` (the Blocks page must not load it), and both dialogs are
    `src/components/LinkDialog.tsx`. A new part of a made level goes into `leanLevel` in
    `level-link.ts`, or a shared level loses it: `level-link.test.ts` compares every course level
    after a link. A learner's stars (`stars-link.ts`, ADR 0031 D6 to D14) are written with no
    compression and no table: a level is its group's letter in `GROUPS_1` and its number. **Never
    change `GROUPS_1`, not even at its end**, nor the faces' order there: a new unit is written out by
    name by itself. What keeping them does is `src/lib/learn/stars-here.ts` (pure), through
    `useTakeStars`; `scripts/e2e/learn_take_stars.py`.
    **A program as a picture** (D18 to D23): where all goes is `picture.ts` (pure), what draws it `picture-draw.ts`, the
    blocks as drawings `src/lib/blocks/picture.ts`, which makes them again in a hidden workspace: a new field whose looks
    come from a style sheet needs its property in that file's lists. Loaded on press only (`page-imports.test.ts`).
    `scripts/e2e/blocks_picture.py`. A picture for a person to keep goes through `src/hooks/keepPicture.ts`.
  - `src/lib/sound/`: the small sounds (the maintainer's ask of 2026-12-09), made as they play
    with the Web Audio API from oscillators and noise (`synth.ts`: no sound files, nothing
    fetched, nobody else's recording): which sound a change to the blocks makes
    (`block-cues.ts`; `../blocks/sound-events.ts` reads Blockly's events into it, and Undo, Redo
    and opening a program stay silent because Blockly marks their events `recordUndo` false), the
    motors' speeds and whine during a run's playback (`motor.ts`, from the frames), the two
    switches kept in this browser, block sounds and motor sounds, both on until switched off
    (`settings.ts`), and the page's one AudioContext, made at the first press and asleep while
    nothing sounds, as Blockly's own are (`sleep.ts`: a silent one that runs costs battery; `player.ts`,
    a no-op where there is no Web Audio). The mouse coming onto a home page card, or one of the Learn map's two, ticks softly (the
    maintainer's ask of 2026-12-29: `playHover`, through `useHoverSound`; a mouse only, with the
    block sounds' switch, and never before the page's first press: the browsers' rule). The top
    bar's loudspeaker (`src/components/SoundMenu.tsx`) and the Motor sound button beside a run's
    playback write the switches.
  - `src/lib/theme/`: light, dark or Auto (the maintainer's ask of 2026-12-13): the choice and
    how it resolves against the device's setting, the theme-color meta tags' colours and the
    script the root layout puts in `<head>` so a page opens in the chosen theme with no flash
    (`theme.ts`), and the choice kept in this browser (`store.ts`, through `useTheme`), written
    on the page as `<html data-theme="light|dark">` (none for Auto). Every dark CSS rule is
    written twice in `globals.css`, under `:root[data-theme='dark']` and under
    `@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) … }`;
    `css.test.ts` keeps each pair the same. Code that picks colours itself reads
    `currentTheme()` and listens with `subscribeTheme`, never `prefers-color-scheme`. The top
    bar's menu is `src/components/ThemeMenu.tsx`. In it too is the switch Colours' names
    (`colour-names.ts`, [ADR 0052](docs/adr/0052-colours-by-name.md)), off by default. The names are
    for the eye only: over the 3D view (`src/lib/learn/colour-tags.ts`, placed by
    `src/lib/ldraw/tag-places.ts`), on the blocks' circles (`src/lib/blocks/colour-names.ts`) and in
    the level maker; never in the picture the colour sensor reads. A new block whose choices are the
    colours' circles (`swatch` in `blocks/fields/images.ts`) gets their names by itself.
    `src/lib/colour-vision/` measures every level's colours as somebody colour-blind sees them; only
    tests import it. `scripts/e2e/colour_names.py`
  - `src/lib/offline/`: MatPilot without the internet and installed as an app
    ([ADR 0024](docs/adr/0024-offline-app.md)): the list of the build's files and how the server
    finds a page (`files.ts`), saving a build's files checked against their hashes (`save.ts`),
    the service worker (`sw.ts`, bundled into `out/sw.js` after `next build`; it trusts nothing it
    reads back from Cache Storage, ADR 0024 D11: the list must hash to the worker's own version, a
    file's bytes to the list's hash each time, the headers are the build's own, and whatever fails
    goes to the network: `sw.test.ts`), what the page and
    the worker say to each other (`protocol.ts`), the page's side (`client.ts`) and the top bar
    button's words (`words.ts`). `files.ts` and `protocol.ts` import nothing: the build script
    and the worker's bundle use them too.
  - `src/lib/storage/`: keeping a child's work in this browser
    ([ADR 0031](docs/adr/0031-learners-and-keeping-work.md)): every save of work goes through
    `keepText` (or tells `keepWatch` itself, as IndexedDB's mats do), so one notice
    (`src/components/KeepNotice.tsx`) says when the browser would not keep it (`keep.ts`): a new
    store of a child's work must too, never an empty `catch`; what changes many times in a row
    is saved through `SaveSoon` (`save-soon.ts`), which leaves nothing waiting when the page is left; and asking the browser to keep the
    storage for good, shared with the offline copy (`persist.ts`). Learners on one computer are
    `src/lib/learn/learners.ts` (through `useLearners`): Learn progress is per learner, under
    `progressKey`.
    A learner is a name and a drawn face (`src/lib/learn/faces.ts`: five choices, never a picture or a
    photo; drawn by `LearnerFace.tsx`). **The Learn map's top is pictures, not words** (the
    maintainer's ask of 2026-12-29: `LearnGo.tsx`, `LearnersPicker.tsx`): a new thing there is an icon
    and a word, words for grown-ups go in the box at the page's end, and **a new unit or project needs
    its one short line**, `unit.<id>.line` or `project.<id>.line`, in both tables.
    A certificate saved as a picture is drawn again on a canvas (`src/lib/learn/certificate-picture.ts`,
    `useCertificatePicture`): change it with `Certificate.tsx`.
  - `src/lib/backup/`: Back up everything and Restore (ADR 0031): one file with every learner's
    progress, made levels, robots, mats and paths, each part in its own file's format and read back
    by that file's reader. A new kind of work kept in the browser belongs in it; the stores are
    read and written by `src/hooks/backupWork.ts`, loaded only when used.
  - `src/lib/problem-report.ts`: what "Something does not work" (Docs › For grown-ups, a link in the
    footer) writes down for a person to send: the browser and the device's kind, never a name or a
    program. MatPilot sends nothing: GitHub's own page opens with it filled in
    (`useProblemReport`, `src/components/docs/ProblemReport.tsx`).
  - `src/lib/slow-line.ts`: whether the page came over a slow line, from its own files' times
    ([ADR 0056](docs/adr/0056-a-level-on-a-slow-line.md)). On a level's page the blocks come first there: a new file that a level does
    not need for its blocks waits for them (`useRunViewSoon`), and pages are fetched ahead through
    `useAhead` only. The level's picture from the map stands where the robot will be (`FirstPicture`).
    `scripts/e2e/learn_slow_line.py`.
  - `src/lib/hosting/`: what the site's host needs besides the files
    ([ADR 0032](docs/adr/0032-cloudflare-pages.md)): the `_headers` file Cloudflare Pages reads,
    made by `scripts/pages-headers.mjs` from `docker/security-headers.conf` and nginx's cache rules
    (`headers.ts`, which imports nothing), checked by `scripts/verify-export.mjs` (check 8) and
    left out of the offline copy. CI deploys `out/` to Pages: `main` to production, `dev` to the
    dev site https://dev.matpilot.pages.dev (also https://dev.matpilot.org, kept out of search
    results by a `_headers` rule), a pull request from this repository to a preview link
    of its own (`.github/workflows/ci.yml`, job `deploy`). **Work goes to `dev`** (a pull request's
    base is `dev`); `dev` is merged into `main` only on the maintainer's OK
    ([ADR 0032](docs/adr/0032-cloudflare-pages.md) D6).
- `scripts/school/` ([ADR 0057](docs/adr/0057-a-copy-for-a-school.md)): the copy for a school, one zip with
  `serve.py`, which gives the built site to a room. It is a static host and no backend: it only hands out files.
  Python 3.7, standard library only. A new file type on the site goes in its `TYPES` too (`school.test.ts`).
- `src/hooks/`: the only React code that creates or calls `src/lib/` objects with side effects
  (the hub probe, the compatibility check, the hub connection in `useHubRunner`, live device
  values in `useLiveDevices`, the block editor in `useBlocksEditor`, blocks handed over from the
  Mats page in `useIncomingBlocks`, the LDraw parts' sizes in `useLdrawBoxes`, editing a tab's Python in
  `usePythonEditing`, GitHub in `useGitHub`, the AI helper in `useAiHelper`, the robots in
  `useRobots`, a robot's ports from the hub in `useHubPorts` (ADR 0037), the mats in `useMats`, a run on a mat in `useMatRun`, the Path tab's moves in
  `useMatPath`, a Learn level in `useLearn` and `useLevelEditor`, its Watch how to pass in `useWatchToPass`, a unit's lesson clip in `useLessonPlayer`, recording a drive with a controller plugged into
  the computer in `useGamepad`, the levels made on the Learn pages in `useOwnLevels`, MatPilot on this device (installing, the
  offline copy, a new version) in `useOffline`, the sound switches in `useSoundSettings`, light or
  dark in `useTheme`, the motors heard while a run plays in `useMotorSound`, the language shown in `useLocale`, the levels' words in it in `useLevelTexts`).
  Components may import types and pure helpers.
- `src/components/docs/`, `src/app/(site)/docs/`: the Docs, with screenshots in `public/docs/`.
  **Every block** (`/docs/every-block`) comes from `src/lib/blocks/reference.ts`: when you add a
  block or change its words or Python, change its entry too (`reference.test.ts` fails until it
  matches). The Docs search (`src/lib/docs/`, `useDocsSearch`) reads the Docs pages from the site
  itself, so a new page needs only its place in `src/components/docs/pages.ts` (and its
  `docs.page.<key>` words in both tables). **The Docs are in Thai and Spanish too** (ADR 0029
  step 4, ADR 0061): each page's twins are in `src/components/docs/th/` and `es/`, shown in its place
  in that language (`DocsMain`), and name the English they were translated from with a fingerprint. When you change a
  Docs page's English, or a shared part's (`BlocksBasics`, `PybricksInstall`, `PybricksInstallEv3`,
  `PybricksCredit`, `PlaceDiagrams`), change both twins too: `twins.test.ts` fails, naming the file,
  until you do and set its `// from:` fingerprint, and checks the ids, pictures, marks and links stay
  the English's. Every block's words are `th/every-block.json` and `es/every-block.json` (`every-block.test.ts` names a changed
  entry, and keeps every quoted block word).
  **A new unit needs its sheet for the teacher** ([ADR 0058](docs/adr/0058-a-page-for-the-teacher-of-each-unit.md)): its
  words in `src/components/docs/unit-sheets.json` and in that of `th/` and `es/`, and the level its mistake comes from in
  `src/lib/learn/unit-sheets.ts`; `unit-sheets.test.ts` fails, saying what to do, until it has one, and when a level a
  sheet was written from changes. `scripts/e2e/unit_sheets.py` prints it.
  **When a change alters a page the Docs show, retake the pictures** with
  `scripts/docs-pictures/docs_pictures.py` (its docstring says how) and check the Docs' words; a
  test fails when a picture or a mark a page asks for is missing.
- `src/components/home/`: the home page's five picture cards (the maintainer's ask of 2026-12-29: a child
  looks at pictures, not at a page of words). One word and one short line each, no words in a picture,
  the whole card a link; the drawings (`pictures.tsx`) begin and end at rest and move only while pointed
  at, or for a moment on a touch screen (`useMovesInView`), never when the device asks for less motion.
  Words for grown-ups go at the end of the page (`HomeAbout.tsx`), and all below the cards keeps their
  width. The top bar's pages carry the same colours, each with a little picture before its name
  (`src/components/PageIcon.tsx`, asked for the same day): a new page there needs its picture and
  its colour in `globals.css`. They show above 79rem and in a phone's menu, by one rule for every page,
  since no bar may get another row because of them.
  `scripts/e2e/home_cards.py`.
- `src/components/start/`: the drawn cards of a page with nothing on it yet (Robots, Mats; ADR 0016,
  amendment of 2026-12-30): a choice is a picture, its button's name and one short line, never a
  paragraph. `scripts/e2e/start_cards.py`.
- `src/components/`, `src/app/`: UI only. A button's picture comes from `src/components/Icon.tsx` (SVG
  in `currentColor`), never an emoji: a system without an emoji font shows a box instead. The buttons
  of the bars (a page's top bar, a run's playback, a level's row) take a picture and a colour from
  `src/components/ButtonPicture.tsx` (the maintainer's asks of 2026-12-30): **every button has its own
  colour, near those of the buttons it belongs with** (my work yellow to red, what the robot does
  greens, where it is watched blues, …), the same on every page (`tonedClass`), and a view is
  chosen from its pictures ("From above", "3D"), never one button that says 3D alone. The Python
  buttons carry the Python logo as the Python Software Foundation gives it (`public/python-logo.svg`):
  never redraw, recolour or cut it, and keep its ™ (NOTICE). The colour's
  tint is on `::after`: a small button's `::before` is the room a finger may tap. They must not touch `navigator.bluetooth` (ESLint
  enforces this).
- `src/app/error.tsx`: what a page that broke down shows, in the site's language, with the way back and a
  backup of everything. It is in every page's scripts: import nothing big there.
  `scripts/e2e/page_stopped.py`.
- Pure logic goes behind functions with Vitest unit tests next to the source (`*.test.ts`). Mock
  `navigator` and GATT objects; never use real devices in unit tests.
- The hub probe is **read-only**. Do not add GATT writes or `startNotifications()` to it. Only
  `src/lib/ble/hub-connection.ts` writes to the hub, following
  [ADR 0007](docs/adr/0007-ble-transport-writes.md): writes run one at a time, and every exit path
  sends STOP first. REPL sessions follow [ADR 0009](docs/adr/0009-live-device-values.md): the
  user's program always takes priority, and nothing is written to a program slot. Extend the
  protocol page before using another command.

## Hub code rules (MicroPython programs under `hub/`)

Any MicroPython program for the hub, whether hand-written under `hub/` or produced by the code
generator, must follow these rules:

1. **Wrap the main loop in `try`/`finally`, and stop every motor in `finally`**, so a stop, an error,
   or a lost connection never leaves a motor running.
2. **Catch `OSError` around controller reads** (for example `XboxController` input), so a dropped
   controller is handled instead of crashing the program.
3. **Keep tuning constants in one config block** at the top of the program (speeds, gains, distances
   in millimetres, timeouts).
4. **Never hardcode ports inside logic.** Assign ports once in the config block and refer to the
   names everywhere else.

The block editor's generator applies these rules structurally; how each one maps to generated code
(for example, numbers typed into blocks stay in the blocks) is decided in
[ADR 0008](docs/adr/0008-block-editor.md). Keep its tests green when changing a block.

Shape to follow. `read_controller()` and `drive()` are placeholders. The Pybricks names used here are
cited at pybricks-micropython tag v4.1.3, commit `c860b6a00301fb7c6ecd429da11dcb5a6c557c7a`:
`pybricks.pupdevices.Motor` ([pb_module_pupdevices.c#L15](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/pupdevices/pb_module_pupdevices.c#L15)),
`Motor.stop()` ([pb_type_motor.c#L483](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L483)),
`pybricks.parameters.Port` ([pb_module_parameters.c#L29](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/parameters/pb_module_parameters.c#L29))
and `Port.A` ([pb_type_port.c#L98](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/parameters/pb_type_port.c#L98)).

```python
from pybricks.parameters import Port
from pybricks.pupdevices import Motor

# --- Config ---------------------------------------------------------------
LEFT_MOTOR_PORT = Port.A
RIGHT_MOTOR_PORT = Port.B
DRIVE_SPEED_MM_S = 200

# --- Setup ----------------------------------------------------------------
left = Motor(LEFT_MOTOR_PORT)
right = Motor(RIGHT_MOTOR_PORT)

# --- Main -----------------------------------------------------------------
try:
    while True:
        try:
            state = read_controller()
        except OSError:
            state = None  # controller dropped: treat as neutral input
        drive(state)
finally:
    left.stop()
    right.stop()
```

## Dependency notes

Versions are pinned exactly in `package.json`. Two deliberate holds: TypeScript stays on 6.x
(TypeScript 7 lacks the JavaScript API that `typescript-eslint` requires), and ESLint stays on 9.x
(plugins used by `eslint-config-next` do not declare ESLint 10 support).

## Keeping docs current

When a change alters what [docs/roadmap.md](docs/roadmap.md), [docs/compatibility.md](docs/compatibility.md),
or [docs/architecture.md](docs/architecture.md) states, update them in the same change.
