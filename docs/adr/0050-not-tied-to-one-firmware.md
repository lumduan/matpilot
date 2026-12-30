# ADR 0050: Not tied to one firmware (a plan)

- Status: **Proposed.** Nothing here is built. The maintainer agreed on 2026-12-30 to the three
  parts in outline (our own copies; blocks that are not tied to one firmware; a small try in Rust).
  **Step a, the copies (D1), is agreed and runs on 2026-12-30.** When Pybricks is written to is
  decided too: later, by the maintainer (D3). The rest of D1 to D7 is open.
- Date: 2026-12-30
- Builds on:
  - [ADR 0038](0038-more-boards.md): other boards, the ESP32 first, and the library named `matpilot`.
    Accepted, and not opened again here;
  - [ADR 0007](0007-ble-transport-writes.md) and [ADR 0018](0018-usb-connection.md): how the page
    talks to a hub;
  - [ADR 0014](0014-python-editing-on-blocks-page.md): Python read back into blocks;
  - [ADR 0035](0035-supporting-matpilot.md): where money comes in, which matters for the licences.

## At a glance

| Question                                               | Short answer                                                                                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| If Pybricks stopped tomorrow, does MatPilot stop?      | **No.** Hubs that have Pybricks go on working. What would be lost is **putting it on another hub**                                         |
| May we keep copies?                                    | **Yes, privately. Now** (D1)                                                                                                               |
| May we give the firmware file away?                    | **Not yet** (D2). It is not all MIT: one part forbids commercial use, and one part's licence text we have not found                        |
| Our own install page?                                  | **Prepare it, do not build it** (D3). The maintainer asks Pybricks first, later on; until then the site links to their installer, as today |
| Fork Pybricks' C, or write a new hub firmware in Rust? | **Fork the C, and only if Pybricks stops** (D4). A new firmware is a way to learn, not a way to be safe                                    |
| What makes MatPilot free of any one firmware?          | **The same blocks on a second board** (D5): ADR 0038's plan. LEGO [stopped selling SPIKE Prime][lego-end] on 30 June 2026                  |
| Rust on the ESP32?                                     | **Yes, small, in a repository of its own** (D6, D7), beside ADR 0038's library and not in its place                                        |

Pybricks is well and busy today: its newest test version, v4.2.0b3, [came out][fw-420b3] two days
before this was written. This is insurance, not an alarm.

**How this was written.** By reading sources on 2026-12-30. Nothing was built, installed or tried on
a hub or a board. The licence parts are a careful reading by somebody who is **not a lawyer**.
`FW` is Pybricks' firmware at tag v4.1.3 ([c860b6a0][fw]); `MP` is MicroPython at
[0fd6c573][mp].

## What was found

### 1. What we depend on, and what we do not

| Part of Pybricks                         | Where it is today                                          | If Pybricks vanished                  |
| ---------------------------------------- | ---------------------------------------------------------- | ------------------------------------- |
| The compiler that makes a hub's programs | On our own site (`@pybricks/mpy-cross-v6`, MIT)            | Nothing changes                       |
| The language of the messages to the hub  | Written down with sources in [docs/protocol](../protocol/) | Nothing changes                       |
| The firmware on a hub                    | On the hub                                                 | Nothing changes, until it is replaced |
| **The installer**                        | Pybricks' site; `PybricksInstall.tsx` only links to it     | **No new hub, and no repaired hub**   |
| **The firmware file**                    | Pybricks' releases                                         | **The same**                          |
| Fixes, and hubs with new electronics     | Pybricks' work                                             | Nobody makes them                     |

### 2. The released file holds two firmwares

`pybricks-primehub-v4.1.3.zip` is 476,754 bytes ([release][fw-release]). By its build script it holds a firmware for
**each of two kinds of SPIKE Prime hub**, with different main chips (FW `tools/combine_firmware.py`,
[lines 11-17][fw-combine]; the file itself was not opened):

| Kind | Main chip | Known to Pybricks since                                                 |
| ---- | --------- | ----------------------------------------------------------------------- |
| F4   | STM32F413 | before that; the [only one in 4.0.1][fw-401]                            |
| H5   | STM32H562 | 4.1.0b1, July 2026: "slightly updated electronics" ([changelog][fw-h5]) |

They look alike. MatPilot's docs do not mention the second kind, and nothing says on which kind our
hub tests were made.

### 3. Whose licence is in the file

"Pybricks is MIT" is true of the files Pybricks wrote. Its own licence says that the firmware as a
whole is more restricted: it holds "components that prohibit you from charging for the Pybricks
firmware" ([LICENSE, lines 23-34][fw-lic]).

| What is inside                                                    | Licence                                                                                                                                                  | May we change it?   | May we give it away?                                                     | With money involved?                      |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------ | ----------------------------------------- |
| Pybricks' own files (each says so in its first lines)             | MIT                                                                                                                                                      | Yes                 | Yes, with the notice                                                     | Yes                                       |
| MicroPython                                                       | MIT, with a [list of other open licences][mp-lic]                                                                                                        | Yes                 | Yes, with the notices                                                    | Yes                                       |
| **BTstack**, the Bluetooth part                                   | Its own: use, change and giving away "solely for personal benefit and **not for any commercial purpose or for monetary gain**" ([4][bt-4])               | Yes, on those terms | On those terms                                                           | **No**, without a licence from its makers |
| ST's USB library                                                  | [SLA0044][st-lic]: only on ST's chips (4), and never "in any manner that would subject this software to any Open Source Terms" (5)                       | Yes, on those terms | Yes, on those terms. So **the file as a whole must never be called MIT** | Not forbidden by the text                 |
| Other ST files                                                    | [BSD with a line added][st-bsd5]: only on ST's chips                                                                                                     | Yes, on those terms | Yes, on those terms                                                      | Not forbidden by the text                 |
| **Texas Instruments' script** for the Bluetooth chip              | **Missing.** The [file][ti-file] carries none, `ReadMe_OSS.txt` does not name it, and TI's page says only ["see the accompanying license file"][ti-page] | Not known           | Not known. Pybricks, BTstack and MicroPython all publish it              | Not known                                 |
| **LEGO's small starter program** (not in the file, but needed: 4) | LEGO's, given to Pybricks "with permission for the express purpose of restoring the firmware on LEGO hardware" ([mboot.txt][fw-mboot])                   | No                  | **Not on the word given to Pybricks**                                    | No                                        |

So for the file as a whole:

- **Keep it:** yes.
- **Give it away:** only unchanged, with the licence texts it carries (`ReadMe_OSS.txt`), free, from
  a place with no commercial purpose, and only once TI's text has been read. Even then BTstack's
  "personal benefit" is a narrow word for a public site.
- **A version we changed:** the same, and under another name than Pybricks. No written rule of
  theirs about the name was found.

**If MatPilot ever charged for something**, or shipped hubs with the firmware on them:

- our own code, MicroPython, Pybricks' own files and the compiler we use: no change;
- the firmware file may not come from us at all, unless BTstack's makers sell us a licence (their
  file gives an address to ask; no price was found);
- a link to Pybricks' own installer stays fine, because then we give nothing away.

**It is nearly clean today, and not quite.** All of MatPilot is free, and since 2026-12-30 nobody is
asked for money ([ADR 0035](0035-supporting-matpilot.md), its amendment in PR #461). What is left is
YouTube's adverts on the videos. Whether a free page beside those is "a commercial purpose" is a
question for BTstack's makers. We should not answer it ourselves.

### 4. How a browser installs it

The browser speaks **DFU**, a common way of updating over USB, through **WebUSB**.

| System                    | Works?                                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Chrome or Edge on a Mac   | Yes; ["nothing special is necessary"][webusb]                                                                               |
| Chrome or Edge on Windows | Yes, but Windows may lack the driver. Pybricks' public installer has a page of [steps in Device Manager][code-win] for that |
| Chrome or Edge on Linux   | Yes, after an administrator adds [a rule][pb-linux] that lets the browser use the hub                                       |
| Chrome on Android         | [WebUSB is there][bcd]. Not checked with a hub                                                                              |
| Firefox; Safari; any iPad | [No][bcd]                                                                                                                   |

**Two ways into update mode.** _Quick:_ a running hub is told over the cable to restart into it
([FW `tools/flash/`][fw-quick]). _By hand:_ hub off, cable out, hold the Bluetooth button, cable in,
wait for pink, green, blue, let go. The second also works on a hub whose firmware is broken.

**What is written where** (FW `tools/flash/dfu.py`):

| Kind                                              | How the tool [tells][dfu-kind]       | What it writes                                                                                                                   |
| ------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| F4, by the button                                 | The hub calls itself version 1.00    | **[LEGO's starter program first][dfu-mboot]** (32 KB), then the firmware. This starter is a copy taken from LEGO's own version 3 |
| F4, already in the second starter (the quick way) | Version 3.00, memory in large blocks | The firmware                                                                                                                     |
| H5                                                | Version 3.00, memory in small blocks | The firmware, its safety byte first                                                                                              |

**A failed install is not a dead hub.** The first 32 KB (F4) or 64 KB (H5) belong to a starter the
installer never writes ([F4][f4-ld]: "Non-erasable"; [H5][h5-ld]), and the tool writes the first
bytes of the firmware **last**, so that a hub whose cable came out will ["fall gracefully back into DFU mode"][dfu-last].
Then: do it again, by the button if needed. One warning for anybody who builds a firmware: FW's build
stops when one byte is wrong, under the heading ["Safety requirement for SPIKE Prime"][fw-safety].
**What happens to a hub without it is not written there**, so nobody should find out on a child's hub.

**The way back to LEGO's firmware** is in Pybricks' installer ("Restore LEGO® firmware"), and LEGO's
app then brings the hub up to date. The files are LEGO's, given to Pybricks
[for restoring only][code-lego]. MicroPython also [describes][mp-hub] how to save the firmware of
one's own F4 hub before changing it.

**The surprise: the public source of Pybricks' installer cannot install 4.1.3.** At its last commit
(April 2026) it reads only [older firmware files][code-meta], writes to [the older place][code-addr],
and turns away [the H5 hub][code-h5]. The page people use today is newer than that source. So a copy
of `pybricks-code` gives us its words and its method, not a working installer. The two complete
chains we **can** copy are:

- 4.1.3, with Pybricks' own command-line tool (FW `tools/flash/`, MIT, with LEGO's starter beside it),
  for our own hubs;
- 4.0.1, whose file still has [the older form][fw-401-meta], with the public installer. F4 hubs only.

### 5. What our own install page would need

| Need                     | What it means here                                                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No third-party requests  | The file must be on our own site: 0.5 MB, small beside the site. `connect-src` does not change                                                                                        |
| Headers                  | `docker/security-headers.conf` says `usb=()`: nobody may use WebUSB. It would become `usb=(self)`                                                                                     |
| Code                     | The method of `dfu.py` in TypeScript (MIT; a NOTICE entry), with tests on a pretend hub, for three cases                                                                              |
| LEGO's starter           | For an F4 by the button. Either only the quick way is offered, or LEGO or Pybricks says yes, or we build one: MicroPython has [its own for this hub][mp-hub], not tried with Pybricks |
| NOTICE and licence texts | BTstack, ST, MicroPython, Pybricks, and **TI's missing one**; accepted by the person before Install, as Pybricks asks today                                                           |
| Checks                   | `verify-export.mjs`, the offline list, and a real hub of **each** kind, on Windows, a Mac and Linux                                                                                   |
| Forever after            | Every Pybricks version again, and the help when a hub does not come back                                                                                                              |

### 6. A fork in C, or a new hub firmware in Rust

| Part                | In Pybricks 4.1.3                                                                                                                                   | New, in Rust                                                                                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Motors, drive base  | Eight files, 4,922 lines ([`lib/pbio/src`][fw-src]), run [every 5 ms][fw-loop]: speed up, hold, slow down, know when stuck, two wheels as one robot | The hardest part. It is not the lines, it is the trying on real motors: Pybricks' licence line begins in 2018                                                                                   |
| Sensors             | LEGO's own protocol, for six ports at once ([`port_lump/`][fw-lump])                                                                                | Known, and fiddly: the sensor goes quiet if nobody answers in time                                                                                                                              |
| Bluetooth           | 3,389 lines over BTstack, and [the Xbox controller][fw-xbox]                                                                                        | [TrouBLE][trouble] (MIT or Apache-2.0) can find and join devices. **Nobody was found using it with this hub's chip or with an Xbox controller.** The chip needs TI's script all the same        |
| Charging            | [Current limits set for this hub][fw-charge], a pause after an hour, and [switching off][fw-battery] at 3.0 V a cell                                | A mistake here is not a wrong turn, it is a lithium battery treated badly                                                                                                                       |
| The child's program | MicroPython                                                                                                                                         | MicroPython again (it can be [built into][mp-embed] another program, in C), or a small language of our own, and then Python editing ([ADR 0014](0014-python-editing-on-blocks-page.md)) is gone |
| Two kinds of hub    | Both                                                                                                                                                | Twice the work. [embassy][embassy] (MIT or Apache-2.0) names both chips                                                                                                                         |

There is a real Rust firmware for this hub, [spike-rtic][rtic] (MIT, April 2026, F4). It is honest
work, and its own manual is the best answer to "how hard is it?" ([section 7][rtic-7]): motors
within ±9°, "nowhere near Pybricks'"; no speed control; one sensor at a time; **no Bluetooth**. Its
[install line][rtic-dfu] names the USB number that Pybricks lists for the [Robot Inventor hub][fw-pid],
and writes over the place where LEGO's second starter is.

What Rust would gain is real but small: no BTstack and no ST USB library, so nobody could forbid
charging for that part. MatPilot does not charge.

### 7. Where a second board plugs in

Pybricks' names are in 17 files of `src/` (tests not counted), in six places that matter:

| Seam                       | Files today                                                                                                                                              | What a second board brings                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1. **The link**            | `src/lib/ble/hub-connection.ts`, `src/lib/usb/serial-link.ts`; the pages that run programs reach them through `HubRunner` in `src/hooks/useHubRunner.ts` | Its own link with the same few verbs: connect, run, stop, send a line, hear output, leave   |
| 2. **What is sent**        | `src/lib/pybricks/compiler.ts`, `mpy.ts`, `upload.ts`                                                                                                    | Its own sender. An ESP32 gets text; `useHubRunner` must stop calling `compileUpload` itself |
| 3. **The Python**          | `src/lib/blocks/generator.ts`, `need()` in `generator-context.ts`, the list of names in `pybricks.ts`                                                    | Its Config and its imports (ADR 0038). The words stay                                       |
| 4. **Which board**         | `src/lib/robots/profile.ts`, `src/lib/blocks/program-meta.ts`                                                                                            | One field, the board; a file without it is SPIKE Prime                                      |
| 5. **The pretend one**     | `src/lib/sim/pybricks.ts`                                                                                                                                | The same package under the name `matpilot`                                                  |
| 6. **Programs of our own** | `src/lib/devices/hub-source.ts`, `src/lib/debug/hub-module.ts`, `src/lib/robots/drive-program.ts`, `line-program.ts`, `calibrate.ts`                     | Each written again, or greyed on that board until it is                                     |

On the branch of ADR 0038's bench (PR #351), `src/lib/boards/link.ts` already has the smallest link
there can be: `ByteLink` sends bytes, hears bytes, and says when the cable is gone. MicroPython's
client sits on it. **A firmware in Rust would sit on the same `ByteLink`.**

Seam 5 shows that it can be done: the simulation is already a second implementation of Pybricks'
words, written by us, and the tests run every block's Python through it.

### 8. Rust on the ESP32 today

- Rust for this chip needs [Espressif's own version of the compiler][esp-tool], because the classic
  ESP32's processor is not in the ordinary one. Espressif publishes [a container][idf-rust] with all
  of it inside.
- **The newest library may refuse our board.** `esp-hal`, Espressif's Rust library, says since
  September 2026 that ESP32 chips ["below v3.0 are not supported"][hal-new], and its programs
  [stop at the start][hal-assert] on one. The bench wrote down our board as "ESP32-D0WD"; Espressif's
  tool calls a v3 chip ["ESP32-D0WD-**V3**"][esptool-v3]. So ours is **probably older**. It has not been read yet (step e).
- **The way round is a matching set from April 2026**: [esp-hal 1.1.0][hal-110] (any chip version),
  [esp-generate 1.3.0][gen-130], which starts a project for it, and the container
  `espressif/idf-rust:esp32_1.95.0.0`. That container is also the newest for this chip, and too old
  for the newest `esp-hal`.
- The parts we need are there but marked **unstable**, which means that their names may change: the
  pulse counter (its [own example][hal-pcnt] reads just such an encoder) and the motor PWM. In a
  pinned set nothing changes by itself.
- **Without a board:** the thinking parts are plain Rust and are tested on a computer, as the
  [Rust on ESP book][book-test] advises. Espressif's [QEMU][qemu] pretends to be an ESP32 with a
  serial port and timers, but has no Bluetooth and no pin switching (GPIO matrix), and its list does
  not name the pulse counter or the motor PWM. So it can try "a program arrives over the cable"
  and cannot try "a motor turns".

## Decisions

**D1. Keep our own copies, now, privately.** Pybricks' firmware source with the parts its build needs,
`pybricksdev`, `pybricks-code`, and the released files of 4.1.3 and 4.0.1 with their SHA-256. Beside
them a list: what, from which commit, under which licence. On the maintainer's own storage, not in
this repository and not on a public page. Once a year, or when a new version becomes our baseline,
the same script again.

- _Alternative: a public fork on GitHub._ Kinder to others, but it gives LEGO's starter program away
  in our name (it is in the source tree), and forks of Pybricks exist already.
- _Alternative: nothing, GitHub keeps it._ A repository can be made private or removed in a minute.

**D2. MatPilot gives no firmware away until three answers are in:** TI's licence text; whether
MatPilot, free but with adverts on its videos, is "non-commercial" to BTstack's makers; and whether LEGO's
starter may come from us. Until then the site links to Pybricks, as today. If MatPilot ever charges
for anything, the answer is no without a licence from BTstack's makers.

**D3. Our own install page: prepared, not built.** It would add work for every version and three
open licence questions, to replace something that works. What makes us build it:

- Pybricks' installer is gone, or asks for money, or no longer offers a version MatPilot works with;
- or Pybricks says that it would welcome it.

**Ask Pybricks first, but not now** (the maintainer's word of 2026-12-30). The maintainer writes to
them: a friendly message that says what MatPilot does and thanks them, **once MatPilot has settled and
its teaching clips have been out for a while**. Four questions go into that message: may matpilot.org
offer the unchanged file; what do they do about TI's script; whom did they ask about LEGO's starter;
and would they rather that we link to a certain version? Until then nobody is asked anything, and the
site links to Pybricks' installer as today. Nothing in this plan waits for the message except step d.

- _Alternative: build it now._ Fewer steps for a child, on one site and in Thai. A good reason, but
  not one to skip asking.

**D4. If Pybricks stops: stay on the last version, then fork the C with the smallest changes. Not
Rust.**

| Way                      | When                                            | Why                                                                                                |
| ------------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1. **Stay on 4.1.3**     | At once                                         | It works. Nothing forces a hub to change                                                           |
| 2. **Fork the C**        | When something must be mended                   | All that works goes on working. Builds with free tools. Non-commercial, as Pybricks is             |
| 3. **MicroPython's own** | Only if Pybricks' code could not be used        | [It runs on the F4 hub][mp-hub], but without motor control, so ADR 0038's library must first exist |
| 4. **A new one in Rust** | As a hobby, on a spare hub, after the ESP32 try | Section 6. It never goes on a hub that a child needs                                               |

**D5. Freedom comes from the second board, through ADR 0038.** This ADR adds four rules for the time
when step 25c is built, and no work before it:

1. The **words** (Pybricks' words in Python) are what stays. A firmware is a way to run them.
2. A program and a robot remember their **board**, never the firmware. What runs on the board is
   asked when connecting, as the page asks a hub today.
3. The pages talk to **one small set of verbs** (seam 1), cut out of `HubRunner` in the change that
   brings the second board, not earlier: with one board nobody knows the right cut. For SPIKE Prime
   the Python stays the same to the letter.
4. **One set of programs tests every implementation:** the programs the tests run through the
   simulation are also run through the `matpilot` library.

- _Alternative: cut the interface now._ Work in the most careful code we have, for a guess.

**D6. The Rust try is a workshop beside ADR 0038, not a change of its D1.** The ESP32's blocks still
run on MicroPython with the `matpilot` library. The try has two aims: to learn Rust, and to measure
the same motor in both. If MicroPython keeps time well enough, Rust is not needed there. If not, the
motor part can be the first thing made in Rust, and the words stay in Python. _It lives in its own
small repository_ (MIT, as MatPilot): its tools are about 1 GB, and a site's checks should not wait
for them.

**D7. Pin the April 2026 set, after reading the chip.**

| Way                                       | For our board                                                                                         | Verdict                                                                            |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **A. The April 2026 set**                 | Works with every version of the chip, by its [own setting][hal-110-rev]                               | _Recommended._ Old by a few months, and it holds still                             |
| B. The newest of everything               | Refused, if the chip is older than v3.0                                                               | Only if step e says v3 or newer, and a newer container exists                      |
| C. Rust on top of Espressif's C system    | Not checked                                                                                           | ["A community effort"][esp-idf-rs], and more parts to understand                   |
| D. Buy another board, such as an ESP32-C6 | Has the counter and the PWM ([table][hal-110-table]), and uses the [ordinary Rust compiler][esp-tool] | The easiest Rust, if a board is bought anyway. Not needed to begin. QEMU has no C6 |

## Steps

Each can be the last one. Letters are for this ADR only.

| Step                                  | What                                                                                                                                                                                                              | What it proves                                                                                                                           | Without a board?                                          |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| **a. The copies** (D1)                | One script, run once                                                                                                                                                                                              | We could put 4.1.3 on our own hubs with nobody's site                                                                                    | Yes. Trying it on a hub is a step of its own              |
| **b. Ask Pybricks** (D2, D3)          | The maintainer's message, with the four questions in D3. Not now: once MatPilot has settled and its teaching clips have been out for a while (the maintainer, 2026-12-30)                                         | Whether an install page of ours is welcome                                                                                               | Yes                                                       |
| **c. The seam** (D5)                  | With ADR 0038's 25c                                                                                                                                                                                               | The same blocks on two boards                                                                                                            | Tests yes; the car no                                     |
| **d. The install page** (D3)          | Only when a condition in D3 is met                                                                                                                                                                                |                                                                                                                                          | A pretend hub for the tests, then a real one of each kind |
| **e. Read the chip**                  | Espressif's [web page][esptool-web], Connect. It prints a line with the chip and its version                                                                                                                      | Which way in D7                                                                                                                          | No                                                        |
| **f. Hello from Rust**                | [The page below](#your-first-rust-program-on-the-esp32): a program that counts, and then MicroPython back on the board                                                                                            | The tools work; nothing we do to the board is for ever. _Rust: `fn`, `let mut`, `loop`_                                                  | The building, yes                                         |
| **g. Words**                          | Text lines (`move 200`, `wait 1000`, `stop`) become a list of moves. A wrong line gives its number and a clear sentence, never a crash                                                                            | We can read a program safely. _Rust: `enum`, `match`, `Result`, tests_                                                                   | **Yes, wholly**                                           |
| **h. A pretend motor**                | The controller: how much power now, given where the wheel is and where it should be. A pretend motor with weight and friction answers                                                                             | It arrives, stops, does not swing, never asks for more than full power. _Rust: `struct`, methods, numbers_                               | **Yes, wholly**                                           |
| **i. A program over the cable**       | g and h on the board: type lines in a serial console, and the pretend motor's numbers come back. `stop` ends it at once                                                                                           | Receiving, moving and stopping at once, in one loop. _Rust: who owns the port_                                                           | Yes, in QEMU, or on the bare board                        |
| **j. Count by hand**                  | The encoder's two wires on the board; turn the wheel by hand; the count goes up and down                                                                                                                          | The counting is right: ten turns forward and back end at 0. The motor has no power, so nothing can run away. _Rust: a pin has one owner_ | No                                                        |
| **k. The motor turns a set distance** | Driver and battery box with a switch, wheel off the table. `move 200`, ten times; Stop. A move that takes longer than it should ends by itself                                                                    | A real wheel goes 200 mm. How far off, and how long it runs on after Stop                                                                | No                                                        |
| **l. From the web page**              | A trial page like the bench sends the lines through `ByteLink`, and a sign of life. Pull the cable: the motor stops within about a second (ADR 0038, D4). Then the same moves with MicroPython, on the same motor | The whole way, from page to wheel; and the comparison D6 is for: the longest gap between two rounds, and the error over ten moves        | No                                                        |

Step f replaces what is on the board, so the bench's own try in Chrome (PR #351), which needs
MicroPython there, goes first; or a second board is used.

**What to have for j and k** (from ADR 0038's list): a gear motor with a two-channel encoder that
gives 3.3 V, a two-motor driver whose inputs keep the motors off by themselves, and a battery box with
a switch. No LEGO motor: its plug and its sensor speak LEGO's protocol.

**How the try is laid out**, so that most of it needs no board:

```
words/    plain Rust: text to moves             cargo test, on any computer
motor/    plain Rust: the controller            cargo test, on any computer
board/    the ESP32: cable, counter, PWM        built in the container
```

`board/` is the only folder that knows what an ESP32 is, and it stays thin.

## Missing

Looked for in primary sources on 2026-12-30 and **not found**:

- TI's licence text for the Bluetooth script;
- whether Pybricks has an agreement of its own with BTstack's makers;
- a rule from Pybricks about the use of its name;
- how far LEGO's permission reaches, beyond the sentence quoted;
- whether the second starter gives Windows its driver by itself. MicroPython's source, from which it
  comes, [can][mp-wcid];
- the source of the installer that Pybricks' site uses today;
- what a wrong safety byte does to a hub.

Not checked: MatPilot on an H5 hub; anything on a real hub or board; the commands of the page below.

## Consequences

- If D1 to D7 are accepted, nothing changes for a child today.
- The next change of the baseline version includes a new copy (D1), and a look at whether the
  licence files changed.
- compatibility.md should say on which kind of hub, F4 or H5, a check was made. How to tell without
  update mode was not found.

---

## Your first Rust program on the ESP32

For the maintainer: step f. The first time, most of it is waiting for downloads. **Nobody has run these
commands yet**; they are put together from the tools' own pages, so one of them may need a correction,
and that is a result too.

### What goes where

| Where                                        | What                                                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| The server                                   | **Nothing**                                                                                                    |
| A computer that is not the server            | A program that runs containers, such as Docker Desktop, and Chrome or Edge                                     |
| Inside the container, about 1 GB to download | Rust for the ESP32 and its helpers. Delete the image, and all of it is gone. Your project stays in your folder |
| The board                                    | Your program. **It takes MicroPython's place** until you put that back                                         |

The container never touches the USB cable. It makes one file, and the browser writes that file to the
board. So it is the same on Windows, a Mac and Linux.

### 1. Which chip is it?

Plug the board in and open [Espressif's ESP Tool][esptool-web] in Chrome or Edge. Press **Connect**
and choose the board's port. The page prints a line that begins "Chip is ESP32-D0WD", with a revision.
Write it down: it decides D7. Then disconnect.

### 2. Make the project

In an empty folder, on that computer:

```sh
docker run --rm -it -v "$PWD":/work -w /work espressif/idf-rust:esp32_1.95.0.0
```

You are now inside the container. Fetch the project maker (on a Mac with an Apple chip,
`aarch64` in place of `x86_64`) and let it make a project named `hello`:

```sh
curl -L -o ~/esp-generate https://github.com/esp-rs/esp-generate/releases/download/v1.3.0/esp-generate-x86_64-unknown-linux-gnu
chmod +x ~/esp-generate
~/esp-generate --headless --chip esp32 -o log -o esp-backtrace hello
cd hello
```

### 3. The program

Open `hello/src/bin/main.rs` in any editor, and make it this (shortened from the project maker's own
file):

```rust
#![no_std]
#![no_main]

use esp_backtrace as _;
use esp_hal::{
    clock::CpuClock,
    main,
    time::{Duration, Instant},
};
use esp_println::println;

esp_bootloader_esp_idf::esp_app_desc!();

#[main]
fn main() -> ! {
    let config = esp_hal::Config::default().with_cpu_clock(CpuClock::max());
    let _board = esp_hal::init(config);

    let mut count = 0;
    loop {
        println!("Hello from Rust: {count}");
        count += 1;

        let start = Instant::now();
        while start.elapsed() < Duration::from_millis(1000) {}
    }
}
```

| You read                    | It means                                                                                 |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| `#![no_std]`, `#![no_main]` | There is no Windows or Linux on this board: no files, no other programs. Only us         |
| `use …`                     | Python's `import`                                                                        |
| `fn main() -> !`            | The program starts here. `!` means "never comes back": a board has nowhere to go back to |
| `let _board = …`            | A name for a value. The `_` says "I know that I do not use it yet"                       |
| `let mut count = 0;`        | `mut`: this value may change. **Without `mut` it may not**                               |
| `println!("… {count}")`     | Python's `print(f"… {count}")`. The `!` marks a macro                                    |
| `while … {}`                | Do nothing until a second has gone by                                                    |

### 4. Build it, and make one file

In the container:

```sh
cargo build --release
espflash save-image --chip esp32 --merge --skip-padding target/xtensa-esp32-none-elf/release/hello hello.bin
```

The first build takes a while, because it builds every part once. `hello.bin` now lies in your folder.

### 5. Put it on the board

On the ESP Tool page: Connect, choose `hello.bin`, address **`0x0`**, Program. Then use its Console at
**115200**, and restart the board with its EN button. After some lines from the chip itself, one new
line a second:

```
Hello from Rust: 0
Hello from Rust: 1
Hello from Rust: 2
```

There is no light to look at: this board has none that a program can switch.

### 6. Three things to try

1. Change the text or the 1000. Build, write, look.
2. Take `mut` away and build. Rust refuses, shows the line and says what to do. This is what Rust is
   liked for: many mistakes are found before the program ever reaches the board.
3. Read [chapter 3 of the Rust book][rust-ch3], only the part on variables.

### 7. Back to MicroPython

As in [ADR 0038](0038-more-boards.md) (D5): the file and the address are on
[MicroPython's page][mp-esp32], and the same ESP Tool writes it. Erase first. A board is not worn out
by this. The starter that takes a new program over the cable is [part of the chip itself][esptool-boot],
so a wrong file can always be replaced.

**Next:** step g needs no board at all. It is the best part of the plan for learning Rust.

[lego-end]: https://education.lego.com/en-us/spike-update-2026/
[fw]: https://github.com/pybricks/pybricks-micropython/tree/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a
[mp]: https://github.com/micropython/micropython/tree/0fd6c573ea815774668bbb16b8e197c8822368b2
[fw-420b3]: https://github.com/pybricks/pybricks-micropython/releases/tag/v4.2.0b3
[fw-release]: https://github.com/pybricks/pybricks-micropython/releases/tag/v4.1.3
[fw-combine]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/tools/combine_firmware.py#L11-L17
[fw-401]: https://github.com/pybricks/pybricks-micropython/tree/4104553405decb0384bcfb030fbfcb4b5a9854cc/lib/pbio/platform/prime_hub
[fw-401-meta]: https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/tools/metadata.py#L44
[fw-h5]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/CHANGELOG.md?plain=1#L181-L185
[fw-lic]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/LICENSE#L23-L34
[mp-lic]: https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/LICENSE
[bt-4]: https://github.com/bluekitchen/btstack/blob/5d9c44988e61879b409abda35ebf12cf186253bf/LICENSE#L20-L22
[st-lic]: https://github.com/STMicroelectronics/stm32-mw-usb-device/blob/7b5e6886d2f11ad15d2b46364e8a96984358f639/LICENSE.md?plain=1#L34-L47
[st-bsd5]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/primehub_f4/ReadMe_OSS.txt#L34-L48
[ti-file]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/drv/bluetooth/firmware/bluetooth_init_cc2564C_1.4.c#L1-L10
[ti-page]: https://www.ti.com/tool/CC256XC-BT-SP
[fw-mboot]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/primehub_f4/mboot.txt
[webusb]: https://developer.chrome.com/docs/capabilities/build-for-webusb
[bcd]: https://github.com/mdn/browser-compat-data/blob/ce49519efbe89cd13594acc5bef59bec2e48a550/api/USB.json
[code-win]: https://github.com/pybricks/pybricks-code/blob/ea9af98d1fd0a842ed76d3a7f83767f363bc1b17/src/firmware/dfuWindowsDriverInstallDialog/translations/en.json
[pb-linux]: https://pybricks.com/project/pybricks-on-linux/
[fw-quick]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/tools/flash/__main__.py#L68-L87
[dfu-kind]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/tools/flash/dfu.py#L396-L436
[dfu-mboot]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/tools/flash/dfu.py#L565-L583
[dfu-last]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/tools/flash/dfu.py#L590-L600
[f4-ld]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_f4/platform.ld#L12-L17
[h5-ld]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_h5/platform.ld#L13-L15
[fw-safety]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/common.mk#L895-L902
[code-lego]: https://github.com/pybricks/pybricks-code/blob/ea9af98d1fd0a842ed76d3a7f83767f363bc1b17/src/firmware/assets/COPYING.md
[mp-hub]: https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/ports/stm32/boards/LEGO_HUB_NO6/README.md
[code-meta]: https://github.com/pybricks/pybricks-code/blob/ea9af98d1fd0a842ed76d3a7f83767f363bc1b17/src/firmware/sagas.ts#L366
[code-addr]: https://github.com/pybricks/pybricks-code/blob/ea9af98d1fd0a842ed76d3a7f83767f363bc1b17/src/firmware/sagas.ts#L662
[code-h5]: https://github.com/pybricks/pybricks-code/blob/ea9af98d1fd0a842ed76d3a7f83767f363bc1b17/src/firmware/sagas.ts#L772-L779
[fw-src]: https://github.com/pybricks/pybricks-micropython/tree/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src
[fw-loop]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/config.h#L14-L17
[fw-lump]: https://github.com/pybricks/pybricks-micropython/tree/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/port_lump
[fw-xbox]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/iodevices/pb_type_iodevices_xbox_controller.c
[trouble]: https://github.com/embassy-rs/trouble/blob/42e3e04de00db3951b126741e1f3602bfdf5df47/README.md
[fw-charge]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/drv/charger/charger_mp2639a.c#L69-L91
[fw-battery]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/battery.c#L28-L33
[mp-embed]: https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/ports/embed/README.md
[embassy]: https://github.com/embassy-rs/embassy/blob/210c6ec7637a74a717b65cba90e1673d2cafb401/embassy-stm32/Cargo.toml#L968-L969
[rtic]: https://github.com/springyworks/spike-rtic/tree/e6060b0beef16d3635b9d63f2ac829f5519be7d8
[rtic-7]: https://github.com/springyworks/spike-rtic/blob/e6060b0beef16d3635b9d63f2ac829f5519be7d8/USER_MANUAL.md?plain=1#L731-L780
[rtic-dfu]: https://github.com/springyworks/spike-rtic/blob/e6060b0beef16d3635b9d63f2ac829f5519be7d8/README.md?plain=1#L45
[fw-pid]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/tools/flash/constants.py#L6-L11
[esp-tool]: https://github.com/esp-rs/book/blob/d3e6ce5bd17d52fe742c24a1f878041d18d22880/src/getting-started/toolchain.md
[idf-rust]: https://hub.docker.com/r/espressif/idf-rust/tags
[hal-new]: https://github.com/esp-rs/esp-hal/blob/7d67ff719af9d2b1cc31131898a4b76b110c7107/esp-hal/README.md?plain=1#L28
[hal-assert]: https://github.com/esp-rs/esp-hal/blob/7d67ff719af9d2b1cc31131898a4b76b110c7107/esp-hal/src/lib.rs#L807-L814
[esptool-v3]: https://github.com/espressif/esptool/blob/9873d4ea12a887fdbe9e769b43c5a121401ba3c4/esptool/targets/esp32.py#L240
[hal-110]: https://github.com/esp-rs/esp-hal/tree/d48f747ba28accdc51779ba193eba923138e0382/esp-hal
[hal-110-rev]: https://github.com/esp-rs/esp-hal/blob/d48f747ba28accdc51779ba193eba923138e0382/esp-hal/esp_config.yml#L171-L174
[hal-110-table]: https://github.com/esp-rs/esp-hal/blob/d48f747ba28accdc51779ba193eba923138e0382/esp-hal/README.md?plain=1#L87-L89
[hal-pcnt]: https://github.com/esp-rs/esp-hal/blob/d48f747ba28accdc51779ba193eba923138e0382/esp-hal/src/pcnt/mod.rs#L18-L93
[gen-130]: https://github.com/esp-rs/esp-generate/tree/85210011fd41b07182bd8c7b6b4319b8436f3989
[book-test]: https://github.com/esp-rs/book/blob/d3e6ce5bd17d52fe742c24a1f878041d18d22880/src/application-development/testing.md
[qemu]: https://github.com/espressif/esp-toolchain-docs/blob/cdee381dce7b88b5207ec48c72984ca31d495dd3/qemu/README.md?plain=1#L9-L45
[esp-idf-rs]: https://github.com/esp-rs/esp-idf-hal/blob/ad05da4c3ee9526c075ede17337db33d9a516bdc/README.md?plain=1#L25-L33
[mp-wcid]: https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/ports/stm32/mboot/main.c#L1107-L1117
[esptool-web]: https://espressif.github.io/esptool-js/
[esptool-boot]: https://docs.espressif.com/projects/esptool/en/latest/esp32/advanced-topics/boot-mode-selection.html
[mp-esp32]: https://micropython.org/download/ESP32_GENERIC/
[rust-ch3]: https://doc.rust-lang.org/book/ch03-01-variables-and-mutability.html
