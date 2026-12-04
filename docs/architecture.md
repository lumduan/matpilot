# Architecture

MatPilot is a static web app. Everything (block editing, Python generation, compilation to
MicroPython bytecode, and Bluetooth communication) runs in the user's browser. There is no server
([ADR 0001](adr/0001-browser-only-web-bluetooth.md), [ADR 0002](adr/0002-static-export-no-server-features.md)).

Components marked **planned** do not exist yet. See the [roadmap](roadmap.md).

## Layers

```mermaid
flowchart TD
    subgraph BROWSER["Browser: static files from any host, no server"]
        UI["Next.js UI shell<br/>implemented"]
        COMPAT["Compatibility check<br/>implemented"]
        BLOCKLY["Blockly editor<br/>implemented: first block set"]
        CODEGEN["Python code generation<br/>with enforced safety rules<br/>implemented"]
        MPY["mpy-cross, Pybricks WebAssembly build<br/>implemented"]
        PROTO["Pybricks BLE protocol client<br/>upload, start, stop, stdout, REPL implemented"]
        WEBBT["Web Bluetooth API<br/>provided by the browser"]
        AI["AI helper<br/>explain and review implemented"]
    end

    HUB["LEGO SPIKE Prime hub<br/>Pybricks firmware"]
    PAD["Xbox Wireless Controller"]
    PROVIDER["AI provider API<br/>Anthropic, OpenAI or DeepSeek"]

    UI --> COMPAT
    UI --> BLOCKLY
    BLOCKLY -->|"block workspace"| CODEGEN
    CODEGEN -->|"Python source"| MPY
    MPY -->|".mpy bytecode"| PROTO
    UI --> PROTO
    PROTO --> WEBBT
    WEBBT -->|"BLE, browser is central"| HUB
    PAD -->|"BLE, hub is central, planned"| HUB
    CODEGEN -->|"Python source"| AI
    AI -->|"HTTPS with the adult's key, on Ask only"| PROVIDER
```

The same layers as text, top to bottom:

```
Browser (static files, no server)
  Blockly editor ............................ implemented (ADR 0008), first block set
    -> Python code generation ............... implemented (src/lib/blocks)
      -> mpy-cross (WebAssembly) ............ implemented (ADR 0006)
        -> Pybricks BLE protocol client ..... implemented: probe (read-only) and
           (src/lib/ble, src/lib/pybricks)    connection (upload/start/stop/stdout)
          -> Web Bluetooth (browser API)
            -> LEGO SPIKE Prime hub (Pybricks firmware)

AI helper (ADR 0015) ......................... explain and review implemented
  Python of the program + the child's prompt
    -> the provider an adult chose (HTTPS, their key, only when Ask is pressed)

Hub-direct gamepad path (planned)
  Xbox Wireless Controller -> SPIKE Prime hub   (hub is the BLE central;
                                                 the browser is not in the loop)
```

### Program path

1. **Blockly editor** (`/blocks`, [ADR 0008](adr/0008-block-editor.md),
   [ADR 0010](adr/0010-simple-blocks.md)): the user builds a program from blocks. The simple
   blocks choose devices by port and set values with pictures (`src/lib/blocks/fields/`); the
   detailed blocks, under Advanced, are one Pybricks call each, with a "set up" block that names
   each device and its port. A program may have tabs of functions
   ([ADR 0013](adr/0013-block-tabs.md)); each tab is a Blockly workspace. Shared variables are
   in every tab's workspace with the same id (`shared.ts`), and copy and paste reach the open tab
   (`clipboard.ts`). The Python program
   written directly on `/program` skips steps 1 and 2.
2. **Python code generation** (`src/lib/blocks/generator.ts`): blocks become Pybricks
   MicroPython source with a fixed shape that enforces the hub code rules in
   [CLAUDE.md](../CLAUDE.md):
   - ports in one Config section, and no hardcoded ports inside logic;
   - devices created once in Setup, one per port the simple blocks use, plus the drive base;
   - the main program in `try`/`finally`, stopping every motor.

   Once a tab other than main has functions, the program is several files: `main.py` runs,
   each such tab is a module it imports, and `setup.py` holds the Config, Setup, Shared variables
   and Helpers sections ([ADR 0013](adr/0013-block-tabs.md)); every file uses a shared variable as
   `setup.name`. They are compiled one by one and uploaded as one program, main first.

   The Python of a tab can also be edited on `/blocks` and turned back into blocks
   ([ADR 0014](adr/0014-python-editing-on-blocks-page.md)): `src/lib/blocks/from-python/` reads
   it with Lezer's Python parser and matches each line against the Python a block makes. Python
   with no block is marked where it is, and the blocks stay as they were. The parts made from
   the devices and settings (imports, Config, Setup, Helpers) stay read-only.

   With the Controller blocks ([ADR 0012](adr/0012-controller-blocks.md)), every controller read
   goes through one helper that catches `OSError` (a lost controller) and stops the program, so
   `finally` stops the motors. Problems such as a device used but not set up disable Run.

3. **mpy-cross (WebAssembly):** the MicroPython cross-compiler, in Pybricks' published WebAssembly
   build ([ADR 0006](adr/0006-adopt-pybricks-mpy-cross.md)), turns the source
   into `.mpy` bytecode in the browser. Its output must match `pybricksdev` byte for byte (golden
   tests).
4. **Pybricks BLE protocol client:** uploads the program, starts and stops it, and streams stdout.
   The protocol is documented, with citations, in [protocol/pybricks-ble.md](protocol/pybricks-ble.md).

### Live device values path

On `/blocks`, while the hub is connected and no user program runs, `useLiveDevices` asks
`HubConnection.runInRepl()` to start the hub's REPL and paste a small reader into it
([ADR 0009](adr/0009-live-device-values.md), [protocol section 8](protocol/pybricks-ble.md#8-repl-sessions-live-device-values)).
The reader prints one `@mpv` line per reading; `src/lib/devices/live.ts` parses them for the device
bar, and they never reach the Monitor. Run stops the REPL before uploading, and the reader starts
again when the program ends. Nothing is written to a program slot.

### Hub-direct gamepad path

An Xbox controller connects to the hub, not to the browser. The hub program uses Pybricks'
`XboxController` class, and the hub acts as the Bluetooth central that scans for and connects to the
controller ([ADR 0003](adr/0003-hub-direct-gamepad.md)). The browser starts the program and shows
what the hub reads, but it is never in the control loop: the Controller blocks' program prints an
`@xbx` line every 100 ms, and `src/lib/controller/xbox.ts` turns those lines into the Controller
pane on `/blocks` ([ADR 0012](adr/0012-controller-blocks.md)). They never reach the Monitor.

## What exists today

| Component           | Location                                            | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI shell            | `src/app/`, `src/components/`                       | Static pages; `(site)` pages (home, Docs, Program) have the footer, `(studio)` pages (Blocks, Robots, Mats, Learn) fill the window; every page's top bar starts with the same `StudioBrand` (`StudioNav.tsx`: the name, the pages, the status), so the pages' links stay in one place (the `(site)` pages' bar is `SiteBar.tsx`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Docs                | `src/app/(site)/docs/`, `src/components/docs/`      | How to use MatPilot, with screenshots in `public/docs/` taken by `scripts/docs-pictures/` and numbered marks placed from where the script found each part; links to other sites in `src/lib/links.ts` (followed by people, never fetched); "Every block" from `src/lib/blocks/reference.ts` (tested against the toolbox and the generator); the Docs search in `src/lib/docs/`, which reads the Docs pages from the site itself when first used                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| React bindings      | `src/hooks/`                                        | The only place React touches `src/lib/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Compatibility check | `src/lib/compat/`                                   | Pure evaluation plus a collector for browser globals                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Hub probe           | `src/lib/ble/`                                      | Framework-agnostic state machine; read-only by its types                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Hardware test       | `src/lib/hwtest/`                                   | Session recorder, step logic, and plain-text report; no new BLE                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Hub connection      | `src/lib/ble/hub-connection.ts`                     | Upload, start, stop, stdin, stdout, REPL sessions, over Bluetooth or a USB cable; the only module that writes ([ADR 0007](adr/0007-ble-transport-writes.md), [ADR 0018](adr/0018-usb-connection.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| USB link            | `src/lib/usb/`                                      | Web Serial to a hub on Pybricks v4.1.1+: SPIKE-variant COBS frames, the message types, one request at a time, events; a fake hub for the tests ([ADR 0018](adr/0018-usb-connection.md), [protocol](protocol/pybricks-usb.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Compiler            | `src/lib/pybricks/compiler.ts`, `mpy.ts`            | Pybricks' mpy-cross WebAssembly build, self-hosted ([ADR 0006](adr/0006-adopt-pybricks-mpy-cross.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Monitor and plotter | `src/lib/monitor/`                                  | Stream decoding, bounded log, Arduino-style plot parsing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Block editor        | `src/lib/blocks/`                                   | Blockly blocks, picture fields, toolbox, themes, the Python generator, and tabs of functions (`tabs.ts`, `functions.ts`, `shared.ts`, `clipboard.ts`) (ADRs [0008](adr/0008-block-editor.md), [0010](adr/0010-simple-blocks.md), [0013](adr/0013-block-tabs.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Python to blocks    | `src/lib/blocks/from-python/`, `python-editor.ts`   | The converter from a tab's Python back to its blocks, and the CodeMirror editor for it, both loaded when Edit is pressed ([ADR 0014](adr/0014-python-editing-on-blocks-page.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Live device values  | `src/lib/devices/`                                  | The reader pasted into the hub's REPL, and its line parser ([ADR 0009](adr/0009-live-device-values.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Pybricks constants  | `src/lib/pybricks/`                                 | UUIDs and version parsing, each cited to an upstream commit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Program files       | `src/lib/blocks/program-file.ts`, `program-meta.ts` | The `.matpilot.json` file format, version 2 with tabs ([ADR 0013](adr/0013-block-tabs.md)); the program's name and GitHub file ([ADR 0011](adr/0011-save-load-github.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Controller view     | `src/lib/controller/`                               | Controller profiles and their drawing (`layout.ts`, shared by the block pickers and the pane); the `@xbx` lines a controller program prints: button order, parser, and the state the Controller pane shows ([ADR 0012](adr/0012-controller-blocks.md)); a driver's recording of the controller, played back by the simulation in a Learn level (`tape.ts`, ADR 0022 unit 8), and one made from a controller plugged into the computer through the Gamepad API (`recorder.ts`, with a rough preview in `preview.ts`)                                                                                                                                                                                                                                                                                                                                                             |
| GitHub storage      | `src/lib/github/`                                   | REST client for one repository folder holding programs, robots and mats (large files read raw), and the save rule that never silently replaces a teammate's file ([ADR 0011](adr/0011-save-load-github.md), [ADR 0016](adr/0016-robots-and-mats.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| AI helper           | `src/lib/ai/`                                       | Providers and their CSP origins, settings, the daily limit and prompt journal, the request (fixed instructions, program, prompt), the prompt checklist, and the client over the official SDKs, loaded only when used ([ADR 0015](adr/0015-ai-helper.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Robots              | `src/lib/robots/`, `src/lib/geometry/`              | Robot profiles and their file, speeds by the firmware's cited rules, shape and turning circle, rules checks, the calibration helper and short drive-base programs, and the Python helpers that find a line (`line-program.ts`, [ADR 0021](adr/0021-find-the-place-on-the-mat.md)); the program keeps a copy of its robot and the generator takes the drive base from it ([ADR 0016](adr/0016-robots-and-mats.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| LEGO models         | `src/lib/ldraw/`, `third_party/ldraw/`              | A robot profile from a LEGO model exported as LDraw: reading `.ldr`/`.mpd` with submodels and BrickLink Studio's names for parts the library calls otherwise (`studio.ts`), every part's size from a table made from the LDraw library (served from `/vendor/ldraw/`), the SPIKE parts' facts, the drive wheels, front, motors and sensors in the ROBOT frame, the model in 3D (three.js, loaded on demand, with the SPIKE Prime and Technic parts' shapes) ([ADR 0017](adr/0017-lego-part-builder.md)), whether each moving part would turn as built, by the holes in its parts (`connections.ts`, [ADR 0020](adr/0020-physics-on-the-mat.md)), and the robot's weight and where it sits, from its parts' published weights (`weights.ts`), and whether it stands and what tips it (`balance.ts`, the balance note)                                                            |
| Learn               | `src/lib/learn/`                                    | A course of levels (ADR 0022): each level's mat drawn from shapes (`scene.ts`), the course robot (`course-robot.ts`, the example claw robot), the run's input (`run-input.ts`), the goals checked from the simulation's result and the program's blocks (`check.ts`, `program.ts`), the units (`course.ts`, `units/`), progress in the browser (`progress.ts`), a level's program handed to the Blocks page for the real robot (`to-blocks.ts`), the idea each level teaches, for its picture on the map (`idea.ts`; the pictures are `public/learn-thumbs/`), and levels made on the page (ADR 0023): the level and its proof (`own-level.ts`), the blocks one may offer (`own-blocks.ts`), its file (`own-file.ts`), editing its mat (`own-edit.ts`), the levels kept in the browser (`own-store.ts`) and a loaded level's proof run again in the simulation (`own-proof.ts`) |
| Mats                | `src/lib/mats/`                                     | Mats from a PDF (real size from its TrimBox, drawn by self-hosted pdf.js) or a picture, kept in IndexedDB; areas (including solid objects), the robot's pose on the mat and its checks, and a path made on the mat (points tapped forward or backward, turns, drives, waits and speeds; edited with pictures on the mat or with exact numbers, kept per mat in this browser) made into moves (handed to the Blocks page through `src/lib/blocks/incoming.ts`) ([ADR 0016](adr/0016-robots-and-mats.md)); lines on the mat, picked on its picture and measured on the real mat, and "To a line", planned from the picture (`lines.ts`, [ADR 0021](adr/0021-find-the-place-on-the-mat.md))                                                                                                                                                                                        |
| Physics on the mat  | `src/lib/physics/`                                  | A run in 3D (ADR 0020, step 13b) is drawn by `src/lib/ldraw/view3d.ts`. Solid objects (ADR 0020, step 13a): what each covers seen from above and how the robot meets it (`footprint.ts`), and the objects the robot can push, moved by Rapier's deterministic build served from `/vendor/rapier/` (`world.ts`); the simulation stops the robot, stops its wheels and stalls its motors                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Mat runs            | `src/lib/sim/`                                      | The program's own Python in self-hosted MicroPython (a Web Worker), a simulated `pybricks`, an engine on a virtual clock, sensors that read the mat (the colour sensor by the firmware's cited rules), the review of a run, and how sure it is (pretend runs from the robot's drift) ([ADR 0016](adr/0016-robots-and-mats.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Export guard        | `scripts/verify-export.mjs`                         | Fails the build without `out/index.html`, with third-party loads, or with a CSP that allows another origin                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

### Hub probe flow

```
click "Connect to hub"  (user gesture)
  -> navigator.bluetooth.requestDevice({
       filters: [{ services: [Pybricks service UUID] }],
       optionalServices: [Device Information 0x180A] })
       - user cancels                -> "No hub selected" (not an error)
       - blocked / no adapter        -> error state
  -> device.gatt.connect()
  -> Device Information service
       -> read Firmware Revision String (0x2A26), e.g. "4.0.1"
       -> read Software Revision String (0x2A28), the Pybricks protocol version, e.g. "1.5.0"
  -> "Connected": device name (BluetoothDevice.name), firmware, protocol version
  -> gattserverdisconnected without a user request -> "Hub disconnected"
```

The probe never writes a characteristic and never calls `startNotifications()` (which writes a
descriptor). Its GATT interfaces in `src/lib/ble/hub-probe.ts` declare no write methods, so a write
does not compile.

## Boundaries enforced in code

| Rule                                    | Enforcement                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Static export only                      | `output: 'export'` in `next.config.ts`; `scripts/verify-export.mjs`                                                                                                                                                                                                                                                                    |
| No third-party origins at runtime       | `verify-export.mjs` scans exported HTML/CSS and pins each page's CSP: only `'self'`, plus, in `connect-src`, `https://api.github.com` for GitHub save and load ([ADR 0011](adr/0011-save-load-github.md)) and the AI providers in `src/lib/ai/providers.ts` ([ADR 0015](adr/0015-ai-helper.md)); a unit test keeps the two lists equal |
| UI does not call Web Bluetooth directly | ESLint `no-restricted-properties` on `navigator.bluetooth` and `navigator.serial` in `src/app`, `src/components`, `src/hooks`                                                                                                                                                                                                          |
| `src/lib/` stays framework-agnostic     | ESLint `no-restricted-imports` bans React and Next.js in `src/lib/`                                                                                                                                                                                                                                                                    |
| Hub probe is read-only                  | GATT types expose only `readValue()`; unit tests assert no writes                                                                                                                                                                                                                                                                      |
| One module writes to the hub            | `HubConnection` only; unit tests check write order, chunk size, one write in flight, and STOP before disconnect                                                                                                                                                                                                                        |
| WebAssembly only from this site         | CSP `script-src` adds `'wasm-unsafe-eval'` (no JS eval); `verify-export.mjs` requires `out/vendor/mpy-cross-v6.wasm`                                                                                                                                                                                                                   |
