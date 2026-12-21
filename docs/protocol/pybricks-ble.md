# Pybricks BLE protocol (what MatPilot uses)

This page documents the parts of the Pybricks Bluetooth Low Energy protocol that MatPilot needs to
upload a program, start and stop it, and show its output. Every statement is cited to upstream
source at a fixed commit. Nothing here is from memory, blogs, or tutorials.

| Source                                                                   | Version               | Commit                                     |
| ------------------------------------------------------------------------ | --------------------- | ------------------------------------------ |
| [pybricks-micropython](https://github.com/pybricks/pybricks-micropython) | v4.1.3                | `c860b6a00301fb7c6ecd429da11dcb5a6c557c7a` |
| [pybricksdev](https://github.com/pybricks/pybricksdev) (reference tool)  | v2.3.2                | `65210a23f53cc62a4b32c0599eac398aeea0c282` |
| [pybricks/micropython](https://github.com/pybricks/micropython)          | (submodule of v4.1.3) | `740cbf265cda4d404fef11848e3bdf32fcd24420` |

Short link prefixes used below:

- **FW** = `https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/`
- **DEV** = `https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/`

The tested baseline is a SPIKE Prime hub on Pybricks v4.1.3, which reports protocol version 1.7.0
([FW lib/pbio/include/pbio/protocol.h#L24-L30][proto-version]). It moved there from v4.0.1 on
2026-11-08 ([ADR 0018](../adr/0018-usb-connection.md)), and every link on this page was re-cited at
v4.1.3 then. The hardware checks recorded before that day ran on v4.0.1 (protocol 1.5.0) and are
to be run again; later checks ran on v4.1.3
([compatibility.md](../compatibility.md#hardware-test-record)).

## 1. GATT layout

The UUIDs are already cited in [`src/lib/pybricks/uuids.ts`](../../src/lib/pybricks/uuids.ts).

| Characteristic            | UUID                                   | Use                                                        |
| ------------------------- | -------------------------------------- | ---------------------------------------------------------- |
| Pybricks command/event    | `c5f50002-8280-46da-89f4-6d8051e4aeef` | Write commands to the hub; receive events as notifications |
| Pybricks hub capabilities | `c5f50003-8280-46da-89f4-6d8051e4aeef` | Read once after connecting                                 |

- Every command and every event is one GATT value. Its **first byte is the command or event
  type**, as the firmware's command handler shows: `pbio_pybricks_command_t cmd = data[0];`
  ([FW lib/pbio/sys/command.c#L40][cmd-handler]).
- Events arrive only after the client subscribes to notifications on the command/event
  characteristic. pybricksdev subscribes before anything else
  ([DEV pybricksdev/connections/pybricks.py#L308-L310][dev-notify]).

## 2. Hub capabilities (read)

The value is 11 bytes, as it has been since protocol 1.5 ([FW protocol.h#L475-L478][caps-size]), encoded by
`pbio_pybricks_hub_capabilities()` ([FW lib/pbio/src/protocol/pybricks.c#L39-L63][caps-encode]):

| Offset | Size | Field                      | Notes                                                                                                                                          |
| ------ | ---- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 0      | 2    | max write size (LE)        | the largest value one write may carry: MTU − 3, at most 512 over BLE ([FW lib/pbio/drv/bluetooth/pybricks_service_server.c#L87-L92][caps-ble]) |
| 2      | 4    | feature flags (LE)         | table below                                                                                                                                    |
| 6      | 4    | max user program size (LE) | bytes; reject bigger programs before uploading                                                                                                 |
| 10     | 1    | number of program slots    | SPIKE Prime: 5 (`PBSYS_CONFIG_HMI_NUM_SLOTS`, [FW lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L13][slots])                                    |

pybricksdev reads it the same way ([DEV pybricksdev/ble/pybricks.py#L354-L376][dev-caps]).

Feature flags ([FW protocol.h#L420-L467][feature-flags]):

| Bit | Flag                                                 | Since |
| --- | ---------------------------------------------------- | ----- |
| 0   | Built-in REPL                                        | 1.2.0 |
| 1   | Program format: multiple `.mpy` files, ABI v6        | 1.2.0 |
| 2   | Same, ABI v6.1 with native modules                   | 1.3.0 |
| 3   | Built-in port view program                           | 1.4.0 |
| 4   | Built-in IMU calibration program                     | 1.4.0 |
| 5   | Same multi-file format, ABI v6.3 with native modules | 1.5.0 |

MatPilot uploads bytecode only (no native code), so it requires **bit 1**. It uses **bit 0** (the
REPL) for live device values when present (section 8).

## 3. Commands (write to command/event)

From `pbio_pybricks_command_t` ([FW protocol.h#L86-L222][commands]) and the firmware's handler,
which dispatches on byte 0 ([FW command.c#L40][cmd-handler]). All integers are little-endian.

| Byte 0 | Command                 | Payload after byte 0                      | Firmware behaviour                                                                                                              |
| ------ | ----------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `0x00` | STOP_USER_PROGRAM       | none                                      | stops the running program                                                                                                       |
| `0x01` | START_USER_PROGRAM      | optional 1 byte: program id (since 1.4.0) | starts that program, or the selected slot when absent; more than 1 payload byte is rejected ([FW command.c#L48-L55][cmd-start]) |
| `0x03` | WRITE_USER_PROGRAM_META | `u32` program size                        | sets the stored program size ([FW command.c#L64-L66][cmd-meta])                                                                 |
| `0x04` | WRITE_USER_RAM          | `u32` offset, then data (0–507 bytes)     | copies data into the program area at that offset ([FW command.c#L68-L70][cmd-ram])                                              |
| `0x06` | WRITE_STDIN             | data (0–512 bytes)                        | queued as stdin for the program; BUSY when the stdin buffer is full ([FW command.c#L76-L84][cmd-stdin])                         |
| `0x07` | WRITE_APP_DATA          | `u16` offset, then data                   | writes into a buffer the program allocated (since 1.4.0)                                                                        |

Not used by MatPilot: `0x02` START_REPL (deprecated in favour of START_USER_PROGRAM with id 128),
`0x05` REBOOT_TO_UPDATE_MODE, and `0x08` WRITE_TELEMETRY, new in protocol 1.7.0
([FW protocol.h#L209-L221][tel-command]), which switches the hub's telemetry on (section 4).

Errors come back as the ATT error of the write request ([FW protocol.h#L223-L250][errors]):
`0x80` invalid command, `0x81` busy (for example START while a program runs, or META/RAM writes
over a running program), and the standard `0x01`, `0x0E`, `0x13` (value not allowed).

## 4. Events (notifications from command/event)

From `pbio_pybricks_event_t` ([FW protocol.h#L254-L305][events]):

| Byte 0 | Event           | Payload after byte 0                                                                                                                                               |
| ------ | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `0x00` | STATUS_REPORT   | `u32` status flags, `u8` running program id, `u8` selected slot ([FW pybricks.c#L31-L37][status-encode]; 7 bytes in total, [FW protocol.h#L415-L416][status-size]) |
| `0x01` | WRITE_STDOUT    | bytes the program wrote to stdout (since 1.3.0)                                                                                                                    |
| `0x02` | WRITE_APP_DATA  | bytes the program sent as app data (since 1.4.0)                                                                                                                   |
| `0x03` | WRITE_TELEMETRY | marked "Unreleased. Should not be considered final." — **not used**                                                                                                |

Status flags are bit numbers ([FW protocol.h#L307-L413][status-flags]). The ones MatPilot reads:

| Bit | Flag                         | Meaning for the UI               |
| --- | ---------------------------- | -------------------------------- |
| 0   | BATTERY_LOW_VOLTAGE_WARNING  | show a low-battery warning       |
| 1   | BATTERY_LOW_VOLTAGE_SHUTDOWN | the hub is about to shut down    |
| 5   | POWER_BUTTON_PRESSED         | informational                    |
| 6   | USER_PROGRAM_RUNNING         | drives the Run/Stop button state |
| 7   | SHUTDOWN                     | the hub is shutting down         |

Bit 14, TELEMETRY_ACTIVE (protocol 1.7.0, [FW protocol.h#L397-L402][tel-flag]), belongs to the
telemetry, which MatPilot does not use: its event is not final, its format is marked "All rights
reserved" ([FW lib/pbio/include/pbsys/telemetry.h#L1-L3][tel-licence]), and switching it on stores
a setting so it starts at every boot ([FW lib/pbio/sys/telemetry.c#L183-L195][tel-level]). Live
device values come from the REPL instead (section 8; [ADR 0037](../adr/0037-ports-from-the-hub.md)
weighs the two).

**Stdout is a byte stream, not lines.** One notification can end in the middle of a line, or in
the middle of a multi-byte UTF-8 character. pybricksdev buffers stdout and splits it into lines
itself ([DEV connections/pybricks.py#L146-L150][dev-stdout]). MatPilot must decode with a
streaming UTF-8 decoder and split lines on its side.

## 5. Program format: "multi-file mpy, ABI v6"

The uploaded program is a concatenation of modules. For each module:

| Field | Size     | Content                                                 |
| ----- | -------- | ------------------------------------------------------- |
| size  | 4 (LE)   | length of the `.mpy` data that follows the name         |
| name  | variable | module name, UTF-8, NUL-terminated                      |
| mpy   | `size`   | the module compiled by `mpy-cross` (MicroPython `.mpy`) |

- pybricksdev builds exactly this ([DEV pybricksdev/compile.py#L257-L264][dev-format]). The entry
  module is named `__main__` ([DEV compile.py#L240][dev-main]).
- The firmware reads the same layout, as `mpy_info_t` ([FW bricks/_common/micropython.c#L141-L148][fw-mpyinfo]).
  It finds modules by name ([FW micropython.c#L175-L180][fw-find]) and runs `__main__`
  ([FW micropython.c#L227-L243][fw-main]).
- `import` looks for a module among those already loaded, then the built-in modules, then the
  program's own ([FW micropython.c#L443-L481][fw-import]). MatPilot uploads one module per file of
  a block program in tabs ([ADR 0013](../adr/0013-block-tabs.md)); the import rules it relies on
  are cited in `src/lib/blocks/pybricks.ts`.
- The `.mpy` files must use MicroPython's format version 6. The v4.1.3 firmware defines
  `MPY_VERSION 6` and `MPY_SUB_VERSION 3`
  ([pybricks/micropython py/persistentcode.h#L37-L38][mpy-version]).
- pybricksdev compiles ABI v6 with the `mpy_cross_v6` compiler
  ([DEV compile.py#L75][dev-mpycross]). MatPilot uses Pybricks' browser build of it,
  `@pybricks/mpy-cross-v6` ([ADR 0006](../adr/0006-adopt-pybricks-mpy-cross.md)).
  - Its output is byte-for-byte identical to pybricksdev's compiler (PyPI `mpy-cross-v6` 1.1.2)
    on a corpus of programs: `src/lib/pybricks/compiler.golden.test.ts`.
  - The packer in `src/lib/pybricks/mpy.ts` matches pybricksdev's own packed output.
  - Both compilers write the header `4d 06 00 1f`: version 6, bytecode, sub-version 0, 31-bit
    small ints.
  - The firmware checks the sub-version only for native code
    ([pybricks/micropython py/persistentcode.c#L469-L477][mpy-check]), so this header loads on
    v4.1.3.

## 6. Upload, start, stop (the sequence)

Taken from pybricksdev's `download_user_program()`, `start_user_program()` and
`stop_user_program()` ([DEV connections/pybricks.py#L442-L535][dev-download]). Every write is a
write **with response**.

```
1. read capabilities                     → max_write_size, max_program_size, num_slots
2. if program size > max_program_size     → refuse (too big)
3. WRITE_USER_PROGRAM_META, size 0        ("clear user program meta so hub doesn't try to run invalid program")
4. for each chunk of (max_write_size - 5) bytes:
       WRITE_USER_RAM, offset, chunk      (5 = 1 command byte + 4 offset bytes)
5. WRITE_USER_PROGRAM_META, program size  ("notify that writing was successful")
6. START_USER_PROGRAM                     (with no slot byte when num_slots == 0, otherwise with the slot)
7. stop at any time: STOP_USER_PROGRAM
```

**What stops a program.** The firmware stops a running program only on the STOP command, the stop
button, or shutdown ([FW lib/pbio/sys/program_stop.c#L73-L88][fw-stop]). On SPIKE Prime the stop
button is the centre button ([FW lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L12][fw-stop-button]),
and a program can change or disable it ([FW program_stop.c#L46-L53][fw-stop-set]). **Losing the
Bluetooth connection does not stop the program.** MatPilot's write design follows from this
([ADR 0007](../adr/0007-ble-transport-writes.md)).

Stdin is written as WRITE_STDIN chunks of at most `max_write_size - 1` bytes
([DEV connections/pybricks.py#L378-L412][dev-stdin]).

**Upload only** (MatPilot's **Upload**, the maintainer's ask of 2026-12-18): steps 1 to 5, without
step 6. pybricksdev's `download()` does the same, "Downloads a script to the hub without running
it" ([DEV connections/pybricks.py#L537-L579][dev-download-only]).

- **Where it goes.** WRITE_USER_PROGRAM_META with size 0 prepares the **selected slot** for the
  program (`download_state.slot = pbsys_status_get_selected_slot()`,
  [FW lib/pbio/sys/storage.c#L184-L192][fw-receive]); the status report's last byte is that slot,
  from 0 (section 4).
- **It stays there.** The size written at the end completes the download and asks for the storage
  to be saved before the hub turns off ([FW storage.c#L294-L295][fw-saved],
  [FW storage.c#L112-L118][fw-save-on-shutdown]).
- **Not while a program runs.** WRITE_USER_PROGRAM_META is refused with BUSY while a user program
  runs ([FW storage.c#L255-L259][fw-meta-busy]); MatPilot sends nothing then, as for Run.
- **The hub's buttons.** While no program runs, the centre button starts the program in the selected
  slot, and on SPIKE Prime the left and right buttons choose the slot
  ([FW lib/pbio/sys/hmi_pup.c#L353-L376][fw-hmi-buttons]; `PBSYS_CONFIG_HMI_PUP_LEFT_RIGHT_ENABLE`,
  [FW prime_hub_f4/pbsysconfig.h#L17][fw-left-right]). The light matrix's bottom row shows the
  selected slot ([FW hmi_pup.c#L45-L57][fw-idle-ui]). A slot with no valid program does not start
  ([FW lib/pbio/sys/main.c#L56-L76][fw-request-start]).
- A program started from the hub reports itself running in the status reports, as one started
  with START_USER_PROGRAM does; Stop on the page sends STOP_USER_PROGRAM to it as usual.

## 7. Things the hub can do that MatPilot will use later

- **Xbox controller.** `pybricks.iodevices.XboxController` exists in v4.1.3
  ([FW pybricks/iodevices/pb_module_iodevices.c#L95][fw-xbox]) and is enabled on SPIKE Prime
  ([FW bricks/primehub_f4/mpconfigport.h#L42][fw-xbox-prime]). The controller connects to the hub,
  not to the browser ([ADR 0003](../adr/0003-hub-direct-gamepad.md)). ➡️ Used since milestone 5:
  the Controller blocks generate it ([ADR 0012](../adr/0012-controller-blocks.md)); the names
  they use are cited in `src/lib/blocks/pybricks.ts`.
- **App data channel.** `pybricks.tools.AppData` exists in v4.1.3
  ([FW pybricks/tools/pb_module_tools.c#L422][fw-appdata]). It carries binary data both ways
  (command `0x07`, event `0x02`) without mixing it into the text output. The first plotter parses
  printed lines instead; AppData is an option for faster telemetry later.

## 8. REPL sessions (live device values)

MatPilot shows what is plugged into each port by running a small reader in the hub's built-in
REPL ([ADR 0009](../adr/0009-live-device-values.md)). Code typed into the REPL is never stored,
so the program in the selected slot stays there and still starts from the hub's button.

- **Availability.** Feature flag bit 0 says the hub has the REPL (section 2); SPIKE Prime builds it
  in ([FW pbsysconfig.h#L4][repl-prime]). START_USER_PROGRAM with program id `128` starts it
  ([FW protocol.h#L58-L61][program-ids]); the id byte needs protocol 1.4.0 (section 3). MatPilot
  uses this rather than the deprecated `0x02` START_REPL.
- **Status.** While the REPL runs, the status report's running program id is `128` (section 4), so
  MatPilot can tell it from the user's program (slots 0 to 4).
- **What the REPL is.** The firmware imports every `pybricks` module and creates `hub` first
  ([FW micropython.c#L376-L382][repl-start]), then runs MicroPython's friendly REPL
  ([FW micropython.c#L99-L138][repl-run]). It prints the prompt `>>> ` ([MP py/repl.h#L49-L51][ps1]).
- **Paste mode.** Ctrl-E (`0x05`) on an empty line enters paste mode, which prints
  `paste mode; Ctrl-C to cancel, Ctrl-D to finish` and `=== `, then echoes every byte it reads
  (a carriage return as `\r\n=== `). Ctrl-D (`0x04`) ends the paste and runs it as a file
  ([MP shared/runtime/pyexec.c#L682-L706][paste]). MatPilot sends `\n` line endings only.
- **Stdin is limited.** The hub's stdin buffer is as big as its largest command
  ([FW host.c#L69-L78][stdin-size]): 512 bytes on SPIKE Prime
  ([FW prime_hub_f4/pbsysconfig.h#L21][stdin-cfg]; it was 64 on v4.0.1), of which the ring buffer
  holds 511 ([FW lwrb.c#L274-L286][lwrb]); a WRITE_STDIN that does not fit is refused with BUSY
  ([FW command.c#L76-L84][cmd-stdin]). MatPilot never has more than 60 pasted bytes that the REPL
  has not yet echoed, so a paste cannot overflow it.
- **Ending it.** STOP raises `SystemExit` in the running code
  ([FW micropython.c#L44-L56][stop-exit]); the REPL turns `SystemExit` into a forced exit and
  returns, which ends the program ([MP pyexec.c#L166-L185][forced-exit],
  [MP pyexec.c#L727-L730][repl-return]). The reader also ends itself with `raise SystemExit`.

Stdin during the REPL session carries the paste and then one keep-alive byte (`.`) a second; the
reader exits by itself when the keep-alives stop.

The built-in port view (feature flag bit 3, program id `129`, [FW protocol.h#L62-L66][port-view-id])
is still no alternative at v4.1.3: SPIKE Prime runs the frozen module `_builtin_port_view.py` for it
([FW bricks/\_common/micropython.c#L384-L388][port-view-run]), and that module only prints "Port
View Placeholder" ([FW bricks/\_common/modules/\_builtin_port_view.py#L1-L2][port-view-py]).

## 9. Debug on the hub: stdin to a running program, and its buttons

The Blocks page's Debug ([ADR 0036](../adr/0036-debug-on-the-real-hub.md)) sends a copy of the
program with a call before every block (`src/lib/debug/hub-module.ts`, every fact below cited there
too). The copy prints `@stp` lines on stdout and reads one-letter commands from stdin. No new
command or event is used: stdin is WRITE_STDIN (section 3), stdout is WRITE_STDOUT (section 4).

**The page's side.** Each command is one WRITE_STDIN with one printable letter, `n` or `c`, sent
by `HubConnection.writeStdin` like any stdin, one write at a time
([ADR 0007](../adr/0007-ble-transport-writes.md)). pybricksdev sends stdin the same way: one
WRITE_STDIN with response per piece of at most `max_write_size - 1` bytes
([DEV connections/pybricks.py#L378-L412][dev-stdin]). The byte `0x03` (Ctrl-C) is never sent: while
a program runs, the hub takes it out of stdin and stops the program with KeyboardInterrupt
([FW bricks/\_common/micropython.c#L58-L65][stdin-ctrl-c], [FW lib/pbio/sys/host.c#L271-L283][stdin-hook]).

**The program's side.**

- The hub empties stdin as a program starts ([FW lib/pbio/sys/main.c#L109-L110][stdin-flush]),
  after it has set the running flag ([FW main.c#L100-L102][stdin-flag]). So the page sends nothing
  before the copy's first line, `@stp hi`, which the copy prints once it runs.
- `pybricks.tools.read_input_byte(last=False, chr=False)` reads a byte of stdin without waiting,
  and gives `None` when there is none; `last=True` reads every byte waiting and gives the last;
  `chr=True` gives a printable byte as a one-letter text, any other as `None`
  ([FW pybricks/tools/pb_module_tools.c#L107-L159][read-input-byte], in the module at
  [#L419][tools-table]). It polls the same buffer as the rest of MicroPython
  ([FW bricks/\_common/mphalport.c#L35-L56][stdin-hal]).
- `run_task()` with no argument says whether `run_task`'s run loop runs
  ([FW pb_module_tools.c#L161-L168][run-task-active]); inside it, `wait(ms)` only makes something to
  await ([FW pb_module_tools.c#L69-L105][tools-wait]), and so does a sensor's reading
  ([FW pybricks/common/pb_type_device.c#L87-L102][device-call],
  [FW pybricks/tools/pb_type_async.c#L113-L151][async-wait]). The copy therefore waits by
  watching a StopWatch there, and reads no sensor.
- While Python runs, MicroPython keeps the hub's own work going: Bluetooth, USB and the motors'
  control ([FW bricks/\_common/mpconfigport.h#L159-L164][vm-hook]). STOP and the stop button
  raise SystemExit in the running code, wherever it is (section 6; [FW micropython.c#L44-L56][stop-exit]).

**Stdout.** With no computer connected, printed text is dropped at once
([FW lib/pbio/sys/host.c#L345-L349][stdout-no-host], [FW bricks/\_common/mphalport.c#L60-L84][stdout-hal]):
a debug copy started from the hub's button waits for no one. With one connected, `print` waits
only while the hub's buffer of about two messages is full ([FW host.c#L80-L84][stdout-buffer],
[FW host.c#L351-L355][stdout-full]).

**The buttons.** `hub.buttons.pressed()` gives the set of the Prime Hub's buttons pressed now: left,
right, centre and Bluetooth ([FW pybricks/hubs/pb_type_primehub.c#L45-L62][prime-buttons],
[FW pybricks/common/pb_type_keypad.c#L25-L29][keypad]). The centre one is the stop button (section
6), the copy never changes it, and the hub sets it back after every program
([FW main.c#L122][stop-button-reset]). The copy reads the right button only while it is paused.
Making a `PrimeHub` sets the gyro's heading to 0
([FW pb_type_primehub.c#L82][prime-imu], [FW pybricks/common/pb_type_imu.c#L364-L378][imu-new],
[FW lib/pbio/src/imu.c#L435-L448][imu-reset]), so the copy uses the program's own `hub`, or makes one
before the program's first block.

## Keeping this page current

Change this page when MatPilot starts using another command or event, and when the tested
firmware baseline moves. Re-cite every link at the new commit; do not mix versions.

[proto-version]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L24-L30
[cmd-handler]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/command.c#L40
[dev-notify]: https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/pybricksdev/connections/pybricks.py#L308-L310
[caps-size]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L475-L478
[caps-encode]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/protocol/pybricks.c#L39-L63
[slots]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L13
[caps-ble]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/drv/bluetooth/pybricks_service_server.c#L87-L92
[dev-caps]: https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/pybricksdev/ble/pybricks.py#L354-L376
[feature-flags]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L420-L467
[commands]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L86-L222
[cmd-start]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/command.c#L48-L55
[cmd-meta]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/command.c#L64-L66
[cmd-ram]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/command.c#L68-L70
[cmd-stdin]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/command.c#L76-L84
[errors]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L223-L250
[events]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L254-L305
[status-encode]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/protocol/pybricks.c#L31-L37
[status-size]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L415-L416
[status-flags]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L307-L413
[dev-stdout]: https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/pybricksdev/connections/pybricks.py#L146-L150
[dev-format]: https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/pybricksdev/compile.py#L257-L264
[dev-main]: https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/pybricksdev/compile.py#L240
[fw-mpyinfo]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L141-L148
[fw-find]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L175-L180
[fw-main]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L227-L243
[mpy-version]: https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/py/persistentcode.h#L37-L38
[dev-mpycross]: https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/pybricksdev/compile.py#L75
[mpy-check]: https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/py/persistentcode.c#L469-L477
[dev-download]: https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/pybricksdev/connections/pybricks.py#L442-L535
[dev-stdin]: https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/pybricksdev/connections/pybricks.py#L378-L412
[dev-download-only]: https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/pybricksdev/connections/pybricks.py#L537-L579
[fw-receive]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/storage.c#L184-L192
[fw-saved]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/storage.c#L294-L295
[fw-save-on-shutdown]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/storage.c#L112-L118
[fw-meta-busy]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/storage.c#L255-L259
[fw-hmi-buttons]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/hmi_pup.c#L353-L376
[fw-left-right]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L17
[fw-idle-ui]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/hmi_pup.c#L45-L57
[fw-request-start]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/main.c#L56-L76
[fw-import]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L443-L481
[fw-xbox]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/iodevices/pb_module_iodevices.c#L95
[fw-xbox-prime]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/primehub_f4/mpconfigport.h#L42
[fw-appdata]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_module_tools.c#L422
[fw-stop]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/program_stop.c#L73-L88
[fw-stop-button]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L12
[fw-stop-set]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/program_stop.c#L46-L53
[repl-prime]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L4
[program-ids]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L58-L61
[repl-start]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L376-L382
[repl-run]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L99-L138
[ps1]: https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/py/repl.h#L49-L51
[paste]: https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/shared/runtime/pyexec.c#L682-L706
[stdin-size]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/host.c#L69-L78
[stdin-cfg]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L21
[lwrb]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/lwrb/src/lwrb/lwrb.c#L274-L286
[stop-exit]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L44-L56
[forced-exit]: https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/shared/runtime/pyexec.c#L166-L185
[repl-return]: https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/shared/runtime/pyexec.c#L727-L730
[stdin-ctrl-c]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L58-L65
[stdin-hook]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/host.c#L271-L283
[stdin-flush]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/main.c#L109-L110
[stdin-flag]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/main.c#L100-L102
[read-input-byte]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_module_tools.c#L107-L159
[tools-table]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_module_tools.c#L419
[stdin-hal]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/mphalport.c#L35-L56
[run-task-active]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_module_tools.c#L161-L168
[tools-wait]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_module_tools.c#L69-L105
[device-call]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_device.c#L87-L102
[async-wait]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_type_async.c#L113-L151
[vm-hook]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/mpconfigport.h#L159-L164
[stdout-no-host]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/host.c#L345-L349
[stdout-hal]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/mphalport.c#L60-L84
[stdout-buffer]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/host.c#L80-L84
[stdout-full]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/host.c#L351-L355
[prime-buttons]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/hubs/pb_type_primehub.c#L45-L62
[keypad]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_keypad.c#L25-L29
[stop-button-reset]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/main.c#L122
[prime-imu]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/hubs/pb_type_primehub.c#L82
[imu-new]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_imu.c#L364-L378
[imu-reset]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/imu.c#L435-L448
[tel-command]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L209-L221
[tel-flag]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L397-L402
[tel-licence]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbsys/telemetry.h#L1-L3
[tel-level]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/telemetry.c#L183-L195
[port-view-id]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L62-L66
[port-view-run]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L384-L388
[port-view-py]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/modules/_builtin_port_view.py#L1-L2
