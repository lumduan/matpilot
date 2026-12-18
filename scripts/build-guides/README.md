# Building guides

Printable building guides for MatPilot's own robots, made with BrickLink Studio's Instruction
Maker. The site serves them from `/vendor/learn/` (copied there by `scripts/vendor-assets.mjs`;
`scripts/verify-export.mjs` checks they are there), and Learn level 0-2 and the Docs' Learn page
link to them.

## The claw robot (`claw-bot/`)

- `claw-bot-build-guide.pdf`: the guide, 40 A4 landscape pages, served as
  `/vendor/learn/claw-bot-build-guide.pdf`.
- `claw-bot-guide.io`: the Studio project it was exported from. It holds the model and every page
  setting (camera, size, pin arrows, 1:1 size guides), so the guide can be changed and exported
  again.

The model in the project has the parts of `src/lib/ldraw/fixtures/claw-bot.ldr`, the same parts at
the same places, regrouped into 36 building steps (`fixtures/claw-bot.ldr` itself has 20).

### The guide's own model (`claw-bot/claw-bot-guide.ldr`, from guide v6, 2026-12-18)

In `fixtures/claw-bot.ldr` each finger is one submodel (axle, gear, bushes and finger), because the
simulation turns it as one part. Studio builds a submodel on its own and then puts it on, but a gear
already on its axle cannot pass through the beams. So the guide is laid out from
`claw-bot/claw-bot-guide.ldr`, made by `guide_model.py` from the robot's model in the order the
maintainer asked for: the claw motor and its bracing first, then each axle and its gear, the 5-hole
beams over them locked by the yellow 3-hole beam, the bushes, and the fingers last (each finger, its
2-hole beam, pin and L-shaped beam, built on its own and put on its axle's end). Change the robot's
model or the plan in `guide_model.py`, then run it again; never edit the guide's model by hand.
`src/lib/ldraw/guide-model.test.ts` checks that it has every part of the robot at its place, and
that every pin can go in when its step comes.

```sh
python3 scripts/build-guides/guide_model.py
```

### How it was made (2026-12-17; the maintainer reviewed and approved it)

Studio 2.26.11, Instruction Maker, Page Design, by these rules, from the maintainer's review. A
child builds alone from the guide, so read it as the builder:

1. The model sits in the middle of the page and never touches the parts list. The parts list's part
   size is 50 % on every page (Update Global).
2. A pin gets its own step before the part it holds, and Buffer Exchange pulls it out of its hole
   with an arrow into the hole. The view turns to the face the pin goes into: the motors' backs from
   behind, the pins under the frame with the robot upside down.
3. One long beam per step.
4. A 1:1 Size Guide (Insert › Size Guide) with its hole count on every page that adds a beam, so
   nobody counts holes.

LEGO's own SPIKE Prime and Technic instructions follow the same rules.

Export: PDF, all pages, size 2x. Studio's PDF holds one JPEG per page at about 290 dpi (14.6 MB
in all), so make it smaller for the site:

```sh
python3 scripts/build-guides/shrink.py Studio-export.pdf \
  scripts/build-guides/claw-bot/claw-bot-build-guide.pdf --width 1800 --quality 80
```

That gives 154 dpi on A4, still sharp for the hole numbers and the 1:1 drawings, and 6 MB. The
pages keep their size, so a 1:1 drawing stays true to size when printed at 100 %.

When the course robot changes (`fixtures/claw-bot.ldr`), change the project and export the guide
again.
