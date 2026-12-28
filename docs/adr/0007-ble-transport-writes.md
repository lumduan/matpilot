# ADR 0007: How MatPilot writes to the hub

- Status: Accepted. Amended 2026-12-18: upload only, a program sent without START (see
  [the amendment](#amendment-2026-12-18-upload-only)), and 2026-12-22: nothing starts for a second
  after Stop or a program's end ([the amendment](#amendment-2026-12-22-a-second-press-of-stop)), and
  leaving a page waits for STOP ([the amendment](#amendment-2026-12-22-leaving-a-page))
- ➡️ Built 2026-11-04 (PR #10, `src/lib/ble/hub-connection.ts`); the 2026-12-04 additions to
  decision 5 in PR #135; upload only in PR #283
- Date: 2026-11-04

## Context

Until milestone 3, MatPilot only read from the hub, through the read-only hub probe
(`src/lib/ble/hub-probe.ts`). Running a program needs the first writes: upload, start, stop, and
stdin. It also needs notifications for status and stdout. CLAUDE.md requires a design before any
GATT write.

The protocol is documented, with citations, in [protocol/pybricks-ble.md](../protocol/pybricks-ble.md).
Two firmware facts shape the safety rules. Both are cited at Pybricks v4.0.1, commit `4104553`:

- **A program stops only on the stop command, the stop button, or shutdown.**
  - The stop command: [`lib/pbio/sys/command.c#L43-L45`](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/lib/pbio/sys/command.c#L43-L45).
  - The stop button and shutdown: [`lib/pbio/sys/program_stop.c#L73-L88`](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/lib/pbio/sys/program_stop.c#L73-L88).
  - On SPIKE Prime the stop button is the centre button: [`lib/pbio/platform/prime_hub/pbsysconfig.h#L12`](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/lib/pbio/platform/prime_hub/pbsysconfig.h#L12).
  - A program can change or disable its stop button: `pbsys_program_stop_set_buttons()`, [`program_stop.c#L46-L53`](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/lib/pbio/sys/program_stop.c#L46-L53).
  - **A Bluetooth disconnect does not stop a running program.**
- **Writes can be rejected.** An ATT error comes back for a busy hub or an invalid command
  ([protocol page, section 3](../protocol/pybricks-ble.md#3-commands-write-to-commandevent)).

## Decision

1. **One writer.** Only `src/lib/ble/hub-connection.ts` (`HubConnection`) writes to the hub or
   starts notifications. The hub probe stays read-only, and its types still make writes
   impossible. ➡️ Over a USB cable too, since 2026-11-08 ([ADR 0018](0018-usb-connection.md)):
   `HubConnection` sends the same commands through `src/lib/usb/`, under these rules.
2. **Writes run one at a time, in order, each with response.** A promise queue serialises every
   GATT write. This matches pybricksdev, and Web Bluetooth implementations may reject operations
   issued in parallel.
3. **Check before writing.** After connecting, `HubConnection` reads:
   - the protocol version, and requires `1.x` with x ≥ 3 (stdout events);
   - the hub capabilities, and requires the ".mpy v6" format flag.
     A program bigger than the hub's reported maximum is refused before any write.
4. **Upload exactly as pybricksdev does.** Clear the size, write chunks of `max write size - 5`
   bytes, set the size, then send START without a slot byte, which starts the selected slot the
   program was just written to. ➡️ Since 2026-12-18 a program can also be sent without the START
   (upload only; the amendment below).
5. **Stopping is part of every exit path:**
   - the Stop button sends STOP, and a second press of it never starts the program again
     (since 2026-12-22; the amendment below);
   - `disconnect()` sends STOP first, waits at most 1.5 s, then disconnects;
   - closing the tab (`pagehide`) sends STOP without waiting, then disconnects. ➡️ So did going to
     another page of the site and closing a dialog until 2026-12-22; since then they wait for STOP
     as `disconnect()` does (the amendment "leaving a page" below);
   - all of these send STOP too while a program is starting, before the hub has said it runs (added
     2026-12-04, after a safety review found it was skipped then);
   - Stop pressed while the program is still being sent sends STOP, and tells the upload to
     send nothing more and never send START, so the program does not start (added 2026-12-04,
     after a safety review: until then the upload went on and started the program after Stop).
6. **A lost link is reported, never hidden.** When the link drops while a program runs, the page
   says that the program keeps running on the hub and that the centre button normally stops it.
7. **Stdout is decoded as a stream.** A streaming UTF-8 decoder handles characters split across
   notifications, and lines are split on the page.
8. **Not yet used:** WRITE_APP_DATA (both directions), the REPL, and REBOOT_TO_UPDATE_MODE.
   Using any of them needs the protocol page extended first.
   ➡️ **The REPL is used since 2026-11-05** for live device values
   ([ADR 0009](0009-live-device-values.md), `HubConnection.runInRepl()`), after the protocol
   page gained its section 8. WRITE_APP_DATA and REBOOT_TO_UPDATE_MODE are still not used.

## Amendment (2026-12-18): upload only

The maintainer asked for a way to send the program to the hub without starting it, "upload only,
don't run, in case I want to upload and press run myself".

- **What is sent.** `HubConnection.upload()` makes decision 4's writes without the last one:
  clear the size, the chunks, set the size; never START_USER_PROGRAM. pybricksdev's `download()`
  does the same ([protocol page, section 6, "Upload only"](../protocol/pybricks-ble.md#6-upload-start-stop-the-sequence),
  where every firmware fact below is cited). The program goes into the hub's selected slot, which
  the hub keeps when it turns off, and the hub's centre button starts it.
- **The same rules as Run.** One writer (decision 1), one write at a time (decision 2), the same
  checks (decision 3: connected, nothing running, the REPL ended first, the size within the
  hub's limit), and the same refusal of the copy marked for Step by step
  (`src/lib/pybricks/upload.ts`). Stop pressed while it is sent sends STOP and nothing more
  (decision 5), so the size is not set and the slot gets no part of a program. Once a program the
  hub started from its button runs, the page sees it in the status reports and Stop, disconnect
  and leaving the page stop it as decision 5 says.
  ➡️ Later the same day [ADR 0036](0036-debug-on-the-real-hub.md) (Debug on the real hub,
  PR #286) made `upload.ts` refuse the hub's debug copy (`_mp_dbg`) too, for Run and Upload; only
  Debug sends it. Debug's commands to the paused program go as stdin
  (`HubConnection.writeStdin`), under decisions 1, 2 and 5.
- **The slot.** The status report's selected slot (protocol 1.5+) is now kept with the flags
  (`HubFlags.selectedSlot`), and the page says where the program went: "Sent to slot 1 of 5 on the
  hub. Press the hub's centre button to run it." A hub that does not report its slot is told
  "Sent to the hub" without one.
- **Tests:** unit tests over Bluetooth and USB fakes: the writes in order with no START, one in
  flight, the slot reported, a hub without slots, refused while a program runs or too big, Stop
  while it is sent, then the centre button's program followed and stopped.
  `scripts/e2e/blocks_upload.py` presses Upload against a pretend USB hub in the browser.
- **Not tested:** a real hub. Simple blocks check 14 in [compatibility.md](../compatibility.md)
  is for the maintainer.

## Amendment (2026-12-22): a second press of Stop

A review on 2026-12-14 found that a double click on Stop ran the robot again: Run and Stop share one
place on the Blocks and Program pages, the hub answers STOP within a fraction of a second, and the
second press then lands on Run. Learn's simulation got a wait the same week
([ADR 0022](0022-learn-course.md)); the real hub did not, until the review was repeated.

- **The rule.** For one second (`HUB_RUN_AGAIN_AFTER_MS`) after Stop is pressed, and for one second
  after a program on the hub ends for any reason, the page starts nothing on the hub. It counts
  from the end as well as from the press because a slow hub would use up the whole second before
  Run came back, and because a press meant for Stop can come just after the program ended by
  itself. **A press during the wait begins it again**, so Run comes back only after a second with
  no press: a frightened child presses on and on, and with a fixed second the fifth press, a
  quarter of a second apart, was a Run (found in the review of the first version).
- **Where.** `RunGuard` (`src/lib/ble/run-guard.ts`) follows the connection and answers whether a
  program may start; `useHubRunner` asks it before Run and before Debug
  ([ADR 0036](0036-debug-on-the-real-hub.md)), so every page with a hub has the rule. The pages turn
  Run and Debug off meanwhile (`settling`), so no press is refused without a sign, with
  `aria-disabled` rather than `disabled`: a disabled button gets no press, so none could begin the
  wait again, and it would lose the keyboard's focus. Upload is not held back: it starts nothing.
- **Not changed.** STOP is still sent at once, on every press of Stop. The hub's own centre button
  is the hub's: it starts and stops programs as before.
- **Tests:** unit tests with hubs that answer after 5 ms to 3 s and presses 50 ms to 1 s apart, and
  `scripts/e2e/hub_stop_twice.py`, which presses the same place twice, on and on, and with a held
  Enter key, against a pretend USB hub.
- **Not tested:** a real hub. Check 32 in [compatibility.md](../compatibility.md) has the step.

## Amendment (2026-12-22): leaving a page

Going to another page of the site, or closing a dialog that has a hub (calibration, measuring a
line, the ports from the hub), used `dispose()`, made for a tab that closes: it sent STOP at once and
cut the link. The review of 2026-12-14 found that this could leave the robot driving: while START was
unanswered, the browser refused STOP ("GATT operation already in progress", decision 2's reason),
and the hub, already let go, ran the program.

- **`HubConnection.leave()`** is what `useHubRunner` calls when a page or a dialog goes away. STOP
  waits its turn behind the write in flight, the hub answers it, and only then is
  the link cut, as `disconnect()` does.
- **It waits 8 s at most, not 1.5 s.** The short wait is for the Disconnect button, where a person
  watches. On a poor link the hub can answer START later than that, and a link cut before STOP is
  out leaves the robot driving. Past 8 s it still does: the centre button is the way to stop then.
- **The live values reader counts from its START**, before the hub reports it running, so leaving
  just then ends it too (here, in `disconnect()` and in `dispose()`).
- **A connection still being made is given up** as `dispose()` does: a hub or a port picked after
  the page was left is not taken. `disconnect()` alone would have kept it, connected to a page that
  is gone.
- **Nothing starts meanwhile.** The page is gone while its hub is still connected for a moment; a
  program whose compiling ends then is not sent.
- **The next page waits** (`src/lib/ble/letting-go.ts`). The browser has one link to a hub, whichever
  page asked for it, so the old page's end would have cut the new page's link. A connection, and the
  read-only hub probe, wait after the browser's picker until no hub is being let go, 10 s at most.
- **Closing the tab is still best effort:** nothing can be waited for there, so `pagehide` keeps
  `dispose()`. ➡️ Since 2026-12-24 the browser asks first while a program runs, and STOP goes out
  meanwhile (the amendment "closing the tab" below).
- **Tests:** `src/lib/ble/hub-leave.test.ts`, against a fake hub that refuses a second write, and
  `scripts/e2e/hub_leave_page.py` in a browser.
- **Not tested:** a real hub. Checks 81 and 82 in [compatibility.md](../compatibility.md).

## Amendment (2026-12-24): closing the tab

The maintainer closed the browser while a program drove a real robot (2026-12-24): the robot drove
on. `pagehide` sends STOP and the link is cut at once, so STOP may never leave the computer. Apple
says so of the call that cuts a link: commands still pending to the device
["may not complete"](<https://developer.apple.com/documentation/corebluetooth/cbcentralmanager/cancelperipheralconnection(_:)>).

- **The browser asks first.** While the user's program is being sent, started or run, closing the
  tab, loading it again or going to another site makes the browser ask whether to leave
  (`beforeunload`, in `useHubRunner`). The words are the browser's own.
- **STOP is sent as the question opens** (`HubConnection.stopBeforeClosing()`), while the link still
  lives, so the robot stops whichever answer is given. After "stay" the page is still connected, the
  log says why the program stopped, and Run works.
- **No question when nothing runs,** nor for the live values reader, which moves nothing.
- **What is left:** a browser that crashes, a computer that sleeps or loses Bluetooth, and a phone
  that ends the page without asking. The hub's centre button is the way to stop then.
- **Tests:** `src/lib/ble/hub-leave.test.ts` and `scripts/e2e/hub_leave_page.py`. **Not tested:** a
  real hub; check 82 in [compatibility.md](../compatibility.md).

## Consequences

- Hub-writing code lives in one place with unit tests against fake GATT objects. Those tests
  check write order, chunk sizes, one write in flight, and stop-before-disconnect.
- `pagehide` cannot wait for the hub's reply, so a STOP sent while the page closes is best effort;
  since 2026-12-24 the browser's question comes before it while a program runs.
  The centre button remains the hub-side way to stop.
- Hardware verification of this milestone is a checklist in
  [compatibility.md](../compatibility.md#program-and-monitor-checks-milestone-3).
