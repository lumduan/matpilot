# Pictures of LEGO parts

The blocks, the port pickers, the light window, the blocks' help pictures, a run's view and the Robots
page show the real hub, motors, wheel and sensors (`public/parts/*.webp`). They are drawn from the LDraw parts this
repository already holds (`third_party/ldraw/`, see [NOTICE](../../NOTICE)), without LEGO's logo.

To take them again, after a change here or a new LDraw release:

```sh
docker compose run --rm dev node scripts/part-pictures/build.mjs out-part-pictures
python3 scripts/docs-pictures/serve.py out-part-pictures 3399 &
python3 scripts/part-pictures/shoot.py http://127.0.0.1:3399 public/parts   # needs Chrome and Pillow
```

The Learn course's robots from straight above, for a run's flat view
([ADR 0054](../../docs/adr/0054-levels-without-3d.md)), are taken from the same folder with
`--robots`: they go to `public/parts/robots/`, and the `places.json` beside them to
`src/lib/learn/robot-top.json`. Take them again when a course robot changes
(`src/lib/learn/robot-top.test.ts`).

The example robot from above, from the side and from a corner, for the Robots page's pictures of how to
measure ([ADR 0016](../../docs/adr/0016-robots-and-mats.md)), is taken with `--ours`
(`robot-views.json` says from where): it goes to `public/parts/` too, and what is printed to
`src/lib/robots/robot-picture.ts`.

- `parts.json` says which part each picture is of, where it is seen from and how high it is.
- `shoot.py` prints where the hub's lights, button and ports are in its picture. When they move,
  change them in `src/lib/hub/picture.ts`; `picture.test.ts` checks the pictures' shapes.
- A block shows a part 30 to 34 pixels high (`PART_PICTURES` in `src/lib/blocks/fields/images.ts`),
  at three quarters of that on the Blocks page. Look at a new picture at that size first.
