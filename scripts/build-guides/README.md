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
