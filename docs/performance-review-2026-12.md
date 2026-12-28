# Speed on a slow computer, December 2026

The maintainer chose this on 2026-12-06 for the night's work: measure each page with the computer
slowed down, as on a cheap school Chromebook, and fix the slowest parts.

## How it was measured

- `scripts/perf/slow_laptop.py`: headless Chromium, its CPU slowed with DevTools' CPU throttling,
  and a fresh profile for each page, so nothing is cached.
- For each page it measures:
  - the time until the page is usable, by its own sign of being ready (blocks drawn, the Learn
    map's pictures, a level's 3D view ready with Run enabled);
  - the time the page was frozen by long tasks (over 50 ms) until then;
  - the JavaScript and WebAssembly it downloaded.
- The machine is a Xeon E5-2695 v4 at 2.1 GHz, about a 2016 laptop's speed per core. 4× and 6×
  slower stand in for a cheap Chromebook.
- **Limit:** this machine has no GPU for the browser, which draws WebGL and canvases with its
  software renderer (SwiftShader). Work a laptop's GPU does in milliseconds takes seconds here.
  Slowed down, the 3D view becomes far worse than the slow-down itself: 170 s at 4×, 278 s for a
  next level at 2×. So the 3D view is compared at normal speed only. A real slow laptop is the
  maintainer's check.

## Pages without 3D: fine even 6× slower

Seconds until usable, measured 2026-12-06 on the build of this change:

| Page      | 1×  | 4×  | 6×  | Frozen at 6× | JS and wasm |
| --------- | --- | --- | --- | ------------ | ----------- |
| Home      | 0.6 | 1.2 | 1.7 | 0.6 s        | 0.5 MB      |
| Blocks    | 1.3 | 3.4 | 5.2 | 3.5 s        | 2.5 MB      |
| Learn map | 0.2 | 0.8 | 1.5 | 0.7 s        | 1.6 MB      |
| Robots    | 0.7 | 1.1 | 1.2 | 0.7 s        | 0.7 MB      |
| Mats      | 0.5 | 2.1 | 2.4 | 0.6 s        | 1.7 MB      |
| Docs      | 0.7 | 1.3 | 2.2 | 0.7 s        | 0.5 MB      |

Blocks is the slowest of these. It was not profiled, and nothing was changed there.

## A Learn level's 3D view: where the time went

The level page (`/learn/claw-1`) took 9 to 10 s at normal speed, with the page frozen for 6 to 7 s.
Chrome's profiler, at normal speed:

| What                                                  | Time   | On a laptop with a GPU             |
| ----------------------------------------------------- | ------ | ---------------------------------- |
| Creating WebGL, compiling its shaders, the first draw | ~3.5 s | far faster: GPU work               |
| The mat's picture onto a canvas (4.3 million pixels)  | ~2.2 s | far faster: mostly the canvas copy |
| Reading the robot's LEGO model (LDrawLoader)          | ~0.9 s | the same: JavaScript               |
| Building the 3D scene, React                          | ~1.5 s | partly the same                    |

So the part that is slow on every computer is reading the robot's model, and the page did it
again for every level, although the course shows the same robot on almost all of them.

## What changed

- **The robot's model is read once per visit** (`src/lib/ldraw/view3d.ts`, `readRunModel`).
  - The finished model is kept in memory: parts read, still parts merged.
  - Each level's view gets a copy that shares the geometry but turns its own moving parts.
  - At most 4 models are kept (the claw robot and the parking robot are two).
- **The mat's pictures:**
  - the first version of the mat is drawn first, which the view shows as it opens; the other
    versions follow, one task each (`src/hooks/useLearn.ts`);
  - the 17 MB of pixels go onto the canvas as they are, not copied first
    (`src/lib/learn/scene-picture.ts`).

Measured the same way, twice each, before and after (normal speed):

| Measure                                        | Before       | After         |
| ---------------------------------------------- | ------------ | ------------- |
| The next level, from the map, without a reload | 3.6 to 3.7 s | 1.6 to 1.8 s  |
| A fresh level page: time frozen                | 6.2 to 6.7 s | 5.2 to 5.5 s  |
| A fresh level page: time until usable          | 9.1 to 9.5 s | 9.6 to 10.2 s |

The fresh page's total stayed within the noise. Most of it is the software renderer's GPU work,
which a real laptop does not have to wait for.

Checked afterwards:

- `scripts/e2e/learn_parking.py`: 6 of 6. Its levels load another robot, so a second model is
  kept.
- `scripts/e2e/learn_tables.py`: 19 of 19. Its levels have versions of the mat, so the later
  pictures are drawn after the first.
- The Learn and LDraw unit tests: 398 pass.

## Left for later

- A real slow laptop or Chromebook with a GPU, for the 3D view: time until a level is usable, the
  first and the second level. The maintainer's check.
- The mat's picture is 2 pixels per mm (4.3 million pixels for a 1.2 × 0.9 m table). 1 pixel per
  mm would be 4 times less to draw and upload, with the zones' names less sharp. A choice about
  looks, not made here.
- Blocks at 6× slower: 5.2 s. ➡️ Profiled the same night, at normal speed: usable in 1.3 s, and
  no single slow function. Blockly's setup takes 0.26 s and React 0.33 s; most of the rest is the
  browser parsing the page's 2.5 MB of JavaScript and laying the page out. The next step would be
  loading less JavaScript before the blocks appear, which needs its own look at what the page
  loads first.

## 2026-12-23: the robot in one file

A later review (2026-12-14, items P1 and P8) found that a level's page asked the site for its robot
in 266 files, and asked about each again on every visit; the 262 LDraw part files among them went
out uncompressed. Since this change:

- each course robot is one file with its 3D drawing already packed
  (`src/lib/learn/robot-pack.ts`, [ADR 0022](adr/0022-learn-course.md) D5);
- the LDraw part files are sent as text, so Cloudflare compresses them: 8.1 MB for the whole
  library, about 1.8 MB compressed ([ADR 0032](adr/0032-cloudflare-pages.md) D3);
- three.js is asked for as a level opens, not only once its robot is there.

Measured with `scripts/perf/level_opens.py` on `/learn/claw-1`, before on the dev site and after on
the pull request's preview, in turns, from the same machine as above (no GPU, and busy with other
work). Seconds from opening the page, the median and (lowest to highest); 5 runs each, 3 with the
slow computer:

| Connection and computer         | Visit  | Robot's files here: before | after               | Robot drawn: before | after               |
| ------------------------------- | ------ | -------------------------- | ------------------- | ------------------- | ------------------- |
| Fast                            | first  | 5.4 (4.5 to 6.2)           | 3.6 (3.5 to 5.2)    | 11.1 (10.3 to 12.0) | 9.9 (9.7 to 11.2)   |
| Fast                            | second | 2.8 (2.6 to 3.0)           | 1.1 (1.0 to 1.2)    | 7.9 (7.7 to 8.3)    | 7.0 (6.2 to 7.5)    |
| 1.6 Mbit/s, 150 ms a round trip | first  | 18.6 (18.5 to 18.8)        | 9.3 (9.2 to 9.4)    | 24.5 (21.9 to 24.9) | 14.8 (14.7 to 15.2) |
| 1.6 Mbit/s, 150 ms a round trip | second | 5.1 (5.1 to 5.6)           | 1.3 (1.3 to 1.5)    | 10.2 (10.0 to 10.8) | 7.1 (6.7 to 8.1)    |
| The same, CPU 4× slower         | first  | 21.5 (20.9 to 21.7)        | 11.2 (11.1 to 11.7) | 32.4 (31.6 to 32.8) | 21.8 (20.1 to 24.4) |
| The same, CPU 4× slower         | second | 9.3 (9.0 to 9.9)           | 3.4 (2.9 to 3.5)    | 19.6 (16.8 to 20.1) | 15.4 (14.1 to 16.2) |

| Until the robot is drawn   | Before        | After        |
| -------------------------- | ------------- | ------------ |
| First visit, all requests  | 352, 2,765 kB | 89, 1,680 kB |
| First visit, the robot's   | 266, 1,228 kB | 2, 145 kB    |
| Second visit, all requests | 351, 256 kB   | 88, 20 kB    |
| Second visit, the robot's  | 266, 230 kB   | 2, 2 kB      |

On a fast connection the first visit's gain (1.2 s) is within the runs' spread; there most of the
time is drawing, which this machine does in software. The offline copy grows from 51.7 to 54.2 MB
on the device, for the three robots' files.

Looked at and left as it is (P4): each Run still makes the 3D view again, twice, once as the last
run is put away and once for the new one. The robot's model is kept, so neither "Drawing…" nor the
files come back, but the page is held each time: 0.3 to 0.6 s, and once 2.4 and once 3.6 s, in two
Runs before this change and two after, most of it waiting for the software renderer. One view kept for the page would need `createRunView`
taken apart into what stays (the mat, the robot) and what a run changes.
