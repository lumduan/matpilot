# MatPilot

**Program a LEGO® SPIKE Prime robot with blocks or Python, try it on a mat in 3D, and learn step
by step.**

<p align="center">
  <img src="docs/images/readme/mats-3d.webp" width="880"
       alt="The Mats page: a LEGO claw robot drives on a colourful example mat in 3D, beside the list of moves of its path.">
</p>

MatPilot is a block-based programming and control web app for LEGO® SPIKE Prime hubs running
[Pybricks](https://pybricks.com) firmware. It is built for education and for robotics competitions
(WRO and other open or school-run events), with or without a gamepad.

MatPilot runs entirely in your browser. There is no backend, no account, and no telemetry: the app
is a set of static files, and it talks to the hub directly over Web Bluetooth (or Web Serial, for
a USB cable). There are two
optional exceptions: if you save or load block programs on GitHub, the page talks to GitHub's API
with a token you give it ([ADR 0011](docs/adr/0011-save-load-github.md)); and if an adult turns on
the AI helper with their own key, the program and the child's question go to the AI company they
chose (Anthropic, OpenAI or DeepSeek) when the child presses Ask
([ADR 0015](docs/adr/0015-ai-helper.md)).

## Watch the tour

<p align="center">
  <a href="https://youtu.be/WALiigfqwvQ">
    <img src="docs/images/readme/demo-video.webp" width="880"
         alt="Watch MatPilot's tour on YouTube, 2 minutes 40 seconds. The picture is a moment of it: Learn level 1-5, Around the flower bed, with its goal, the claw robot driving round the flower bed in 3D, and the blocks of its program. Press to watch.">
  </a>
</p>

The picture opens the tour on YouTube: [youtu.be/WALiigfqwvQ](https://youtu.be/WALiigfqwvQ), under
three minutes. It speaks English or Thai: choose the audio track in the player's settings (the
gear), and captions in either language. Each Learn unit also has a short lesson in the
[Learn with MatPilot](https://www.youtube.com/playlist?list=PLAb6zdlT3J9E) playlist, on
[MatPilot's YouTube channel](https://www.youtube.com/@matpilot-edu).

## A tour

<p align="center">
  <img src="docs/images/readme/infographic.webp" width="880"
       alt="MatPilot's highlights, drawn as a blueprint. Make it: blocks and Python, your LEGO model in 3D, tap a path. Try it: on a mat in 3D, on the real robot, drive with a controller. Learn and share: the Learn course's levels, from the first move to two robots working as a team, with stars and a certificate for each unit; make your own levels; save on GitHub; an AI helper. Anywhere: works without the internet, no account and no tracking, docs with pictures. Free and open source.">
</p>

### Blocks and Python, side by side

<p align="center">
  <img src="docs/images/readme/blocks.webp" width="880"
       alt="The Blocks page: picture blocks (a smile on the hub, move 300 mm, turn right 90°, if the colour sensor sees red then run motor C) and the Python they make, beside them.">
</p>

Snap picture blocks together (a dial for turns, a 5×5 grid for the hub's lights), and the Python
they make appears beside them, line by line. Edit the Python and **Update blocks** turns it back
into blocks. Press **Run** to send it to the hub over Bluetooth or a USB cable.

### Robots: from a LEGO model, in 3D

<p align="center">
  <img src="docs/images/readme/robots-3d.webp" width="640"
       alt="The Robots page's Make it from a LEGO model dialog: the example claw robot in 3D, with its hub, motors and sensors marked, and drawings of it from above and from the side.">
</p>

Build a robot in BrickLink Studio, export it as LDraw, and MatPilot shows it in 3D and works out
its size, wheels, motors and sensors, where its weight is, and whether it stands on its wheels.
You only pick the ports. This is the course's example claw robot.

### Mats: plan a path, then watch it run

<p align="center">
  <img src="docs/images/readme/mats-path.webp" width="880"
       alt="The Mats page's Path tab on the Harbour Town mat: the robot in its garage, and a numbered path to the warehouse, back out, and on to the red house, with the list of moves beside it.">
</p>

Add a mat's printing PDF and MatPilot reads its real size. Tap points on the mat and the robot's
path appears, numbered, with every move listed: drive to a point, back up, turn, follow a line,
square up on a wall. **Send to Blocks** makes them blocks; **Run it on the mat** plays the run back
from above or in 3D (the picture at the top). The mat here, _Harbour Town_, was drawn for MatPilot
([its source](scripts/docs-pictures/readme-mat/)): deliver each coloured parcel from the
warehouse to the house of the same colour, following the black line along the white roads.

### Learn: 180 levels, one step at a time

<p align="center">
  <img src="docs/images/readme/learn-all.webp" width="880"
       alt="Every level of the Learn course, by unit: 18 units from Build your robot to Know where you are, each level shown by its own 3D picture.">
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/images/readme/learn-level.webp"
        alt="Level 1-4, Push the parcel: the claw robot has pushed the blue parcel into the Blue house in 3D, and the level says Passed, with three stars."></td>
    <td width="50%"><img src="docs/images/readme/learn-mission.webp"
        alt="Level 10-4, Busy day: a town with blue, yellow and green houses, two parcels on cards, and the claw robot in its start area, in 3D."></td>
  </tr>
  <tr>
    <td>Push the parcel: passed, with three stars.</td>
    <td>Busy day: two parcels, three versions of the cards.</td>
  </tr>
</table>

Each level is a small problem for the claw robot on a mat, from the first move to a whole
competition table with a score sheet. Press Run and watch it in 3D; the same program runs on the
real robot. Make levels of your own and share them as a file or on GitHub.

## Project status

**Early, pre-alpha.** It is not ready for classroom or competition use.

What works today:

- **Home page and Docs** (`/docs`): how to start, putting Pybricks on the hub, and every page
  explained with pictures, for children and the grown-ups helping them.
- **Compatibility check:** tells you whether this browser and device can use Web Bluetooth, and why
  not if they cannot.
- **Read-only hub probe:** connects to a SPIKE Prime hub running Pybricks firmware and reads its
  name, firmware revision, and protocol version. It writes nothing to the hub.
- **USB cable** (tried on a hub on Pybricks v4.1.3, 2026-11-08): besides Bluetooth, the Blocks,
  Program and calibration pages connect with a USB cable to a hub on Pybricks v4.1.1 or newer,
  through Web Serial ([ADR 0018](docs/adr/0018-usb-connection.md)).
- **Blocks** (`/blocks`): snap blocks together to program the hub in a full-window editor. Simple
  blocks for beginners choose motors and sensors by port and set turns, steering, speeds and the
  hub's lights with pictures: a dial, a steering path, a lever, a 5×5 grid. The detailed blocks,
  one Pybricks command each with devices set up by name, fold under **Advanced**. The Python they
  make opens beside them or fills the window, and every motor stops when the program ends or is
  stopped. The Python can be edited there too: **Update blocks** turns it back into blocks, and
  anything that has no block yet is marked in red where it is. A bar above the blocks shows what is plugged into each port, with live values. Make
  blocks of your own (**Functions**) and keep them in tabs, like a browser's: each tab becomes a
  Python file that the main tab imports. Copy and paste work between tabs, and a shared variable
  (🌐) is there for a value every tab needs. Undo and redo buttons take changes back. **Save** and **Load** keep programs in a file on your computer, or
  in a GitHub repository that a team shares, without replacing a teammate's newer version.
  **Controller** blocks drive the robot and run motors from a controller connected to the hub
  (the Xbox controller for now); buttons and sticks are picked on a picture of the controller, and
  a Controller panel shows them live while the program runs. **Upload** puts the program on the
  hub for its centre button to start, and **Debug** runs it on the real robot one block at a
  time, every motor held still while it waits
  ([ADR 0036](docs/adr/0036-debug-on-the-real-hub.md)). Built with Blockly.
- **Robots** (`/robot`): describe your robot: its size, wheels, motors and sensors. MatPilot
  draws it to scale, works out how fast it drives (by the hub's own rules) and how much room it
  needs to turn, and checks it against the WRO 2026 RoboMission rules. **Measure on the floor**
  runs two short programs on the robot (drive 1 metre, turn ten times) and corrects the wheel size
  and the gap between the wheels from what a tape measure says. **Make from a LEGO® model** reads a
  robot built in BrickLink Studio and exported as LDraw, shows it in 3D, and works out its size,
  wheels, motors and sensors, with only the ports to pick; **Fill in from the hub…** picks them
  from what is plugged into the hub ([ADR 0037](docs/adr/0037-ports-from-the-hub.md)). A block
  program chooses its robot: the drive base in its Python follows it, and the Blocks page shows
  the ports it will use.
- **Mats** (`/mats`): add the mat's printing PDF and MatPilot reads its real size from the file
  (a photo works too, with its size typed in). Place your robot on it, drag and turn it, see
  whether it fits the start area, measure distances, and mark areas. **Run a program on the
  mat**: the program's own Python runs in the browser and the robot's path is played back, with
  a warning when it leaves the mat or runs out of time. Its sensors read the mat: the colour
  sensor sees the picture under it (by the hub's own colour rules), the distance and touch
  sensors find the mat's edges and the solid objects you mark. **How sure is it?** shows where
  the real robot may end, from its measured drift. **Path**: click points on the mat and they
  become "turn" and "move" blocks on the Blocks page. Robots and mats are saved on this
  computer, or on GitHub with the same setup as programs.
- **Learn** (`/learn`): a course of 180 levels in 18 units, from building the claw robot to
  competition tables with a score sheet, two robots working as a team, a robot that reacts
  when something happens, and one that keeps track of where it is, like a navigator. Each level is a small problem on a mat, with its goal,
  hints and stars; the program runs in the browser and is shown in 3D, and the same program runs
  on the real robot. Each unit starts with a short lesson clip, in English or Thai
  ([ADR 0030](docs/adr/0030-lesson-videos.md)). After the units, **Projects** (`/learn/projects`)
  give a few levels for each of MatPilot's videos on a real technology: keeping a lane, keeping
  a gap to the car ahead, and finding the way without GPS
  ([ADR 0033](docs/adr/0033-projects-in-learn.md)). Progress stays in the browser and can be
  saved to a file. **Make your own level** (`/learn/make`) and share it as a file or on GitHub
  ([ADR 0022](docs/adr/0022-learn-course.md), [ADR 0023](docs/adr/0023-make-your-own-level.md)).
- **AI helper** (on `/blocks`, off until an adult sets it up): explains the open tab's program, or
  reviews it with hints rather than answers, using Anthropic, OpenAI or DeepSeek with the adult's
  own key. Children learn to prompt: a checklist ticks the habits of a good prompt as they type,
  "What the AI sees" shows the exact text sent, and a journal keeps earlier prompts to compare.
  Every answer is marked as coming from an AI.
- **Program & Monitor** (`/program`): write MicroPython, run it on the hub, and watch its output as
  text (like Arduino's Serial Monitor) and as a live graph (like its Serial Plotter). The program is
  compiled in the browser.
- **Hardware test page** (`/hardware-test`): walks a tester through the hardware checks with a real
  hub, records the results in the browser, and produces a report for the
  [compatibility table](docs/compatibility.md).
- **Without the internet, and as an app:** the button at the top of every page installs MatPilot
  (Chrome, Edge) and keeps a copy on the device, so it works at a competition with no internet
  ([ADR 0024](docs/adr/0024-offline-app.md)).
- **English, Spanish and Thai:** a language button at the top of every page; Thai by itself on a
  device that keeps Thailand's time or puts Thai first, Spanish where the browser puts Spanish
  first. The blocks start in English, and a button beside them shows their words in the site's
  language ([ADR 0029](docs/adr/0029-languages.md), [ADR 0061](docs/adr/0061-spanish.md)). The guide
  and the videos are in English and Thai so far.

Blocks that do things at the same time ([ADR 0025](docs/adr/0025-tasks.md)) and two robots on one
mat ([ADR 0026](docs/adr/0026-two-robots.md)) are built, with their Learn units; two robots run in
the simulation so far, and wait for a second hub to be tried for real. See the
[roadmap](docs/roadmap.md).

Tested firmware baseline: **Pybricks v4.1.3** on LEGO® SPIKE Prime (moved from v4.0.1 on
2026-11-08; the hardware checks recorded before that date ran on v4.0.1, see
[compatibility.md](docs/compatibility.md)). This is the version MatPilot is tested against, not a
hard requirement.

## Browser and OS support

Web Bluetooth is available only in Chromium-based browsers, so MatPilot supports Google Chrome and
Microsoft Edge on Windows, macOS, ChromeOS, and Android. Details and the reason for each unsupported
platform: [docs/compatibility.md](docs/compatibility.md).

| Browser                                                    | Platform          | Status        | Verified on hardware                                           |
| ---------------------------------------------------------- | ----------------- | ------------- | -------------------------------------------------------------- |
| Google Chrome                                              | Windows 10 and 11 | Supported     | Not yet verified                                               |
| Microsoft Edge                                             | Windows 10 and 11 | Supported     | Not yet verified                                               |
| Google Chrome                                              | macOS             | Supported     | Verified 2026-11-04 (Chrome 156, macOS 27.0.1, Pybricks 4.0.1) |
| Microsoft Edge                                             | macOS             | Supported     | Not yet verified                                               |
| Google Chrome                                              | ChromeOS          | Supported     | Not yet verified                                               |
| Google Chrome                                              | Android           | Supported     | Not yet verified                                               |
| Microsoft Edge                                             | Android           | Supported     | Not yet verified                                               |
| Firefox                                                    | All platforms     | Not supported | Not yet verified                                               |
| Safari                                                     | macOS             | Not supported | Not yet verified                                               |
| Any browser (Safari, Chrome, Edge, Firefox, ...)           | iOS and iPadOS    | Not supported | Not yet verified                                               |
| Google Chrome, Microsoft Edge                              | Linux             | Not supported | Not yet verified                                               |
| Other Chromium-based browsers (Brave, Opera, Vivaldi, ...) | Any               | Untested      | Not yet verified                                               |

> [!IMPORTANT]
> Web Bluetooth only works in a **secure context**: the page must be served over **HTTPS**, or from
> **`localhost`**. Opening MatPilot over plain `http://` on a network address (for example
> `http://192.168.1.10:8080`) makes the compatibility check fail and keeps "Connect to hub" disabled.

## Quick start

The project toolchain is Node.js **26.13.0** and pnpm **12.16.1**, and it runs in Docker, so you
only need Docker with Compose ([ADR 0005](docs/adr/0005-containerised-toolchain.md)).

```sh
docker compose up dev                     # development server on http://localhost:3300
docker compose run --rm dev pnpm test     # any project script: lint, typecheck, test, build, format
docker compose up --build preview         # production static build on http://localhost:3301
```

To get the static site as files, build the `export` target. It runs lint, typecheck, tests, and
the build inside the container, then writes `out/` on the host:

```sh
docker build --target export --output type=local,dest=out .
```

Serve `out/` with any static file server, over HTTPS or on `localhost`. `next start` is not used:
there is no Node.js server at runtime.

Without Docker, use the versions pinned in [`.nvmrc`](.nvmrc) and the `packageManager` field of
[`package.json`](package.json): `nvm install`, `npm install --global pnpm@12.16.1`, `pnpm install`,
then `pnpm dev` (port 3000) or `pnpm build`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Where the site lives

MatPilot is at **https://matpilot.org**, served by Cloudflare Pages
([ADR 0032](docs/adr/0032-cloudflare-pages.md)). CI builds `out/` and deploys it: `main` to
https://matpilot.org, and `dev`, where work is merged first, to https://dev.matpilot.org. `dev`
goes into `main` once the maintainer has tried it there. A pull request from this repository gets
a preview link of its own. The lesson clips are added at deploy time from a GitHub Release.

## Documentation

- The Docs for using MatPilot are in the app itself, at `/docs`.
- [docs/architecture.md](docs/architecture.md): layers, data flow, and what is implemented
- [docs/compatibility.md](docs/compatibility.md): browser and platform support matrix
- [docs/protocol/pybricks-ble.md](docs/protocol/pybricks-ble.md): the Pybricks BLE protocol MatPilot
  uses, cited to upstream source; [pybricks-usb.md](docs/protocol/pybricks-usb.md): the same over
  a USB cable
- [docs/roadmap.md](docs/roadmap.md): planned milestones
- [docs/security-review-2026-12.md](docs/security-review-2026-12.md),
  [docs/accessibility-review-2026-12.md](docs/accessibility-review-2026-12.md) and
  [docs/performance-review-2026-12.md](docs/performance-review-2026-12.md): the December 2026
  reviews, what they fixed and what is left
- [scripts/e2e/](scripts/e2e/README.md): end-to-end checks of the built site in a browser
- [scripts/docs-pictures/](scripts/docs-pictures/): how the Docs' pictures and this README's are
  taken from the built site (`docs_pictures.py`, `readme_pictures.py`), and the Harbour Town
  example mat (`readme-mat/`)
- [docs/adr/](docs/adr/): architecture decision records
- [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [CLAUDE.md](CLAUDE.md) (for AI
  coding agents)

## License

MatPilot is released under the [MIT License](LICENSE), copyright (c) 2026 Sarat Sonsuk.
Third-party attributions are in [NOTICE](NOTICE).

---

LEGO® is a trademark of the LEGO Group of companies which does not sponsor, authorize or endorse
this site. SPIKE, MINDSTORMS, Technic and BrickLink are trademarks of the LEGO Group. Xbox is a
trademark of Microsoft Corporation. WRO is a trademark of the World Robot Olympiad Association.
“Python” and the Python logos are trademarks or registered trademarks of the Python Software
Foundation. Other names, such as GitHub, Claude, OpenAI, DeepSeek, Chrome and Edge, belong to their
owners and are used only to say what MatPilot works with. MatPilot is an independent project and is
not affiliated with, sponsored by, or endorsed by any of these organisations or by the Pybricks
project.
