# ADR 0056: A level on a slow line

- **Status:** Proposed, 2026-12-31 (built on a branch for the maintainer to try)
- **Date:** 2026-12-31

## Context

MatPilot is for children with few chances too: an old phone, a mast far away, a data plan that has to
last the month. The first level was opened on matpilot.org as such a phone would (360 × 640, nothing
kept from before, in Thai):

| Line (and the phone's speed)       | The blocks | The robot in 3D |
| ---------------------------------- | ---------- | --------------- |
| 1.6 Mbit/s, 150 ms, 4 times slower | 9.7 s      | 14.4 s          |
| 400 kbit/s, 400 ms, 6 times slower | 35.6 s     | 42.6 s          |

Until then the child looks at two empty grey boxes. In the 21 seconds between the page's first sign of
life and the blocks, about 1,000 KB came, and only half of them were for the blocks: what draws
the robot (194 KB) and the home page and the map, fetched ahead in case the child goes there, shared
the line with them.

Everything for the first level is 1.4 MB, once: a browser keeps it, and the next level needs little.

## Decisions

- **D1. The level's own picture stands where the robot will be** (`public/learn-thumbs/`, the map's, about
  4 KB), from the page's first moments until the robot is drawn, and goes softly then. It is in the built
  page, so it needs none of the page's scripts. Not again for another version of the mat: it shows
  the first. A made level has no picture and waits as before.
- **D2. Three blocks come one under another** over "Loading the blocks…"; still when the device asks for
  less motion.
- **D3. On a slow line the blocks come first.** What draws the robot is asked for once they are there. On a
  quick line both come at once, as before: one after the other would be slower there.
- **D4. The pages a level links to are fetched ahead only once its blocks are there,** and never on a slow
  line. A link not fetched ahead works, a little later, and nothing is spent on a page nobody opens.
- **D5. How a line is judged** (`src/lib/slow-line.ts`): by how fast this page's own files came, which every
  browser tells its page; under 250 KB a second (2 Mbit/s) is slow. Where the device says that its
  line is slow or that data should be spared (`navigator.connection`, Chrome), it is believed. Files from
  the browser's own cache say nothing. Nothing is sent or kept.
- **D6. A run waits for the view.** Run needs the blocks and the robot's program, not the view, so on such a
  line a quick child could hear the motors and see Success over the still picture. The playback now begins
  once the robot is drawn, or cannot be.

## Not chosen

- **Lighter pages.** Two rounds were made on 2026-12-28; what is left is the blocks and the robot themselves.
- **The robot's file in two.** The blocks need 4 KB of its 131 KB (its model and its ports), so they would
  come some 2 s earlier at 400 kbit/s. It changes what the page keeps for each robot; worth doing if
  this is taken.

**Tests:** `src/lib/slow-line.test.ts` and `scripts/e2e/learn_slow_line.py` (a phone at 1.6 Mbit/s, a quick
line, and a run whose view comes late).
