# The site in Safari's engine

The [browser checks](../e2e/README.md) all use Chrome. A fault that only an iPad or an iPhone shows
passes every one of them: on 2026-12-30 the new face chooser was cut at its right edge and its heads
were cropped in Safari's engine, and a label stood across its box's edge, with every check green.

`layout.py` opens the built site's pages, and every dialog their buttons open, in Playwright's WebKit
and in its Chromium, at 1180 × 820 and 390 × 844, in Thai. It fails when in WebKit alone a part sticks
out of what holds it, words are cut, a label stands somewhere else, a button opens no dialog, the page
throws an error, a number typed in a box just pressed does not take the old one's place, or level 1-1
does not run to its result. Lines that wrap a little earlier or later are no fault.

It says how many pages and dialogs it saw in both engines, and names what only one of them opened: a
number that drops (100 on a tablet and 99 on a phone on 2026-12-30) means the check sees less, not that
the site got better.

```sh
docker compose run --rm dev pnpm build
scripts/engines/run.sh out pictures     # needs Docker, and the network the first time
```

`pictures/` then holds each page and dialog twice, `…-chrome.png` and `…-safari.png`. CI runs it on
every pull request (`.github/workflows/ci.yml`, job `safari`) and keeps the pictures for seven days
when it fails (`safari-engine`).

**What it does not say:** WebKit on Linux is Safari's engine, not Safari. How a finger scrolls, the
bars that come and go, a file being saved, sound and the Home Screen are looked at on a real device.

**What a fault here has usually been:**

- a height in per cent inside a box that gets its shape from `aspect-ratio`: let the picture have the
  shape, and the box follow it;
- `1fr` columns with pictures in them: `minmax(0, 1fr)`;
- a box that selects what it holds in `onFocus` alone: Safari puts the caret back as the press ends, so
  what is typed joins the old number (`src/components/select-whole.ts`);
- a floated or flexed `<legend>`: Safari keeps it on the box's top edge. Use a `<span>` with an id and
  `aria-labelledby` on the box.

**A new Playwright:** the image's tag and digest in `run.sh` and the package in `requirements.txt`
move together.
