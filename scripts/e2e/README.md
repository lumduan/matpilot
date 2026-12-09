# End-to-end checks

Maintainer's checks of the built site in headless Chromium, as a child would use it. They are
not part of `pnpm test` or CI: they need a browser and a served build. Each prints `PASS` or
`FAIL` per check, then a count, and exits 1 when anything failed.

| Script                  | What it checks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `blocks_history.py`     | The Blocks page's Undo and Redo at six widths from 360 to 1280 px: nothing covers them, they cover none of Blockly's buttons and not the categories, and Undo takes back a change ([accessibility review](../../docs/accessibility-review-2026-12.md))                                                                                                                                                                                                                                                                                                                           |
| `offline.py`            | MatPilot without the internet ([ADR 0024](../../docs/adr/0024-offline-app.md)): installable, Keep on this device saves every file, with the server switched off every page opens and a Learn level passes, No internet, a new build's notice (Later, Reload now), Check for a new version, updating by itself as MatPilot opens, Remove the copy. It serves its own copy of `out/` (port `E2E_SITE_PORT`, 3397) so it can switch the server off                                                                                                                                  |
| `keyboard.py`           | The keyboard ([accessibility review](../../docs/accessibility-review-2026-12.md), fixed 2026-12-06): Down from the Blocks page's search box reaches the categories and Up comes back; a dialog opens on its first field, or on its title, never on Close                                                                                                                                                                                                                                                                                                                         |
| `learn_own_level.py`    | Make your own level ([ADR 0023](../../docs/adr/0023-make-your-own-level.md) D1-D10): the maker, ▶ Try it, saving to and loading from GitHub (a fake one inside the browser: nothing leaves the machine), the file on this computer, a phone's width                                                                                                                                                                                                                                                                                                                              |
| `learn_own_versions.py` | ADR 0023 D11-D13: a loaded proof run again, versions of the mat, predict levels                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `learn_own_more.py`     | ADR 0023 D14-D16: a level driven by a recording of the controller (a fake gamepad), blocks of your own, guides                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `learn_parking.py`      | Learn unit 12 ([ADR 0022](../../docs/adr/0022-learn-course.md)): its levels load their own robot, with the parking sensor, and pass in the simulation's worker; other levels keep the claw robot                                                                                                                                                                                                                                                                                                                                                                                 |
| `learn_tables.py`       | Learn unit 13, Competition tables (ADR 0022): the map lists it, a level's title is the page's heading, and the score sheet shows a run's points, failed and passed, the lowest over the versions of the mat, with parking counted only after a job                                                                                                                                                                                                                                                                                                                               |
| `learn_level_tools.py`  | A Learn level's tools (ADR 0022, 2026-12-08): Robot to start puts the robot back and keeps the blocks; the turn dial takes a way and typed degrees, and keys typed there never reach the blocks; Edit on the Python view refuses Python with a mistake or a block the level does not give, makes blocks from Python that uses only its blocks, and Undo takes that back                                                                                                                                                                                                          |
| `learn_step_through.py` | Step by step on a Learn level (ADR 0028): Back, Next (the robot played to the next block), the slider, the keys, Play to the end and the run's end, Done; the block glowing, its Python line marked, the values, tapping a block, "×2"; both places of "at the same time" glowing; Pause opening it where the robot is                                                                                                                                                                                                                                                           |
| `sounds_and_history.py` | The sounds (src/lib/sound/), counted in the page's Web Audio: typing a number on a block clicks and the top bar's switch silences it; the typed number dark on white with a pale yellow selection in both colour schemes; a block dragged in snaps with a click; a Learn level's Undo and Redo placed clear of Blockly's buttons, the level's own blocks and the Python at three widths on two levels, taking the block out and back, silently; Run's beep, the motors while the run plays and the result's sound; the Success or Try again sign; Motor sound muting Watch again |

They need Python 3.10+, `websocket-client` and Pillow (as `scripts/docs-pictures/` does, whose
`Page` they use), and Chromium or Chrome:

```sh
docker compose run --rm dev pnpm build
python3 scripts/docs-pictures/serve.py out 3399 &
export CHROME=/path/to/chrome
python3 scripts/e2e/blocks_history.py http://127.0.0.1:3399
python3 scripts/e2e/learn_own_level.py http://127.0.0.1:3399
python3 scripts/e2e/learn_own_versions.py http://127.0.0.1:3399
python3 scripts/e2e/learn_own_more.py http://127.0.0.1:3399
python3 scripts/e2e/learn_parking.py http://127.0.0.1:3399
python3 scripts/e2e/learn_tables.py http://127.0.0.1:3399
python3 scripts/e2e/learn_level_tools.py http://127.0.0.1:3399
python3 scripts/e2e/learn_step_through.py http://127.0.0.1:3399
python3 scripts/e2e/sounds_and_history.py http://127.0.0.1:3399
python3 scripts/e2e/keyboard.py http://127.0.0.1:3399
python3 scripts/e2e/offline.py out   # serves its own copy, see above
```

Each starts its own browser with a fresh profile, so it never touches anyone's programs. The
DevTools port is `E2E_PORT` (9361, 9363, 9364, 9365, 9366 and 9367 by default); screenshots go to `E2E_SHOTS`, or a new
temporary folder, never into the repository.

To check the preview image's security headers too, serve the image instead of `out/`
(`docker run --rm -p 127.0.0.1:3398:8080 matpilot-preview:local`) and run the scripts against
`http://127.0.0.1:3398`: they then run under the header CSP, Web Workers included
([security review](../../docs/security-review-2026-12.md)).
