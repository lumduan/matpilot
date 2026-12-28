# Building guides

Printable building guides for MatPilot's own robots, made with BrickLink Studio's Instruction
Maker. The site serves them from `/vendor/learn/` (copied there by `scripts/vendor-assets.mjs`;
`scripts/verify-export.mjs` checks they are there), and Learn (unit 0's row on the
map, level 0-2, and "Set it up for real" on a level) and the Docs' Learn page link to them.

## The claw robot (`claw-bot/`)

- `claw-bot-build-guide.pdf`: the guide, 49 A4 landscape pages, served as
  `/vendor/learn/claw-bot-build-guide.pdf`. The Learn map's button to it says how many pages it has
  (`COURSE_GUIDE_PAGES` in `src/lib/learn/course-robot.ts`; a test counts them in the file), beside
  the robot cut out of the guide's last page (`public/learn-thumbs/building-guide.webp`).
- `claw-bot-guide.io`: the Studio project it was exported from. It holds the model and every page
  setting (camera, size, pin arrows, 1:1 size guides), so the guide can be changed and exported
  again.
- `claw-bot-guide.ldr`: the model the project was laid out from (below).

Guide v7 (2026-12-18), for the robot built from the SPIKE Prime set (ADR 0020): the maintainer
built v5 for real on 2026-12-17 and reviewed v6 and v7 page by page on 2026-12-18.

### The guide's own model (`claw-bot/claw-bot-guide.ldr`)

In `fixtures/claw-bot.ldr` each finger is one submodel (axle, gear, bushes and finger), because the
simulation turns it as one part. Studio builds a submodel on its own and then puts it on, but a gear
already on its axle cannot pass through the beams. So the guide is laid out from
`claw-bot/claw-bot-guide.ldr`, made by `guide_model.py` from the robot's model in the order the
maintainer asked for: the claw motor and its bracing first, then each axle and its gear, the 5-hole
beams over them locked by the yellow 3-hole beam, the bushes, and the fingers last (each finger, its
2-hole beam, pin and L-shaped beam, built on its own and put on its axle's end). The holder's four
long pins go in before the colour sensors, which would be in their way later. Change the robot's
model or the plan in `guide_model.py`, then run it again; never edit the guide's model by hand.
`src/lib/ldraw/guide-model.test.ts` checks that it has every part of the robot at its place, that
every pin can go in when its step comes, and that the fingers come last.

```sh
python3 scripts/build-guides/guide_model.py
```

Its 41 steps make 49 pages: pages 1-18 the drive base and the hub, 19 the holder's long pins, 20-24
the colour sensors, 25-32 the claw motor and its bracing, 33-49 the claw (the left axle and each
finger are built on their own pages just before they go on).

### How it is made (the maintainer's rules, from building it and reviewing it)

Studio 2.26.11, Instruction Maker, Page Design. A child builds alone from the guide, so read it as
the builder: would I understand, would I have a question?

1. The model sits in the middle of the page and never touches the parts list. The parts list's part
   size is 50 % on every page (Update Global).
2. A pin gets its own step before the part it holds, and Buffer Exchange pulls it out of its hole
   with an arrow into the hole. The view turns to the face the pin goes into.
3. One long beam per step.
4. A 1:1 Size Guide (Insert › Size Guide) with its hole count on every page that adds a beam, and
   on every page that adds an axle (its length in studs), so nobody counts holes.
5. Every step can be built in that order with the parts already there: a pin must have a clear
   way into its holes (`src/lib/ldraw/test-build-order.ts` checks every pin).
6. An arrowhead ends exactly at the centre of the hole the part goes into, never past it, and
   always where it can be seen: on a dark axle's tip, it stops just above it, on white.
7. The robot is upside down only where parts come from below (the holder's pins, the colour
   sensors, the claw). Elsewhere it stands upright, seen from the side the part goes on, and a
   turn-over icon marks each change.
8. The claw goes axle first: axle, gear (and bush), the 5-hole beams over them, the yellow lock,
   the bushes, the finger last. Nothing has to come off again.

LEGO's own SPIKE Prime and Technic instructions follow the same rules.

Export: PDF, all pages, size 2x. Studio's PDF holds one JPEG per page at about 290 dpi (14.6 MB
in all), so make it smaller for the site:

```sh
python3 scripts/build-guides/shrink.py Studio-export.pdf \
  scripts/build-guides/claw-bot/claw-bot-build-guide.pdf --width 1800 --quality 80
```

That gives 154 dpi on A4, still sharp for the hole numbers and the 1:1 drawings, and 6 MB. The
pages keep their size, so a 1:1 drawing stays true to size when printed at 100 %.

When the course robot changes (`fixtures/claw-bot.ldr`), run `guide_model.py` again, open the new
`claw-bot-guide.ldr` in the project, check every page against the rules above, and export the
guide again.
