# ADR 0038: More boards than LEGO® SPIKE™ Prime, the ESP32 first (a plan)

- Status: **Accepted** 2026-12-24, D1 to D7 as recommended ([below](#decisions-for-the-maintainer)).
  Of the steps only the bench (25a) is built, as a trial on branch `feat/esp32-bench` (PR #351),
  which waits for the maintainer's try in Chrome; what it measured the same day is in
  [First answers from the bench](#first-answers-from-the-bench-2026-12-24).
- Date: 2026-12-24
- Builds on:
  - [ADR 0008](0008-block-editor.md) and [ADR 0010](0010-simple-blocks.md): the blocks and the
    Python they make;
  - [ADR 0014](0014-python-editing-on-blocks-page.md): Python read back into blocks;
  - [ADR 0016](0016-robots-and-mats.md): the robot profile, and the copy of it a program keeps;
  - [ADR 0018](0018-usb-connection.md): Web Serial in the browser;
  - [ADR 0019](0019-ev3-support.md): the EV3 plan, whose D3 (a program and a robot remember their
    hub type) this ADR widens to "their board";
  - [ADR 0025](0025-tasks.md): programs that do several things at the same time.

## Context

MatPilot programs one hub: LEGO SPIKE Prime with Pybricks. The maintainer wants the same blocks to
drive cheap, common boards too, for children who cannot get a LEGO set.

**Already decided by the maintainer, not open here:**

- the **same blocks** drive other boards; a board does not get an editor of its own;
- **SPIKE Prime stays exactly as it is**; boards are added beside it;
- the **ESP32** is the first board; micro:bit V2, EV3 (through Pybricks, ADR 0019), Raspberry Pi
  Pico, ESP8266 and Arduino follow over time;
- a **USB cable** first;
- the aim is low cost, and places that cannot get LEGO.

The hard constraints stay: everything in the browser, a static site, no request to another origin.

**How this was written.** The facts below were read from their sources on 2026-12-24. **Nothing was
tried on an ESP32, a motor or a battery.** What only a bench can answer is listed in
[What the bench must answer](#what-the-bench-must-answer). MicroPython is cited at v1.29.0, the
latest release that day, commit `0fd6c573ea815774668bbb16b8e197c8822368b2` ("MP" =
`https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/`).
Pybricks is cited at v4.1.3, commit `c860b6a00301fb7c6ecd429da11dcb5a6c557c7a` ("FW" =
`https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/`).
The car itself, its parts and their prices are another task: this ADR names kinds of parts, not
shops, and gives no prices.

## What was found

### 1. MicroPython runs on most of the boards, but not on an Arduino UNO

MicroPython is MIT-licensed (MP `README.md#L98-L99`). It needs at least 256 KiB of flash and 16 KiB
of RAM, and is much fuller from 512 KiB and 128 KiB (MP `README.md#L127-L129`). Its support tiers say
how well a port is looked after (MP `README.md#L140-L186`, `docs/develop/support_tiers.rst`).

| Board                 | MicroPython                                                                                                                                                                                                                                 | Memory                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **ESP32**             | Tier 1, the best kept: the ESP32 and its S2, S3, C3 and C6 relatives                                                                                                                                                                        | 520 KB SRAM ([datasheet][esp32-ds] v5.3, page 4)                                     |
| Raspberry Pi Pico     | Tier 1 (the `rp2` port: RP2040 and RP2350)                                                                                                                                                                                                  | not looked up                                                                        |
| micro:bit V2          | A port of the Micro:bit Educational Foundation's own ([micropython-microbit-v2][mb2], MIT, last change 2024-09-18). The `MICROBIT` board inside MicroPython itself is the V1                                                                | V2: 128 KB RAM ([V2 page][mb-v2]). V1: 16 KB ([V1.5 page][mb-v15]), the bare minimum |
| ESP8266               | Tier 3: "built in CI but not regularly tested by the MicroPython maintainers"                                                                                                                                                               | 96 KB RAM in all, part of it the system's (MP `docs/esp8266/general.rst#L49`)        |
| Arduino UNO R3        | **None**: MicroPython has no port for its AVR chip (MP `ports/`)                                                                                                                                                                            | 2 KB SRAM, 32 KB flash ([datasheet][uno-ds], page 2): below the minimum              |
| Some other Arduinos   | Yes: there are board files for the Nano ESP32, the Nano RP2040 Connect and the Nano 33 BLE Sense (MP `ports/esp32/boards/ARDUINO_NANO_ESP32`, `ports/rp2/boards/ARDUINO_NANO_RP2040_CONNECT`, `ports/nrf/boards/ARDUINO_NANO_33_BLE_SENSE`) | not looked up                                                                        |
| LEGO® MINDSTORMS® EV3 | Pybricks' own firmware, connected in another way: [ADR 0019](0019-ev3-support.md)                                                                                                                                                           | ADR 0019                                                                             |

### 2. The board runs Python sent over the cable, and keeps nothing

MicroPython has a **raw REPL** made for programs to talk to: Ctrl-A enters it, the page sends Python
and Ctrl-D, and the board answers `OK`, the output, `\x04`, any error, `\x04`. Its **raw-paste mode**
adds flow control and compiles the text as it arrives, so it needs less memory (MP
`docs/reference/repl.rst#L204-L307`). The program runs from RAM; nothing is written to the board. On
the ESP32 the prompt is on GPIO1 and GPIO3 at 115200 baud (MP `docs/esp32/quickref.rst#L33`).

A file named `main.py` on the board runs by itself each time the board starts (MP
`docs/reference/reset_boot.rst#L133-L141`), but **not** after a soft reset asked for from the raw REPL
(`#L183-L185`; `ports/esp32/main.c#L164-L169`).

The browser side is known: Web Serial is in Chrome and Edge on computers, in Chrome on Android from
148 and in Firefox from 151, not in Safari
([protocol/pybricks-usb.md](../protocol/pybricks-usb.md), section 6).

### 3. Stopping is harder than on a SPIKE hub

Pybricks' STOP is a command that the firmware carries out. On plain MicroPython:

- **Ctrl-C raises `KeyboardInterrupt` in the running program** (MP `ports/esp32/uart.c#L114-L117`,
  `py/scheduler.c#L49-L52`), so the program's `finally` runs. Two holes, read from the source:
  - a timer's callback runs inside a wrapper that prints an error and goes on (MP
    `py/scheduler.c#L110-L115`, `py/runtime_utils.c#L30-L40`). So a Ctrl-C that lands inside the
    motors' control callback would be **swallowed**, and the program would not stop;
  - a second Ctrl-C can land inside `finally` and cut it short.
- **When a program ends, nothing clears its timers and PWM** (MP
  `shared/runtime/pyexec.c#L126-L159`): a motor left on stays on. A soft reset clears them, and
  leaves every PWM output low (MP `ports/esp32/main.c#L200-L232`,
  `ports/esp32/machine_pwm.c#L150-L196`). A plain pin that was set high **stays high** (MP
  `docs/reference/reset_boot.rst#L48-L52`).
- **The page can restart the board without asking Python.** On Espressif's boards the USB chip's
  RTS line reaches the chip's EN (reset) pin ([esptool, boot mode][esptool-boot]), and Web Serial can
  set RTS ([WICG spec][ws-signals]). That should stop even a program that hangs. The same page says
  that some other makers' boards have no such lines, or a circuit that works unreliably.
- **A watchdog restarts a hung board**, but "once started it cannot be stopped or reconfigured in
  any way" (MP `docs/library/machine.WDT.rst#L7-L10`).

### 4. Motors: a cheap motor does not know how far it turned

A SPIKE motor measures its own angle, and the firmware corrects it every 5 ms (FW
`lib/pbio/include/pbio/config.h#L14-L17`; no hub's own settings change it). A cheap gear motor has
two wires and measures nothing. One with an **encoder** gives pulses as it turns; with two channels
they also say which way.

- The ESP32 counts such pulses **in hardware**, with up to 8 counters, through `machine.Encoder` (MP
  `docs/esp32/quickref.rst#L585-L619`). Not every relative can: Espressif's settings give the ESP32
  eight counters, the S2, S3 and C6 four, and the **C3 none** (`soc_caps.h` of each chip in
  [ESP-IDF v5.5.2][idf-caps], the version MicroPython recommends, MP `ports/esp32/README.md#L54-L56`).
- `machine.Encoder` is on the ESP32 and one other port only, **not on the Pico** (MP
  `docs/library/machine.Encoder.rst#L18`).
- Correcting the motors would be Python's job. The ESP32's timers call Python as "soft" interrupts
  only (MP `docs/esp32/quickref.rst#L299-L301`), and cleaning up memory "can take several
  milliseconds" (MP `docs/reference/speed_python.rst#L219-L224`). So Pybricks' 5 ms is
  unlikely to be held. It has been done slower: the XRP, a small robot for schools, corrects its
  motors' speed every **20 ms** in MicroPython ([encoded_motor.py][xrp]). That code is GPL-3.0: read
  here for the fact, never to be copied into MatPilot, which is MIT.

### 5. MatPilot already has a package with Pybricks' names

The simulation runs block programs with its own `pybricks` package in Python
(`src/lib/sim/pybricks.ts`): `Motor`, `DriveBase`, the sensors, `run_task` and `multitask`, behind
the same names. Measured for this ADR: 29.6 KB of Python, 14.7 KB compiled. At 115200 baud (11,520
bytes a second) 29.6 KB takes about 2.6 s to send. Its task scheduler needs little more than a
clock, so a board can use the same one.

The generator already writes ports and sizes in one place, **Config**, and every import goes through
one function. The Python reader reads only **Main** and the functions; Config, Setup and the imports
come from the blocks. So a program for another board can differ in those three parts and leave the
reader as it is.

## Proposal

### 1. The layer between the blocks and the boards

Three things, each with one owner:

| What        | Who makes it                            | What it holds                                                                                                                                                                                            |
| ----------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Board**   | MatPilot, in the code, one per kind     | What it can do; the port letters its blocks show; which pins may be used, and for what; its limits; which modules its Python imports; how it is connected (Pybricks' protocol, or the raw REPL over USB) |
| **Robot**   | The child, on the Robots page, as today | Which board; what is on each port and, on a board with pins, **which pins**; whether each motor has an encoder and its counts for a wheel turn; sizes, measured speeds and drift                         |
| **Program** | The child, on the Blocks page, as today | Its copy of the robot (ADR 0016), so its board too; with no robot, just a board                                                                                                                          |

- **Every block says what it needs** ("a motor that measures its angle", "a gyro", "a 5×5 light").
  The board and the robot together say what there is. A block that needs something missing is
  **greyed, never hidden**, and says why on its help card. A test lists every block, so a new block
  without its needs fails, as a new block without a help picture does today.
- **An opened program is never changed.** A block that the board cannot run stays, with its reason,
  and Run says so before anything is sent.
- **SPIKE Prime is the default.** A robot or program that names no board is a SPIKE one. Its blocks,
  its Python and its files stay the same, byte for byte, held by tests. Only a robot for another
  board is written as robot file version 3, so an older MatPilot refuses it instead of misreading
  it.
- **When another board is connected**, the page warns, as ADR 0019's D3 decided for hub types. ADR
  0019's "hub type" (its step 12a) and this "board" are one field, built once.
- **Port letters stay (D6).** The blocks say "motor A" on every board, and the robot's wiring says
  that A is these four pins. Then blocks, saved programs, the port pickers and "move these blocks to
  the new robot's ports" work as they are.

**The pins are in the program once, in Config**, where the hub code rules want them. A sketch of
"move forward for 200 mm" (the names, pins and counts are examples):

```python
# Generated by MatPilot from blocks.
from matpilot.devices import Motor
from matpilot.hubs import Board
from matpilot.parameters import Direction, Port
from matpilot.robotics import DriveBase

# --- Config ---------------------------------------------------------------
WIRING = {
    Port.A: {"motor": (25, 26), "encoder": (32, 33), "counts_per_turn": 1440},
    Port.B: {"motor": (27, 14), "encoder": (18, 19), "counts_per_turn": 1440},
}
LEFT_WHEEL_PORT = Port.A
RIGHT_WHEEL_PORT = Port.B
WHEEL_DIAMETER_MM = 65
AXLE_TRACK_MM = 130

# --- Setup ----------------------------------------------------------------
board = Board(WIRING)
left_wheel = Motor(LEFT_WHEEL_PORT, positive_direction=Direction.COUNTERCLOCKWISE)
right_wheel = Motor(RIGHT_WHEEL_PORT)
robot = DriveBase(left_wheel, right_wheel, WHEEL_DIAMETER_MM, AXLE_TRACK_MM)

# --- Main -----------------------------------------------------------------
try:
    robot.straight(200)
finally:
    robot.stop()
    left_wheel.stop()
    right_wheel.stop()
```

Main is what the blocks make for SPIKE today, line for line. **Alternatives:** one list of
abilities per board and nothing per robot (simpler, but two cars with the same ESP32 differ: one has
encoders, one does not); or the pins in the blocks (D6).

### 2. The blocks, group by group, on an ESP32 car

"Encoders" means that both drive motors measure their angle. "Greyed" means visible, with the reason.

| Group                                                    | On the car                                                                                                                                                                                                                             |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Control, Conditions, Operators, Variables, Functions** | **The same.** They are plain Python. "At the same time" and "when …" use the library's own `run_task` and `multitask`                                                                                                                  |
| **Timer, print, plot**                                   | **The same**                                                                                                                                                                                                                           |
| **Movement**: movement motors, wheel size, speed         | **The same.** 100 % is the car's own top speed, measured once: there is no rating to work it out from                                                                                                                                  |
| **Movement**: for mm or rotations, turn by degrees       | **The same with encoders.** Without: greyed, "this car's motors cannot measure how far they turn"                                                                                                                                      |
| **Movement**: for seconds, start, steer, stop            | **The same with encoders.** Without: another meaning, a power and not a speed, so the car slows on a weak battery and may curve                                                                                                        |
| **Movement**: the line blocks                            | **The same** with encoders, sensors that look at the floor and "set the line". "until … sees ⟨red⟩" is greyed: a cheap line sensor sees light and dark, not colours                                                                    |
| **Movement**: square up on the wall, the robot is stuck  | **The same with encoders**: the wheels should turn and do not. The limits are the car's own, to be measured                                                                                                                            |
| **Motors**                                               | **The same with an encoder.** A hobby servo gets "go to position" only. It cannot say where it is, so position, stalled and "until it stalls" are greyed for it                                                                        |
| **Light**                                                | **The 5×5 pictures and writing are greyed.** "Set button light" works if the robot has a colour LED. On a micro:bit V2 the 5×5 blocks come back: it has such a light ([V2 page][mb-v2])                                                |
| **Sound**                                                | Note and beep on a **buzzer**, if the robot has one. Volume greyed                                                                                                                                                                     |
| **Sensors**: reflection, distance, touch                 | **The same words and units** (%, mm, pressed). Force in newtons greyed: a switch is on or off. Colour greyed until a car can have a colour sensor (25i)                                                                                |
| **Sensors**: the hub's buttons and tilt                  | "Pressed" is the board's one **Boot** button; the other buttons are greyed. Tilt greyed until the car has a motion sensor                                                                                                              |
| **Where am I**                                           | **Greyed** until the car has a gyro (25i): the navigator steers by one ([ADR 0027](0027-navigation.md))                                                                                                                                |
| **Controller**                                           | **Greyed at first.** Pybricks has an Xbox driver; MicroPython has the lower Bluetooth parts to build one from (MP `docs/library/bluetooth.rst#L8-L16`). Untried, and the ESP32-S2 has no Bluetooth at all ([ESP-IDF v5.5.2][idf-caps]) |
| **Messages**                                             | **Greyed at first.** Later through ESP-NOW, the ESP32's own radio messages (MP `docs/library/espnow.rst#L31-L42`), between two boards. Not with a SPIKE hub, which uses Pybricks' `BLERadio`                                           |
| **Advanced**                                             | Setup, Output, Input, Flow and Data follow the rows above                                                                                                                                                                              |

"Turn 90°" keeps its promise with encoders: the turn blocks work it out from the wheels on SPIKE too.
Only the "Where am I" blocks ask for the gyro (`use_gyro(True)`, `src/lib/blocks/navigator.ts`).

### 3. What Python runs on the board (D1)

| Option                                                                                                                       | Good                                                                                                                                                                        | Bad                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. A small MatPilot library** named `matpilot`, with Pybricks' words (`Motor`, `DriveBase`, `run_task` …). **Recommended** | Main, the reader, the vocabulary, the help cards and the task rules stay one. A child who moves to SPIKE already knows the Python. The hard part is written and tested once | MatPilot must write and keep a motor controller, and put a library of about 30 KB on the board                                                                                    |
| B. Plain MicroPython (`Pin`, `PWM`) from a second generator                                                                  | Nothing hidden; it runs on a bare board                                                                                                                                     | "Move 200 mm" needs the motor controller **inside every program**: a page of code that no child wrote. A second generator, reader and simulation to keep in step for ever         |
| C. The same library, but named `pybricks`                                                                                    | The least change                                                                                                                                                            | **Not honest.** It is not Pybricks, does not behave exactly like it, and would send people to Pybricks with our faults                                                            |
| D. Pybricks' own firmware brought to the ESP32                                                                               | The best motor control                                                                                                                                                      | A firmware of our own, in C, to build and keep for every board. Pybricks' platforms at v4.1.3 are LEGO hubs and bricks, the Build HAT and a virtual hub (FW `lib/pbio/platform/`) |

How A does on the points that matter:

- **Size.** The simulation's package is the best guide: 29.6 KB. Small beside the ESP32's memory,
  though the bench must confirm it.
- **Where it is.** Part of the site, so it needs no other origin and works offline. **At first in
  RAM**, sent with each Run, nothing written. From step 25e, **Set up this board** saves it once on
  the board, after asking; a Run then sends only the program, and the page checks the library's
  version when it connects. It is sent as Python, not compiled, so anyone can open and read it.
- **Licence.** Our own, MIT like the rest. A rule ported from Pybricks (its files are MIT) gets its
  citation and its NOTICE entry, as ported constants do today. Nothing from GPL code.
- **Honesty towards Pybricks.** The library has its own name. The Docs and the top of the file say:
  "The names follow Pybricks, so that you can move between them. This is MatPilot's own library. It
  is not made, checked or supported by Pybricks." No Pybricks policy about its name was found in a
  short search; asking them first is polite. `TRADEMARK_DISCLAIMER` (`src/lib/project.ts`, README,
  NOTICE) gains the new names as boards come.
- **Speed.** A correction every 20 ms, as the XRP does, against Pybricks' 5 ms. So expect the car to
  be jerkier and less exact than SPIKE. The bench measures how long one round takes and the longest
  gap. MicroPython can turn chosen functions into machine code, "roughly twice as fast" (MP
  `docs/reference/speed_python.rst#L234-L260`), if that is needed.

### 4. Motors, and what "move 200 mm" may promise (D2, D3)

| The motor                                             | What it knows                       | What "move 200 mm" may promise                                                                                                                                                 |
| ----------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SPIKE                                                 | Its angle, corrected every 5 ms     | As today                                                                                                                                                                       |
| **Encoder, two channels**                             | How far, and which way              | **The same words, a little less exact.** The wheels turn 200 mm's worth, corrected on the way. As on SPIKE, wheels that slip are not noticed, and the wheel size must be right |
| One channel (for example a slotted disc on the wheel) | How far in big steps, not which way | At best "about". A 65 mm wheel with a 20-slot disc moves 10.2 mm a slot, and at 200 mm/s passes less than one slot in 20 ms: too few to hold a speed. Not at first             |
| No encoder                                            | Nothing                             | **Nothing.** The same time gives another distance on a weak battery or a carpet. Greyed, with this reason                                                                      |

- **The reference car has two-channel encoders on both drive wheels (D2).** At 200 mm/s a 65 mm
  wheel turns about once a second. To see some ten counts in each 20 ms it needs **about 500 counts
  a wheel turn, or more**.
- **A car without encoders may be used too (D3)**, with seconds, start and stop only. "Why did it go
  further with new batteries?" is a good lesson. A measured time ("about 200 mm") can come later,
  in words that say _about_. The mm block never quietly means time.

**What the reference car should have**, for the task that designs it:

- a board with the **original ESP32** chip (not a C3, which has no counters), a USB socket and the
  automatic reset circuit;
- two gear motors with two-channel encoders whose signals are **3.3 V**;
- a two-motor driver whose inputs **keep the motors off while nobody drives them**. The DRV8833's
  datasheet gives all its bridge inputs an internal pulldown ([datasheet][drv8833], pin table, page
  3). The L298's names none that was found, and it loses 1.8 V to 3.2 V at 1 A
  ([datasheet][l298], page 5), a lot for a small battery;
- a ball caster, and holes to add things;
- two line sensors looking down, on pins 32 to 39: the other analogue pins cannot be read while
  Wi-Fi is on (MP `docs/esp32/quickref.rst#L478-L490`), and messages (25i) use that radio;
- a distance sensor whose answer is **3.3 V**. The common HC-SR04 works at 5 V and answers with a TTL
  pulse ([datasheet][hcsr04]), while an ESP32 input takes at most its own supply plus 0.3 V
  ([datasheet][esp32-ds], Table 5-3). So: a 3.3 V kind, or two resistors;
- a switch as a touch sensor, a buzzer, and a battery box with **a switch of its own**;
- room for a motion sensor later.

That is about 14 pins. The board profile knows which remain: 1 and 3 are the USB cable's; the flash
uses 6 to 11, and 16 and 17 on some modules; 34 to 39 are inputs only, with no pull-up (MP
`docs/esp32/quickref.rst#L326-L356`; [DevKitC guide][devkitc]). 0, 2, 5, 12 and 15 choose how the chip
starts ([datasheet][esp32-ds], section 3), so nothing there may pull them the wrong way at power-on.

### 5. Getting a program there, and stopping it (D4)

**Run sends the program over USB and runs it from RAM.** Nothing stays on the board. **Put it on the
board** (25e) saves it, so the car can drive without a cable. (**Alternative:** save every program as
`main.py` from the start. Simpler to explain, but then a child's last program drives off at every
power-on, and every Run writes to its flash.)

The connection code is being tried in a task of its own (`src/lib/boards/`), and this ADR does not
design it. **It says what that code must guarantee:**

1. **One program and one writer at a time.** The user's program always wins over live values, as in
   ADR 0007 and ADR 0009.
2. **Look before touching.** On connecting, it reads what is there: MicroPython or not, its version,
   the chip. If it is something else, it says so and changes nothing.
3. **Nothing is written to the board's storage** without a question that the user answered.
4. **Every Run starts clean**: a soft reset from the raw REPL, which clears timers and PWM and skips
   `main.py` (a `boot.py` still runs, MP `ports/esp32/main.c#L155`). But **opening the port may
   restart the board** ([esptool][esptool-boot]), and then a `main.py` that somebody left there does
   run. So the first connection says "wheels off the table".
5. **Stop always works, in three steps:** Ctrl-C, with time for `finally`; another Ctrl-C **at once
   only when the page has seen the last one printed inside a callback**, otherwise after a second;
   then a restart over the RTS line. If that fails too, the page says "switch the battery off",
   never "stopped". (Changed 2026-12-24. This said "Ctrl-C again until the board says that the
   program ended"; the bench showed that sending it faster cuts a slow `finally` short.)
6. **After every end, all motors off.** Finished, error or Stop: the page asks for "all motors off"
   itself and does not trust the program's `finally` alone.
7. **A pulled cable stops the car within about a second.** The page sends a sign of life while a
   program runs; without it the library stops the motors and the program. The sign must not be a
   control character, must share the input with Debug's commands, and must survive a hidden tab,
   whose timers a browser may slow down. The watching must be done by **a timer on the board that
   lets the pins go itself**: a program that never waits does not look for the sign, and an exception
   raised in a callback goes no further (measured, below).
8. **A hung program stops too.** The library feeds the watchdog only while its motor loop runs and
   the sign of life comes. A watchdog cannot be switched off, so the board will restart some time
   after the program: expected, not an error. If the bench shows that this cannot be made calm, only
   saved programs use the watchdog, and with a cable the page's restart (5) does the job.
9. **A restarted board means still motors**: the motor pins are PWM pins, and the driver keeps its
   inputs low by itself.
10. **Output has a limit**, as in the Monitor and the simulation.

**A pulled cable differs from SPIKE on purpose.** On a SPIKE hub the program goes on
([ADR 0018](0018-usb-connection.md)), but that hub has a stop button and Bluetooth. A bare board has
neither. The page says it beside the USB button: "If the cable comes out, the car stops."

**A saved program never drives because the power came on.** The library lights an LED if there is
one, waits for the **Boot** button, and starts. Boot again stops it; the board's EN (reset) button
and the battery switch always do.

**Putting MicroPython on the board (D5)** is done once, and wipes what was on it.

- **First: instructions and links.** MicroPython's page has the file and gives commands to type
  ([ESP32_GENERIC][mp-dl]), hard for a child. Espressif has a page that writes such a file from the
  browser ([ESP Tool][esptool-web]). A link that a person follows is not a request.
- **Later, in our page (25h):** Espressif's `esptool-js` (Apache-2.0, [v0.8.0][esptool-js]) does it
  over Web Serial. It is a new dependency, and the firmware would have to be on our own site
  (`connect-src` allows no other): 1.79 MB for v1.29.0. Before that, somebody must read the licences
  of everything inside the firmware file. That was not done here.

### 6. Simulation, live values, Debug, 3D and Learn

**A child with no hardware loses nothing: the whole Learn course already runs in the browser.** For a
place without LEGO that is the real first day. For a car:

| Part                                  | With 25c, from the car's first day                                                                                                                              | Later                                                                                                                                                                                                                                                  |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Run on a mat**                      | Yes: a robot needs no LEGO model. Its size, wheels, sensors and **typed-in speeds** are enough. The simulation offers its package under the name `matpilot` too | The car's own push and stall (25g). Until then the simulated motors push like SPIKE's, and the page must say so                                                                                                                                        |
| **How sure, drive like a real robot** | Yes: they use the robot's own measured drift                                                                                                                    | A car's usual errors, once measured                                                                                                                                                                                                                    |
| **Step by step**                      | Yes, in the simulation                                                                                                                                          |                                                                                                                                                                                                                                                        |
| **3D view**                           | Its outline as a box with two wheels, as any robot without a model (`src/lib/ldraw/view3d.ts`)                                                                  | A simple car drawn from the profile (25g)                                                                                                                                                                                                              |
| **Calibration**                       | Speeds typed in                                                                                                                                                 | The helper's drive of 1 metre and its turns, and the top speed (25d)                                                                                                                                                                                   |
| **Live values**                       | `print` and the plotter                                                                                                                                         | 25f, through the raw REPL. A bare pin **cannot say what is plugged into it**, so the page shows what the robot's wiring says. [ADR 0037](0037-ports-from-the-hub.md)'s "turn the left wheel, cover the left sensor" becomes the **wiring check** (25d) |
| **Debug on the board**                |                                                                                                                                                                 | 25f: [ADR 0036](0036-debug-on-the-real-hub.md)'s marked copy fits; its part on the hub needs a twin                                                                                                                                                    |
| **Learn on the real car**             |                                                                                                                                                                 | 25g: a level lists what it needs, as a block does, and is offered to a car that has it                                                                                                                                                                 |

### 7. Safety for children

What MatPilot must say, and where. The words come with 25c, in English and Thai. **An adult checks
the wiring before the first power-on.**

| Danger                              | The rule                                                                                                                                                                                                                                                                                                                                                                            | Where it is said                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| **Batteries**                       | AA cells in a closed box with a switch, never charged on the car. **No loose lithium cells**: the US safety agency tells consumers not to buy or use loose 18650 cells; shorted, they can overheat, burn or explode ([CPSC, 2021-01-08][cpsc])                                                                                                                                      | Docs, the parts list, the wiring page                              |
| **Two power sources at once**       | Espressif: power the board by "one and only one" of USB, the 5V pin or the 3V3 pin, "otherwise the board and/or the power supply source can be damaged" ([DevKitC guide][devkitc]). So with the cable in, USB feeds the board and **the battery feeds only the motors**, with their grounds joined. How a cable-free car feeds its board safely is a question for the reference car | Docs, the wiring page, the first connection, "Put it on the board" |
| **3.3 V and 5 V**                   | A 5 V signal never goes straight into an ESP32 pin. The wiring page knows which sensors are 5 V parts and shows what goes between                                                                                                                                                                                                                                                   | The wiring page, beside the sensor                                 |
| **A motor on the board's own pins** | Never: always through the driver. The wiring page draws no other way                                                                                                                                                                                                                                                                                                                | The wiring page                                                    |
| **Wrong wires**                     | Cable out and battery off while wiring. If something is hot or smells: battery off first                                                                                                                                                                                                                                                                                            | Docs, the wiring page                                              |
| **A car that runs away**            | The first Run with the wheels off the table; after that on the floor, not on a table. Slow until calibrated. A pulled cable stops it, a saved program waits for its button                                                                                                                                                                                                          | Before a new robot's first Run; beside Run                         |
| **The radio**                       | The library does not turn on Wi-Fi or Bluetooth. Messages (25i), if they come, join no network and carry no name                                                                                                                                                                                                                                                                    | Docs                                                               |

### 8. Steps

Each is useful by itself, goes to `dev`, and is checked on a real board before the next one trusts it.
Sizes are guesses, set against lines added by pull requests the repo already has, tests included.

| Step    | What                                                                                                                                                                                                                                                                    | Size                                                                                                   |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **25a** | **The smallest first step: the bench.** Connect an ESP32 over USB, say what it is, run a short text program from RAM, show its output, and **Stop** by guarantees 1 to 5 and 10. No blocks and no motors: an LED is enough. It answers the first half of the bench list | Small to medium: about the USB cable (PR #46, 1,700)                                                   |
| **25b** | **The library**: motors with encoders, `DriveBase`, the line, distance and touch sensors, the tasks, the sign of life, the watchdog. Tested in MicroPython with pretend pins, as the simulation's package is, then on a car with a program typed by hand                | Large: more than the simulation's package (1,133 lines), and the tuning on the floor is time, not code |
| **25c** | **Boards in MatPilot**: the board on robots and programs, the wiring page, what each block needs and the greyed blocks, Config and imports per board, Run on the Blocks page, the Docs and the safety words, English and Thai. **The first version a child can use**    | The largest: like the simple blocks of ADR 0010, touching most block files a little                    |
| **25d** | **Wiring check and calibration**: turn this wheel, cover this sensor; 1 metre, turns, top speed                                                                                                                                                                         | Medium: about half of "Fill in from the hub" (PR #297, 3,000), reusing it                              |
| **25e** | **Put it on the board**: Set up this board, a saved program that waits for its button, and Remove                                                                                                                                                                       | Small to medium                                                                                        |
| **25f** | **Live values, then Debug** on the board                                                                                                                                                                                                                                | Medium, then large (Debug on the hub, PR #286, was 4,100)                                              |
| **25g** | **The car in the simulation and in Learn**: its shape, push and stall; the levels it can do for real                                                                                                                                                                    | Medium                                                                                                 |
| **25h** | **Install MicroPython from our page**, after the licence reading                                                                                                                                                                                                        | Medium, with a new dependency                                                                          |
| **25i** | **More for the car**, one at a time: a gyro and "Where am I", a colour sensor, messages between two cars, a game controller                                                                                                                                             | Small to medium each; the controller unknown                                                           |
| **25j** | **The next boards (D7)**                                                                                                                                                                                                                                                | Much smaller than the ESP32, each: a board profile, its pins, and what its port lacks                  |

25a, 25b and 25c come in that order. After 25c the rest can come in any order. 25c's board field is
also most of 12a's hub type in the EV3 plan.

**The next boards.** _Raspberry Pi Pico:_ the same library and link; its encoders need another way to
be counted (finding 4). _micro:bit V2:_ it has a 5×5 light and a motion sensor ([V2 page][mb-v2]),
needs a motor board, and its MicroPython is not the main one, so the library needs a pins layer for
it. _EV3:_ its own way, ADR 0019. _ESP8266:_ the time blocks at most: little memory, Tier 3 and no
`machine.Encoder`. _Arduino:_ the kinds that run MicroPython (finding 1). The **UNO R3 cannot run this
Python at all**: blocks for it would mean making C++ and compiling it in the browser, another project
and not proposed. The Docs should say so plainly, because people will ask.

### What the bench must answer

On a real ESP32, with the board, browser, system and date written down, before 25c is trusted:

1. Does opening the port restart the board, on Windows, macOS, Linux and Android? Does RTS restart it
   from the page?
2. Can a Ctrl-C be swallowed, as the source suggests, and does repeating it end every program within
   a second?
3. How long is one round of the motor controller, and the longest gap between two, while a program
   prints, reads the distance and makes objects? Is 20 ms held? Is 10?
4. After Stop, a pulled cable, a hang and a restart: how long do the motors go on?
5. What does the watchdog do after the program ends, and after a soft reset?
6. Does the sign of life survive a hidden tab for ten minutes?
7. How near are "move 1000 mm" and "turn 90°", ten times each, on fresh batteries and on weak ones?
8. Do the motors stay still while the board starts?

### First answers from the bench (2026-12-24)

One board: ESP32-D0WD, 38 pins, CP2102, MicroPython v1.29.0. The bench's own code ran in Node on
Linux, over TCP to pyserial: **not Chrome, and not Web Serial**. The full tables come with PR #351, in
`docs/compatibility.md`, "ESP32 boards".

- **Question 1, in part.** RTS off before DTR, or both in one call: no restart (3 of 3 each). DTR off
  before RTS: a restart (3 of 3). RTS restarts the board from the page's code. No browser and no
  other system was tried.
- **Question 2: yes, it is swallowed, and repeating it blindly is the wrong cure.** With a callback
  that is busy 18 of every 20 ms, one Ctrl-C a second ended 1 program of 9 in three tries. One each 50
  or 100 ms ended all of those, but cut short every `finally` that takes 300 ms (18 of 18) and never
  ended a program whose callback does not rest (0 of 12). MicroPython prints the swallowed one, so
  the page can answer exactly that: 18 of 18 ended, in 25 to 159 ms, and no `finally` was cut.
  `micropython.kbd_intr(-1)` first in `finally` also keeps the clean-up whole. A program with a bare
  `except:` round its loop needs the restart, so the generator must not make one.
- **Question 4, for the pulled cable (D4): about a second can be held.** From the last sign of life to
  the pin being let go: 5.03 s with the bench's present guard, which allows 5 s, and **never** in
  `while True: pass`; 0.76 s in both kinds of program with a timer on the board that allows 0.7 s of
  silence. It needs a sign about every 200 ms. The page went quiet; no cable was pulled, and no motor
  was connected.
- **A light on the board cannot be taken for granted.** This one has none that a program can switch.
  So the first thing a person runs shows its result on the screen.

## Decisions for the maintainer

➡️ **Decided 2026-12-24: every one as recommended** (“ตามที่คุณแนะนำ”). The questions stay as they
were put.

- **D1 · The Python on the board.** _Recommended: A_, our own small library named `matpilot`, with
  Pybricks' words. (B: plain MicroPython. C: name it `pybricks`. D: bring Pybricks' firmware over.)
- **D2 · The reference car has encoders on both wheels.** _Recommended: yes._ Without them "move
  200 mm" cannot be true.
- **D3 · A car without encoders.** _Recommended: allowed, with the time blocks only_; mm and degrees
  are greyed, with the reason. (Alternatives: not supported; or "about … mm" by measured time.)
- **D4 · A pulled USB cable stops the car within about a second**, unlike SPIKE, and a saved program
  waits for a button. _Recommended: yes._ The bench shows that it can be done (0.76 s, above).
- **D5 · Putting MicroPython on the board.** _Recommended: our steps with links to the makers' own
  pages first_, a button in MatPilot later (25h).
- **D6 · Port letters A to F stay on every board**, and the Robots page says which pins a letter is.
  _Recommended: yes._ (Alternative: pin numbers in the blocks.)
- **D7 · Which board after the ESP32?** _Recommended: Raspberry Pi Pico, then micro:bit V2_; the EV3
  when someone needs it (ADR 0019); the ESP8266 last. (micro:bit first, if that is what the schools
  you know have.)

## Consequences

- Milestone 25 in the roadmap, after 4 (the blocks), 7 (robots) and 11 (USB). Milestone 12 (EV3)
  shares its board field.
- A page in `docs/protocol/` for the raw REPL as MatPilot uses it, cited as the Pybricks pages are,
  and the rule "facts must be cited" widened to MicroPython and to each board's maker.
- `docs/compatibility.md` gains rows and checks for each board. **SPIKE Prime stays the tested
  baseline**; a board is called supported only after its checks have passed.
- The library moves real motors: CLAUDE.md's hub code rules apply to it, and its tests and bench
  checks run again before MatPilot moves to another MicroPython release.
- Every new block also says what it needs, and its author thinks of the boards without it.
- More to keep: each board is a promise. Hence one board at a time, and none before the one before it
  works.

## Not proposed

- Any server, account or compiler in the cloud.
- Programming over Wi-Fi, or a page served by the board.
- An Arduino C++ generator.
- Selling a kit, or recommending a shop.
- Changing anything for SPIKE Prime.

[esp32-ds]: https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf
[mb2]: https://github.com/microbit-foundation/micropython-microbit-v2/tree/3f22f306bcbc3461b0c3c60702b74bbce6689013
[mb-v2]: https://tech.microbit.org/hardware/2-0-revision/
[mb-v15]: https://tech.microbit.org/hardware/1-5-revision/
[uno-ds]: https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf
[esptool-boot]: https://docs.espressif.com/projects/esptool/en/latest/esp32/advanced-topics/boot-mode-selection.html
[ws-signals]: https://github.com/WICG/serial/blob/418b5afa699646664f1548161cf6deab43adb0db/index.bs#L949-L985
[idf-caps]: https://github.com/espressif/esp-idf/tree/v5.5.2/components/soc
[xrp]: https://github.com/Open-STEM/XRP_MicroPython/blob/b3d7cfec59195fd523d8f1d38ccb7689e4178b17/XRPLib/encoded_motor.py#L13-L15
[drv8833]: https://www.ti.com/lit/ds/symlink/drv8833.pdf
[l298]: https://www.st.com/resource/en/datasheet/l298.pdf
[hcsr04]: https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf
[mp-dl]: https://micropython.org/download/ESP32_GENERIC/
[esptool-web]: https://espressif.github.io/esptool-js/
[esptool-js]: https://github.com/espressif/esptool-js/blob/cac765294bda42cdd534fd80c48770b6896f29e0/README.md
[cpsc]: https://cpsc.gov/Newsroom/News-Releases/2021/CPSC-Issues-Consumer-Safety-Warning-Serious-Injury-or-Death-Can-Occur-if-Lithium-Ion-Battery-Cells-Are-Separated-from-Battery-Packs-and-Used-to-Power-Devices
[devkitc]: https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html
