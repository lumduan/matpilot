# Browser and platform compatibility

MatPilot talks to the hub through the browser's Web Bluetooth API, so it runs only where Web
Bluetooth is available. The decision is recorded in
[ADR 0001](adr/0001-browser-only-web-bluetooth.md).

At runtime the app decides by **feature detection, not by browser name**: the "Connect to hub"
button is enabled only when the page is a secure context, `navigator.bluetooth` exists, and
`navigator.bluetooth.getAvailability()` reports an adapter. The table below is the project's
support policy and its hardware test record.

## Support matrix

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

**Hub and firmware:** LEGO SPIKE Prime running Pybricks firmware **v4.1.3** is the tested
baseline (not a hard requirement), since 2026-11-08. The same day the maintainer updated the hub
to v4.1.3 and reported that USB and the main Bluetooth features work on it (not itemised check by
check). The maintainer moved the baseline from v4.0.1, because
v4.1.x has the USB link ([ADR 0018](adr/0018-usb-connection.md)) and Pybricks' installer gives
it. **Every hardware check recorded below before that date ran on v4.0.1**; the checks are to be
run again on v4.1.3. Status: verified on hardware for one row (Google Chrome on macOS, 2026-11-04,
v4.0.1); the other rows are not yet verified. Each run is listed under
[Hardware test record](#hardware-test-record).

**Which kind of hub:** LEGO has shipped two kinds of SPIKE Prime hub, F4 and H5, with different main
chips. As far as this record shows, every SPIKE check here was made on one hub, the maintainer's.
Its kind has **not been read yet**. By the record it is an **F4**, because it ran v4.0.1, which was
made for that chip only. A short program that only reads will settle it: `sys.implementation[2]`
names the chip, `STM32F413` or `STM32H562` ([ADR 0050](adr/0050-not-tied-to-one-firmware.md),
section 2, has the program). Nothing here was tried on an H5 hub.

On Windows, Chrome's Web Bluetooth needs Windows 10 version 1703 (Creators Update) or later
([Web Bluetooth CG implementation status][impl-status]).

### Why the unsupported platforms do not work

- **Firefox:** Firefox does not implement the Web Bluetooth API, so `navigator.bluetooth` does not
  exist.
- **Safari on macOS:** Safari's engine, WebKit, does not implement the Web Bluetooth API.
- **iOS and iPadOS:** browsers on iPhone and iPad are built on Apple's WebKit engine, which does not
  implement Web Bluetooth, so this applies to Chrome, Edge, and Firefox for iOS as well as Safari.
- **Linux:** Chromium's Web Bluetooth on Linux is "partially implemented and not supported" and
  needs the `chrome://flags/#enable-experimental-web-platform-features` flag
  ([implementation status][impl-status]), so Linux is outside the support policy.
- **Other Chromium-based browsers** (untested, not unsupported): they share Chrome's engine, but
  each vendor decides whether to ship Web Bluetooth enabled, so support varies by browser.

[impl-status]: https://github.com/WebBluetoothCG/web-bluetooth/blob/main/implementation-status.md

## How old a browser may be

Learning, the simulation, the Robots and Mats pages and the Docs need no Bluetooth, so they are for
any browser: a school's tablet, an old iPad. The site is built for the browsers in `package.json`'s
`browserslist`: **Safari 15.4, Chrome and Edge 98, Firefox 114, or newer** (the first two of 2022,
Firefox of 2023: [before 114](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/114)
it had no module workers, and a program runs in one). Firefox 115 is
[the last one for Windows 7 and 8](https://support.mozilla.org/kb/firefox-users-windows-7-8-and-81-moving-extended-support).
A browser in which the pages cannot start (Firefox before 94, the others before the versions
above) says so at the bottom of the page (`src/lib/compat/too-old.ts`, `public/too-old.js`), and `scripts/verify-export.mjs` (check 11) fails the build when a script holds
something the oldest of them cannot read. What a browser reads but does not have is not found by
any check but trying it: `src/lib/mats/older-browsers.ts` and `src/lib/blocks/older-browsers.ts`
stand in for two such things. In the styles, `dvh` has a `vh` before it (Chrome before 108), and
`:has()` (Firefox before 121, Chrome before 105) only makes something nicer: nothing a page needs
may rest on it.

Tried on 2026-12-28 with the browsers' own engines, headless on Linux, on the built site: the home
page, the Learn map, level 1-1 (its blocks, the robot in 3D, Run, its Python), the Blocks page, the
example robot and the example mat (a PDF), a program run on it, the robot's LEGO model, the Docs'
search and the Python editor.

| Engine                | Before this date                                                 | Since                    |
| --------------------- | ---------------------------------------------------------------- | ------------------------ |
| Safari 15.4 (WebKit)  | the pages' words only; nothing started                           | everything but the 3D \* |
| Safari 17.4 (WebKit)  | no PDF mat, the example mat neither                              | everything               |
| Safari 18.4 (WebKit)  | no PDF mat, the example mat neither                              | everything               |
| Chrome 102 (Chromium) | no PDF mat, the example mat neither                              | everything               |
| Chrome 113            | no PDF mat, the example mat neither                              | everything               |
| Chrome 138            | no PDF mat, the example mat neither                              | everything               |
| Firefox 115           | no Learn level opened, blocks lay on one another, and no PDF mat | everything but the 3D \* |

\* These two engines have no 3D graphics on a server (WebGL); an iPad with iPadOS 15 and a computer with
Firefox 115 have them. A level is drawn from straight above there
([ADR 0054](adr/0054-levels-without-3d.md)), as on any device that cannot draw in 3D or is slow at it.

These are the engines on a server, not the devices: no old iPad or phone has been tried yet.

## Opened inside another app

LINE, Facebook, Messenger, Instagram and TikTok open a link in a small browser of their own (a "web
view"), not in the phone's browser. Looked up on 2026-12-29. **No phone was at hand: everything below
is what others documented or tested, and none of it was tried with MatPilot.** What the site does
about it is [ADR 0049](adr/0049-opened-inside-another-app.md).

### What differs there

| What                           | Android                                                                                                                           | iPhone and iPad                                                                                                                                                                     |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stars, programs, robots, mats  | Kept in the app: "the system's browser app doesn't share its application data with your app" ([Android][webview])                 | Kept in the app: "Local storage is not available across processes like WKWebView to Safari" ([an Apple engineer][apple-storage])                                                    |
| Saving a file made on the page | Never arrives in any app tested ([inapp-debugger][debugger]). A web view gives the app only the address ([Chromium][aw-download]) | Never arrives either; in Facebook, Messenger, Instagram and TikTok the file opens over the page instead ([inapp-debugger][debugger]; [WebKit][wk-policy]: the app's answer decides) |
| The device's share sheet       | No `navigator.share` ([MDN data][bcd])                                                                                            | On for every app, files too ([WebKit's settings][wk-share])                                                                                                                         |
| Web Bluetooth, so a hub        | No ([MDN data][bcd-bluetooth]), though the user agent says Chrome                                                                 | No, as in every browser there                                                                                                                                                       |
| The copy without the internet  | Service workers as in Chrome ([MDN data][bcd-sw])                                                                                 | Only for sites the app itself names, so not for MatPilot ([MDN data][bcd-sw])                                                                                                       |
| WebGL 2, for the 3D views      | As in Chrome ([MDN data][bcd-webgl])                                                                                              | As in Safari ([MDN data][bcd-webgl])                                                                                                                                                |

WebKit also deletes what a page stored "after 7 days of no user interaction with the website"
([Tracking Prevention][itp]), and Apple turned that protection on for web views in iOS 14 ([WebKit
bug 217134, comment 4][itp-webview]). Whether that clears a child's stars inside LINE after a week was
not found out.

### Which app, and the way out

The user agent's marks are from [inapp-spy][spy]'s tests, [strings collected in October 2026][hacker]
and [a LINE string of August 2025][classmethod]. Whether a way works is from [inapp-debugger][debugger]
(Android tested in November 2024, iPhone in December 2026) unless said otherwise.

| App       | Mark                                       | Out on Android                              | Out on an iPhone                                                                                                                            |
| --------- | ------------------------------------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| LINE      | `Line/`                                    | `?openExternalBrowser=1` ([LINE][line])     | `?openExternalBrowser=1` ([LINE][line])                                                                                                     |
| Facebook  | `FBAN/`, `FBAV/`, `FB_IAB/`                | `intent:` link works                        | no documented way; its ⋯ menu                                                                                                               |
| Messenger | `FBAN/Messenger…`, `FB_IAB/MESSENGER`      | `intent:` link works                        | no documented way; its ⋯ menu                                                                                                               |
| Instagram | `Instagram`                                | `intent:` link works                        | no documented way; its ⋯ menu                                                                                                               |
| TikTok    | `musical_ly`, `trill_`, `BytedanceWebview` | `intent:` link "not dependable"; its ⋯ menu | no documented way; its ⋯ menu                                                                                                               |
| YouTube   | none found                                 | opens the phone's own browser               | opens the phone's own browser, or one inside the app with "Open in external browser" in its menu at the top right ([YouTube Help][youtube]) |

- LINE's parameter is documented for a link opened from LINE. That it also works on a link pressed
  inside LINE's own browser is what the site relies on, and was not tested. Where it does nothing, the
  page comes back and offers the next way.
- **A link you post in LINE can carry the parameter from the start**, and then opens the phone's own
  browser at once: `https://matpilot.org/learn?openExternalBrowser=1`. Everywhere else it is ignored:
  no page reads it, the page's canonical address has none, and the copy for use without the internet
  answers it as the same page. Facebook documents nothing like it.
- An iPhone app can also show a link in Safari's own view inside the app ([Apple][safari-view]). The
  site knows no mark for it and says nothing there. Whether that view shares Safari's storage was not
  found out.
- In any other app the site goes by Android's `wv` mark ([Android Developers Blog][wv]) and, on an
  iPhone, by a missing `Safari/`.

### A check to do on a phone

About five minutes, on an Android phone or an iPhone (better both). Write down the phone, the app and
the date here.

1. Send yourself this link in LINE and press it: `https://matpilot.org/learn/moves-1` (before the
   release, the same page on the preview site). A line at the
   top says that stars stay in this app. Press **Open in my browser**: the same level opens in Chrome
   or Safari. (If LINE is set to open links in the phone's browser, the line is not there: that is
   right.)
2. Do the same from Facebook or Messenger. On Android the button opens the browser. On an iPhone a
   drawing shows ⋯ at the right edge: is it there, at the top or the bottom, and does its menu have
   "open in browser"?
3. In LINE, open the Blocks page, press **Save**, then **Save to this computer**. A window says that
   this app cannot save files. On an iPhone press **Send the file**, then "Save to Files": is the file
   in the Files app?

[webview]: https://developer.android.com/develop/ui/views/layout/webapps/webview#HandlingNavigation
[apple-storage]: https://developer.apple.com/forums/thread/765680
[debugger]: https://github.com/shalanah/inapp-debugger/blob/3ba5e29b2b16ff8d6520ffbf202b980a6bccfefa/README.md
[aw-download]: https://github.com/chromium/chromium/blob/ecb8421b90a753f52d0819c819f31162a58af3ae/android_webview/browser/aw_download_manager_delegate.cc#L95-L132
[wk-policy]: https://github.com/WebKit/WebKit/blob/bddb3b4b8f3cf9f685b8a6b75f9dafec04941853/Source/WebKit/UIProcess/Cocoa/NavigationState.mm
[wk-share]: https://github.com/WebKit/WebKit/blob/bddb3b4b8f3cf9f685b8a6b75f9dafec04941853/Source/WTF/Scripts/Preferences/UnifiedWebPreferences.yaml#L8241-L8266
[bcd]: https://github.com/mdn/browser-compat-data/blob/ce49519efbe89cd13594acc5bef59bec2e48a550/api/Navigator.json
[bcd-bluetooth]: https://github.com/mdn/browser-compat-data/blob/ce49519efbe89cd13594acc5bef59bec2e48a550/api/Bluetooth.json
[bcd-sw]: https://github.com/mdn/browser-compat-data/blob/ce49519efbe89cd13594acc5bef59bec2e48a550/api/ServiceWorker.json
[bcd-webgl]: https://github.com/mdn/browser-compat-data/blob/ce49519efbe89cd13594acc5bef59bec2e48a550/api/WebGL2RenderingContext.json
[itp]: https://webkit.org/tracking-prevention/
[itp-webview]: https://bugs.webkit.org/show_bug.cgi?id=217134#c4
[spy]: https://github.com/shalanah/inapp-spy/blob/bd32bfd9291c083b7c41b3c09dc8b1c33b5f0b7e/src/tests/mobile.ts
[hacker]: https://hackernoon.com/how-to-detect-instagram-facebook-and-tiktok-in-app-browsers
[classmethod]: https://dev.classmethod.jp/articles/liff-vs-line-inappbrowser-user-agent/
[line]: https://developers.line.biz/en/docs/line-login/using-line-url-scheme/#opening-url-in-external-browser
[safari-view]: https://developer.apple.com/documentation/safariservices/sfsafariviewcontroller
[youtube]: https://support.google.com/youtube/answer/16568717
[wv]: https://android-developers.googleblog.com/2024/12/user-agent-reduction-on-android-webview.html

## What the compatibility check tests

| Check                        | Required | Passes when                                                                          |
| ---------------------------- | -------- | ------------------------------------------------------------------------------------ |
| Secure context               | Yes      | `window.isSecureContext` is `true` (HTTPS, or `localhost`)                           |
| Web Bluetooth API            | Yes      | `'bluetooth' in navigator`                                                           |
| Bluetooth adapter available  | Yes      | `await navigator.bluetooth.getAvailability()` is `true` (only run if the API exists) |
| Browser and operating system | No       | Informational only: best-effort detection from the user agent                        |

Browsers expose `navigator.bluetooth` only in a secure context, so on a plain `http://` LAN address
both of the first two checks fail.

## How to verify a row on hardware

A row may be marked "Verified on hardware" only after a maintainer has done all of the following on
that browser and platform, with a real SPIKE Prime hub running Pybricks firmware. Record the date,
browser version, OS version, and firmware version in the cell, for example
`Verified 2026-11-10 (Chrome 142, macOS 26.1, Pybricks 4.0.1)`.

The easiest way is the **hardware test page**, `/hardware-test` (for example
`http://localhost:3300/hardware-test`, or the same path on any HTTPS address that serves the app).
It walks through the steps below in this order, works out every result except step 3 by itself,
counts uncaught exceptions and Content Security Policy violations, and produces a plain-text report
that ends with the cell text. Results stay in that browser (local storage) until you click
**Start over**; nothing is sent anywhere. The report includes the hub's name, so remove it before
posting a report publicly. Its logic lives in `src/lib/hwtest/session.ts`: change the steps there
and here together.

For a **supported** row:

1. Open the app over HTTPS (or `localhost`). Every compatibility check shows **Pass** (the browser
   check shows **Info**), and "Connect to hub" is enabled.
2. With the hub on, click "Connect to hub". When the browser's device picker opens, do not choose
   the hub: click "Cancel". The app shows the neutral **No hub selected** state. (If a hub is
   already connected, the page first points to step 5; do step 2 after that, starting with
   "Disconnect".)
3. Click "Connect to hub" again. The browser's device picker lists only Pybricks hubs. (The page
   cannot see the picker, so the tester answers this one.)
4. Select the hub. The app shows its name, firmware revision string, and protocol version string.
5. While connected, turn the hub off with its button (do not click "Disconnect"). The app shows
   **Hub disconnected**, and no uncaught exception occurs.

For an **unsupported** row: open the app. The unsupported-browser message appears, naming the
supported browsers and platforms, and "Connect to hub" is disabled.

A non-zero count of Content Security Policy violations in the report means something outside the
app added a script or style to the page, typically a proxy or CDN (for example Cloudflare Web
Analytics or Rocket Loader). Turn that feature off for the app's hostname: MatPilot loads nothing
from other origins.

## Hardware test record

One line per run that verified a row. Hub names are left out on purpose (the hardware test report
includes them, but they are personal).

| Date       | Browser    | OS           | Hub         | Firmware | Protocol | Result              |
| ---------- | ---------- | ------------ | ----------- | -------- | -------- | ------------------- |
| 2026-11-04 | Chrome 156 | macOS 27.0.1 | SPIKE Prime | 4.0.1    | 1.5.0    | 5 of 5 steps passed |

Notes on the 2026-11-04 run, made with `/hardware-test` over an HTTPS tunnel:

- **Uncaught exceptions: none.** The first attempt surfaced two hosting and page issues, both
  fixed before the passing run:
  - The tunnel's CDN (Cloudflare Web Analytics) injected a script that the app's Content Security
    Policy blocked. That feature was turned off for the site.
  - The page pointed at step 2 while a hub was connected. Fixed in pull request #6.
- **Hub name:** the hub reported its name cut to 15 characters. That is the firmware's limit,
  documented with citations on `HubInfo.name` in `src/lib/ble/hub-probe.ts`.

## Program and Monitor checks (milestone 3)

These checks use the **Program & Monitor** page (`/program`) over HTTPS, with the bench layout:

| Port | Device            |
| ---- | ----------------- |
| A    | L-motor           |
| B    | L-motor           |
| C    | M-motor           |
| D    | Color Sensor      |
| E    | Ultrasonic Sensor |
| F    | Force Sensor      |

Use no robot: the motors lie loose on the desk.

1. Connect. The page shows the hub name and firmware.
2. **Hello monitor** example: Run. The monitor shows `count: 0` to `count: 19` and then "Program
   stopped.", and the plotter draws `count`.
3. **Plot a motor angle (port A)**: Run, then turn motor A by hand. The angle moves in the plotter.
   Press **Stop**: the program stops and motor A is released.
4. **Spin a motor for 3 seconds (port A)**: Run. Motor A turns for about 3 s and stops by itself.
   The plotter shows angle and speed.
5. **Plot distance (port E)**: Run, and move a hand towards the sensor. The distance (mm) falls.
6. **Colour reflection and force (ports D, F)**: Run, then cover the colour sensor and press the
   force sensor. Both lines react.
7. Edit a program to contain a syntax error and Run. The page shows the error and its line, and
   nothing is sent to the hub.
8. While a program runs, click **Disconnect**. The program stops before the link closes.
9. While a program runs, turn Bluetooth off on the computer, or move out of range. The monitor
   says that the program keeps running on the hub. The hub's centre button stops it.

Record the results in the hardware test record above, with the date, browser, OS and firmware.

### Program and Monitor results

| Date       | Browser    | OS           | Hub         | Firmware | Result               |
| ---------- | ---------- | ------------ | ----------- | -------- | -------------------- |
| 2026-11-05 | Chrome 156 | macOS 27.0.1 | SPIKE Prime | 4.0.1    | 9 of 9 checks passed |

Notes on the 2026-11-05 run (the maintainer's bench, over the HTTPS tunnel, with a screen recording
and the monitor's copied text). The browser and OS are those of the 2026-11-04 run; the maintainer
reported no change.

- **Hello monitor:** `count: 0` to `count: 19`, about 500 ms apart, then `done` and "Program
  stopped."
- **Motor angle:** turning motor A by hand moved the angle from -11 to 311 degrees in the plotter.
  Stop ended the program; the hub printed `The program was stopped (SystemExit).` before "Program
  stopped."
- **Spin for 3 seconds:** motor A went from -49 to 979 degrees in about 3 s at 350 to 370 deg/s,
  and stopped by itself.
- **Distance:** the sensor read 2000 mm with nothing in front of it and fell to 40 mm with a hand
  close by. 2000 is the firmware's value for "nothing in range": `distance()` returns 2000 for any
  reading below 0 or from 2000 up
  ([`pb_type_pupdevices_ultrasonicsensor.c#L39-L42`](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/pybricks/pupdevices/pb_type_pupdevices_ultrasonicsensor.c#L39-L42),
  Pybricks v4.0.1).
- **Colour and force:** reflection 0 to 47 %, force 0 to 10.1 N, both lines reacting.
- **Syntax error:** `SyntaxError: invalid syntax (near line 16)`; nothing was sent to the hub.
- **Disconnect while running:** the monitor showed "Disconnected."; after reconnecting, Run started
  a fresh program, so the old one had stopped.
- **Link lost while running:** the warning appeared, and the hub's centre button stopped the
  program.
- **Monitor timestamps** are the browser's arrival times. Bluetooth sometimes delivers several
  lines in one notification, so a few consecutive lines can share a timestamp.

## Blocks checks (milestone 4)

These checks use the **Blocks** page (`/blocks`) over HTTPS, with the same bench layout as the
Program and Monitor checks (A and B large motors, C medium motor, D colour, E distance, F touch).
Start from the starter program (**Start over**).

The lists were reorganised on 2026-11-05, after the first run: the starter program is now made of
simple blocks ([ADR 0010](adr/0010-simple-blocks.md)), and the detailed blocks moved under
**Advanced**. The earlier checks 1 to 3, 8 and 9 are simple-block checks 1 to 3, 9 and 10 below;
the earlier checks 4 to 7 are the advanced checks.

### Simple blocks checks (milestone 4)

1. Press **Connect hub** (top right). Press **Python** (bottom right): the Python beside the blocks
   matches them, and Run is enabled.
2. Open **Monitor** and **Plotter** (bottom right). Run the starter program. Motor A turns a quarter
   turn four times, the plotter shows `angle` rising by about 90 each time, and the monitor ends
   with `done` and "Program stopped."
3. Run it again and press **Stop** in the middle. The program stops and motor A is released.
4. Tap the **A** on the motor block. A picture of the hub opens: the port letters sit where they
   are printed on your hub, and each port says what is plugged in (A and B "large motor", C
   "medium motor", D "colour sensor", E "distance sensor", F "touch sensor"). Tap **C** and Run:
   motor C turns. Set it back to A.
5. Replace the blocks under "when the program starts" with **Movement** › "move ↑ for 1
   rotations", then "turn right 90°". Run: motors A and B each turn one full turn, in opposite
   directions (as the wheels on the two sides of a robot do); then each turns about half a turn,
   both the same way.
6. Tap "right 90°": a dial opens with the robot seen from above. Drag the handle to the left: the
   robot in the dial turns, the block says "left 90°", and the Python says `robot.turn(-90)`. Run:
   the half turns now go the other way.
7. Build: "start moving, steering right 50", "wait 2 seconds", "stop moving". Tap "right 50" and
   look at the path in the picture. Run: motor A turns for 2 seconds and motor B stays still, or
   almost (steering 50 stops the inner wheel).
8. **Light** › "show [picture] for 2 seconds": tap the picture, press **Clear**, and draw an arrow
   pointing up. Run: the hub shows the arrow for 2 seconds, then its lights go off. Note which way
   it points when the hub's port letters A and B are at the top. Add "set button light to" green:
   the centre button turns green.
9. **Motors** › "set motor A speed to": push the lever to 100 %, then 25 %, running "motor A run
   for 1 rotations" each time: the motor is clearly faster at 100 %. Then press **Edit as
   Python**: `/program` opens with the same Python, and Run works there.
10. Reload `/blocks`. The blocks are still there.
11. **Conditions** (added 2026-11-08; ➡️ passed on a hub the same day): drag the colour **switch on** block
    under "when the program starts" and put it inside **Control** › "repeat forever". Put "set
    button light to" red in case red, blue in case blue, and white under otherwise. Run and hold
    a red brick, a blue brick, then nothing, in front of the colour sensor (port D): the centre
    button turns red, blue, then white. Press ⊕: a third case appears with yellow; ⊖ removes it
    again, and **Undo** brings it back.
12. **Search** (added 2026-11-08, needs no hub): type "sleep" in the box at the top of the
    categories: "wait 1 seconds" (Control) and "wait 1000 ms" (Flow) appear; drag one into the
    program. Try "turn", "colour", "straight" (a Python name) and a word that matches nothing.
    Escape closes it.
13. **Several motors at once** (added 2026-11-29): with motors on A and B and no Movement
    blocks in the program, take **Motors** › "motor A run ↻ for 1 rotations" and press its ⊕:
    the block reads "motor A run ↻ and B ↻", the next motor the hub sees. Set B's arrow to ↺,
    then add **Sound** › "beep" under it. Run: A and B start at the same moment, turn opposite
    ways, and the beep comes only once both have stopped. Press ⊖: B goes; **Undo** brings it
    back as B ↺. Then build "motor A start ↻ and B ↻" (⊕), "wait 2 seconds", "motor A and B
    stop" (⊕): both turn together for 2 seconds. The Python shows `wait=False` on each motor
    and `wait_for_motors(motor_a, motor_b)`.

Optional, with a built two-wheel robot whose left wheel is on A and right wheel on B: "move ↑ for 1
rotations" drives forward about one wheel turn, and "turn right 90°" turns it about a quarter to
the right. If it drives backward, its motors face the other way: swap them with "set movement
motors" (B + A). If the turn is short or long, measure the robot for "set wheel size".

14. **Upload only** (added 2026-12-18, the maintainer's ask; [ADR 0007](adr/0007-ble-transport-writes.md#amendment-2026-12-18-upload-only)):
    with the starter program, connect the hub and press **Upload** (beside **Run**; on a phone,
    the tray with an arrow). The hub does nothing, and the page says "Sent to slot N of 5 on the
    hub. Press the hub's centre button to run it." Check that N is the slot the hub's bottom row
    of lights shows. Press the hub's centre button: motor A turns, the Monitor shows "done", and
    the page shows the program running (**Stop** stops it). Then choose another slot with the
    hub's left or right button, press **Upload** again: N follows. Turn the hub off and on, choose
    the slot and press the centre button: the program is still there. Note anything that moved
    before the centre button was pressed.

### Advanced blocks checks (milestone 4)

Start over, then drag the "repeat" block (with everything in it) to the bin. Open **Advanced** in
the toolbox: Setup, Output, Input, Flow, Data and Other are there.

1. From **Advanced** › **Setup**, drag the "set up" block onto the page, then a motor, a colour
   sensor, a distance sensor and a touch sensor into it. They take ports A, D, E and F. Build:
   repeat forever, plot `distance` = distance sensor distance, plot `reflection` = colour sensor
   reflection, wait 100 ms. Run, move a hand and a sheet of paper over the sensors: both lines
   move. Stop.
2. Build: hub light red, hub display happy, beep 500 Hz for 200 ms. Run: the light turns red, the
   display shows a smile, and the hub beeps.
3. Build: wait until touch sensor is pressed, then motor run for 1000 ms. Run, then press the touch
   sensor: motor A turns for about a second.
4. Change the colour sensor's port to A, the motor's port. The block shows a warning, the page
   lists "Port A is already used", and Run is disabled. Change it back.

### Layout and live values checks (milestone 4)

These check the full-window layout and the device bar ([ADR 0009](adr/0009-live-device-values.md)).

1. Load `/blocks`. The introduction shows, then folds up after about 5 seconds; the arrow next to
   "Blocks" opens and closes it. The blocks fill the window and the page does not scroll.
2. **Python** opens the Python beside the blocks; × closes it. The **Blocks | Python** switch shows
   the Python filling the window, and back.
3. Connect. Within a few seconds the bar above the blocks shows A and B "large motor", C "medium
   motor", D "colour sensor", E "distance sensor", F "touch sensor", and the hub's tilt.
4. Turn motor A by hand: its angle changes. Hold a hand over E: millimetres, and "nothing" when
   clear. Hold coloured paper under D: the colour's name and the reflection %. Press F: newtons and
   "pressed". Tilt the hub: the tilt changes.
5. Unplug the sensor on port E: E shows "empty" within about a second. Plug it back: it returns.
6. Run the starter program. The bar says "Paused while your program runs" and greys the values.
   When the program ends, the values come back by themselves within a few seconds.
7. While values show, press the hub's centre button. The bar says "Live values were stopped on the
   hub" with **Resume**; press it, and the values return.
8. Run the starter once, wait for the values to come back, then press **Disconnect**. Press the
   hub's centre button: the starter program runs on the hub (live values did not replace it).
9. Switch **Live** off: the values disappear. Switch it on: they return.

### Undo, Save and Load checks (milestone 4)

These check undo and redo, and saving and loading programs
([ADR 0011](adr/0011-save-load-github.md)). Checks 1 to 4 need no hub and no account. Checks 5 to
8 need a GitHub account and a repository you can change (a private one is fine); they can wait.

1. Change something: tap a motor block's **A** and pick **C**. Press **↶** (top right of the
   blocks): it is **A** again. Press **↷**: **C** again.
2. Press **Save**, type the name `Test 1`, and press **Save to this computer**. The file
   `Test 1.matpilot.json` appears in Downloads.
3. Press **Start over**, then **Undo** in the green notice: your blocks come back, and **Save**
   shows the name `Test 1` again. (Before tabs, 2026-11-06, this was **↶**; see
   [ADR 0013](adr/0013-block-tabs.md), decision 7.)
4. Press **Load**, **Choose a file…**, and pick `Test 1.matpilot.json`. The blocks open, and a
   green notice says "Opened “Test 1”". Press **Undo** in the notice: the blocks you had before
   return.
5. Press **Save**, then **Set up GitHub…**. Open **How to get a token**, make a token with the link
   there (choose **Only select repositories** and your repository), and fill in the repository,
   your name and the token. **Check and save** says "Connected to …".
6. Type a note and press **Save to GitHub**. On github.com the file is in the `matpilot` folder,
   and its commit message ends "(saved by <your name>)".
7. On github.com, edit that file (any small change, for example in `savedBy`) and commit. Back on
   `/blocks`, press **Save to GitHub** again. The page says someone saved it after you opened it,
   and writes nothing. Press **Save mine as a new program**: `Test 1 2` appears on GitHub, and
   the edited file is unchanged.
8. Press **Load**: under **From GitHub**, both programs are listed. Open `Test 1 2`.

### Tabs and functions checks (milestone 4)

These check tabs and functions ([ADR 0013](adr/0013-block-tabs.md)). Checks 1 to 5, 8 to 13 and
15 need no hub; checks 6, 7 and 14 run a program of several files on the hub (first done on
2026-11-07, see the results). Use the bench layout (motors A and B as wheels).

1. Press **+** next to the tabs. A tab `tab2` opens with its name selected: type `moves` and press
   Enter. Try the name `math`: the page says it is already a name, and the tab keeps its name.
2. In `moves`, open **Functions** and drag **define my_function** onto the blocks. Tap its name and
   type `square`. Press **⊕**: an input `x` appears; tap it and type `side`.
3. Inside **define square**, put **repeat 4 times** with **move forward for … mm** and **turn
   right 90°**. From **Functions**, drag the **side** block into the move block's number.
4. Open the **main** tab. In **Functions**, under "From the tab “moves”", drag **square side 0**
   under "when the program starts" and set it to 200.
5. Open the **Python** panel: there are buttons for `main.py`, `moves.py` and `setup.py`. `main.py`
   has `import moves` and `moves.square(200)`; open the `moves` tab and the panel shows
   `moves.py`, with `def square(side):`.
6. Connect the hub and press **Run**: the robot drives a square and stops, and the Monitor shows
   no error. (A program of several files on the hub.)
7. In `moves` (in `shapes` if you did check 12 first), right-click **define square** and choose
   **Move to the tab “main”**. The main tab
   opens with the function in it, and the Python is one file again. Run: the same square. Press
   **Undo** in the green notice: the function is back in `moves`.
8. In `moves`, press **×** on the tab. The notice says the tab was closed, main's **square** block
   says the function is gone, and **Run** is off. Press **Undo** in the notice: the tab is back.
9. Press **Save**, save to this computer, press **Start over**, then **Load** that file: both tabs
   come back.
10. Reload the page: the tabs are still there, and the tab you had open is open.
11. Copy and paste between tabs: in `main`, click a block and press Ctrl+C (⌘C on a Mac). Open
    `moves`, click an empty place and press Ctrl+V: the copy appears in `moves`, near the middle.
    Then right-click a block in `moves`, choose **Copy**, open `main`, right-click an empty place
    and choose **Paste**: the copy appears where you right-clicked.
12. Cut and paste a function: in `moves`, click **define square** and press Ctrl+X. Main's
    **square** block says the function is gone. Make a tab `shapes`, click an empty place and
    press Ctrl+V: the problem is gone, and `main.py` has `import shapes` and `shapes.square(200)`.
13. Shared variables: in `main`, open **Variables** and press **Create shared variable...**; name it
    `laps`. Drag **🌐 set shared laps to 0** under "when the program starts". Open `shapes` (from
    check 12): under Variables, `laps` is there too. Put **🌐 change shared laps by 1** inside
    **define square**. The Python panel's `setup.py` has `laps = 0` under "Shared variables", and
    `main.py` and `shapes.py` use `setup.laps`. The plain **set** block's list does not offer
    `laps`. Rename `laps` from its 🌐 block in `shapes`: the blocks in `main` follow. Delete it
    there: the notice says how many blocks went, in every tab; press **Undo** in the notice.
14. With the hub: add **print 🌐 laps** at the end of the main program and press **Run**. The
    Monitor shows `1` after one square (`4` if **change shared laps by 1** is inside the repeat).
    If you then do check 7, Run once more: `1` again, from a program of one file.
15. The 🌐 blocks are a brighter pink than the plain **set**, **change** and variable blocks. In
    any tab, open **Variables** and right-click the **🌐 laps** block: the menu starts with
    **Delete the 'laps' variable** and **Rename the 'laps' variable**. Rename it to `rounds`: every
    tab follows. Delete it: if blocks in this tab use it, the page asks first; if other tabs use it,
    the notice says how many blocks went, in every tab, and **Undo** in the notice brings them
    back.

### Blocks results

| Date       | Browser    | OS           | Hub         | Firmware | Result                                                                                    |
| ---------- | ---------- | ------------ | ----------- | -------- | ----------------------------------------------------------------------------------------- |
| 2026-11-05 | Chrome 156 | macOS 27.0.1 | SPIKE Prime | 4.0.1    | Checks 1 and 2 passed; 3 to 9 not yet reported                                            |
| 2026-11-06 | Chrome 156 | macOS 27.0.1 | SPIKE Prime | 4.0.1    | All passed: simple 1 to 10, advanced 1 to 4, layout and live values 1 to 9 (notes below)  |
| 2026-11-06 | Chrome 156 | macOS 27.0.1 | (none)      | —        | Undo, Save and Load checks 1 to 8 passed, GitHub ones included (notes below)              |
| 2026-11-06 | not stated | not stated   | (none)      | —        | Tabs and functions checks 1 to 5 tried; two requests came out of them (notes below)       |
| 2026-11-06 | not stated | not stated   | (none)      | —        | Tabs and functions checks 11 to 13 passed; two more requests (notes below)                |
| 2026-11-07 | not stated | not stated   | SPIKE Prime | 4.0.1    | Tabs and functions checks 6, 7, 14 and 15 passed: several files on the hub (notes below)  |
| 2026-11-08 | not stated | not stated   | SPIKE Prime | 4.1.3    | Simple checks 8, 11 and 12 passed; the drawn "up" arrow points to the A and B end (notes) |

The 2026-11-05 row uses the numbering of the list before it was reorganised (see the start of this
section): its checks 1 and 2 are simple-block checks 1 and 2 today, run then with the earlier
starter program, which turned motor A the same way.

Notes on the 2026-11-05 run (the maintainer's bench, over the HTTPS tunnel, with a screenshot and
the page's copied text). The browser and OS were not restated for this run; they are assumed to be
those of the earlier runs.

- **Checks 1 and 2:** connected, the Python matched the starter blocks, and Run worked. The monitor
  showed `angle: 38`, `127`, `218`, `307` (steps of 89 to 91 degrees, about 1 s apart), then
  `done` and "Program stopped."; the plotter's `angle` line ended at 307.
- **Checks 3 to 9** were not reported separately. They are repeated after the page layout changes
  that the maintainer asked for after this run (a larger block area, a Python panel that opens and
  closes, and live device values), and after the simple blocks were added
  ([ADR 0010](adr/0010-simple-blocks.md)): see the simple-block and advanced checks above.

Notes on the 2026-11-06 run (the maintainer's bench, over the HTTPS tunnel; reported in
conversation, without screenshots). The browser and OS were again not restated; they are assumed to
be those of the earlier runs.

- **All three lists passed:** the maintainer tested every check and reported no failures.
- **A beginner tried it:** the maintainer's child used the simple blocks and liked them; what they
  knew from the LEGO SPIKE app carried over directly ([ADR 0010](adr/0010-simple-blocks.md)).
- **Still open, simple check 8:** which way the drawn "up" arrow points on the hub's light matrix
  was not reported. Until it is, the orientation of the 5×5 picture on the hub is unverified.
  (➡️ The Xbox check on 2026-11-07 found the lights' top row, row 0, at the end with ports A and
  B; check 8 still has to show that a drawn picture follows it. Later that day the maintainer
  called the remaining checks OK, without saying which way the arrow pointed. ➡️ Answered on
  2026-11-08: the arrow points to the A and B end; see the notes on the 2026-11-08 run.)
- **Optional robot check: not run.** No two-wheel robot was built yet. From the motor turns in
  checks 5 to 7, the maintainer expects the movement blocks to be right once the wheel sizes are.

Notes on the undo, save and load run (2026-11-06, reported in conversation; browser and OS
assumed as above). Checks 1 to 4 were reported as working, and checks 5 to 8, with a GitHub
organisation, a repository and a token, as working too. No hub is needed for these checks.

Notes on the first tabs and functions run (2026-11-06, the maintainer, reported in conversation
with a screen recording that did not reach the agent; browser and OS not stated). Checks 1 to 5
were tried, and two things came out of them, both built the same day
([ADR 0013](adr/0013-block-tabs.md), decision 10):

- **Copy and paste could not go from one tab to another.** Blockly pastes into the tab the blocks
  were copied from, even when that tab is hidden. Now Ctrl+V pastes into the open tab, and the
  right-click menu has Copy and Paste (check 11).
- **A function that was cut and pasted back still showed as gone.** A pasted block gets a new id,
  and calls found their function by id only. Now a call whose function is gone finds the one
  function with its name (check 12).

The maintainer also agreed that variables belong to their tab, and asked for shared (global)
variables as well, for when one is really needed (decision 11, check 13). Checks 6 and 7 waited
for the hub (➡️ passed on 2026-11-07, see the notes on the hub run below).

Notes on the second tabs and functions run (2026-11-06, the maintainer, reported in conversation
with a screenshot; browser and OS not stated). Checks 11 to 13 worked. Two requests came out of
them, both built the same day (decision 11, check 15):

- **A shared variable could not be found to delete.** It had Delete only in its block's list (▾),
  while a plain variable is also deleted with a right-click in the Variables category. Now a
  right-click on a 🌐 block there offers Delete and Rename too.
- **The 🌐 blocks had the plain variable blocks' colour.** Now they are a brighter pink of the same
  family.

Notes on the tabs and functions run on the hub (2026-11-07, the maintainer's bench, reported in
conversation with the Monitor's text; browser, OS, hub and firmware not restated, assumed to be
those of the earlier runs). To save rebuilding the blocks, the program was a file made with the
generator for this run and opened with **Load**: `main` sets 🌐 `laps` to 0, calls `square` with
side 200 from the tab `shapes`, and prints `laps`; `square` drives the square and changes `laps` by
1 after the repeat.

- **Checks 6 and 14, in one Run:** the Monitor showed `# Program started.` at 16:27:03.147, `1` at
  16:27:11.548 and `# Program stopped.` at 16:27:11.550, with no error. This was the first program
  of several files on a hub: `main.py` imported `shapes` and `setup`, and a shared variable was
  changed in one module and read in another.
- **Checks 7 and 15** were reported done, with no failure. Asked whether the motors turned as
  described, the maintainer answered that it was done, without detail.
- **Not reported:** checks 8 to 10 (closing a tab, Save and Load of tabs, reload).

Notes on the 2026-11-08 run (the maintainer, reported in conversation; browser and OS not stated;
the hub had just been updated to Pybricks v4.1.3):

- **Simple check 8 is closed:** the arrow drawn pointing up shows pointing to the top of the hub,
  the end with ports A and B ("ด้านบน"). A picture drawn in the picker therefore appears on the
  hub the way it was drawn, held with ports A and B at the top, which matches the lights' top row
  found by the Xbox check on 2026-11-07.
- **Simple check 11 passed:** the colour **switch on** block worked on the hub ("ใช้ได้ ลองแล้ว").
- **Simple check 12 passed** earlier the same day, after the fix to typing in the search box
  ("ใช้ได้แล้ว ดีมาก"); no hub is needed for it.

## Xbox controller check (milestone 5)

The first question of milestone 5 ([roadmap](roadmap.md#5--xbox-controller-blocks-with-a-live-controller-view)):
does the hub keep its Bluetooth link to the page while it talks to an Xbox controller? The
maintainer's earlier `pybricksdev` run (2026-08-28) says the link dropped. This check uses
MatPilot's own connection, and also answers which way "stick up" points and which way up the
hub's lights are (simple check 8). Nothing needs to be plugged in; no motor moves.

1. Turn the Xbox controller on, then hold its pair button until the Xbox logo flashes fast.
2. On **Program & Monitor** (`/program`), connect the hub, pick the example **Xbox controller
   check (no motors)**, open nothing else, and press **Run**.
3. While it searches: the hub light is blue and one row of the 5×5 lights is lit. That row is the
   lights' top. Note which side of the hub it is on (for example, "the side with ports A and B").
4. When the controller connects, the hub light turns green. Note what the page shows:
   - does the status still say the hub is connected?
   - do `left_x: … left_y: …` lines keep arriving in the monitor, and does the plotter draw them?
   - or does the page say "Connection lost"? (The program keeps running on the hub.)
5. Push the left stick away from you and hold it. One light follows the stick. Note whether it
   moves towards the side of the top row, and, if lines arrive, whether `left_y` is positive or
   negative.
6. Press the controller's **Menu** button (☰): the program ends and the lights go off. If the page
   lost the connection, press the hub's centre button instead, or Menu.

Report: the side of the top row (step 3), what the page showed (step 4), and the direction and
sign (step 5).

### Xbox controller check results

| Date       | Browser    | OS           | Hub         | Firmware | Controller | Result                                                                                      |
| ---------- | ---------- | ------------ | ----------- | -------- | ---------- | ------------------------------------------------------------------------------------------- |
| 2026-11-06 | Chrome 156 | macOS 27.0.1 | SPIKE Prime | 4.0.1    | Xbox       | Connected; the hub's Bluetooth light stayed blue (link kept, see notes); steps 3 and 5 open |
| 2026-11-07 | not stated | not stated   | SPIKE Prime | 4.0.1    | Xbox       | Passed: output kept arriving; top row at the A and B end; pairing took several tries        |

Notes (2026-11-06; a photo instead of the report; browser and OS assumed as above, controller
model not stated):

- The program connected the controller: the Xbox button lit, the hub's centre button turned
  green, and one light sat in the middle of the 5×5 lights (a centred stick).
- The hub's Bluetooth ring was blue. In Pybricks v4.0.1 a steady blue ring means a computer is
  connected; while advertising it gives two short blinks and a long pause, and otherwise it is off
  ([ADR 0012](adr/0012-controller-blocks.md) cites the source). So the link to the page most
  likely held while the controller was connected. A photo cannot tell steady from blinking, and
  whether output kept arriving (step 4) was not reported.
- Not reported: the side of the lit top row (step 3) and the sign of "stick up" (step 5). The
  controller blocks' checks below show both on the page. (➡️ Both were answered on 2026-11-07,
  see the next notes.)

Notes (2026-11-07; the maintainer, with four photos of the hub and one of the plotter; browser,
OS, hub, firmware and controller not restated, assumed to be those of the earlier runs). This run
pressed **Run** first and paired the controller afterwards, so that the lit top row could be seen
before the controller connected.

- **Step 3, the top of the lights:** the lit row is the one next to ports A and B, at the end with
  the Bluetooth button, away from the hub's yellow end. So row 0 of the 5×5 lights is the A and B
  end. (The photos show the hub with its yellow end up, so the row is at the bottom of the photo
  and the port letters there are upside down.)
- **Step 4, the link:** the hub light turned green and the plotter drew `left_x` and `left_y`
  following the stick, so the program's output kept arriving while the controller was connected.
  The link to the page held, unlike the maintainer's 2026-08 `pybricksdev` run.
- **Step 5, the stick sign:** reported as passed. In this program that means the light moved
  towards the top row, which it does only for a positive `left_y` (it draws row
  `2 - round(y / 50)`), so pushing the stick away gives a positive `left_y`. The plot agrees as far
  as it shows: `left_y` reached about +50 and more, `left_x` about -100; which push made each was
  not stated. Controller blocks check 3 shows the number on the page.
- **Pairing took several tries.** The reason was not reported. Pressing Run first leaves only
  the 30 seconds of the search for pairing; the steps above pair first, then Run. (➡️ Later the
  same day: once paired, the next Runs connected at once; see the controller blocks results.)

## Controller blocks checks (milestone 5)

These check the **Controller** blocks and the live controller view on `/blocks`
([ADR 0012](adr/0012-controller-blocks.md), with its amendment). Bench layout as before: motors A
and B stand in for a robot's wheels, C for an arm.

1. Open **Controller** in the toolbox and drag the first group ("use the controller Xbox", then
   "repeat forever" with "drive with the controller") under "when the program starts". With a
   motor on port C, also drag "A ↻ and B ↺ runs motors C ↻" into "repeat forever" (before
   2026-11-08 the group held it). Tap **Xbox**: the controller's picture, name and how to pair it.
2. Connect the hub and press **Run**, then turn the controller on and hold its pair button until
   the Xbox button flashes fast. The **Controller · Xbox** panel opens at the bottom: "Looking for
   the controller…" while the hub light blinks blue, then **LIVE**, a steady green hub light and
   two rising beeps. "Your controls" lists the left stick, A and B, and Menu. (Before 2026-11-08
   the light was steady blue and there were no beeps.)
3. Push the left stick away from you. The stick in the drawing moves up and "Left stick ↕" shows a
   number near **+100**; motors A and B turn the way a robot's wheels turn driving forward
   (opposite directions). Let go: they stop. Report the number's sign if it is negative.
4. Push the left stick right: A and B turn the same way (the robot turns right).
5. Hold **A**: motor C turns ↻. Hold **B**: it turns ↺. Let go: it stops and holds. The drawing
   lights A and B as you press them, and the triggers fill as you squeeze them.
6. Stop. Tap "A ↻ and B ↺", then the right stick on the picture: the block says "right stick ↕".
   Tap "C ↻", then tap **D** twice: the block reads "C ↻ D ↻", then "C ↻ D ↺" (any two motors
   that are not A or B work; a third tap on a motor takes it off). Run: the right stick turns both
   motors, in opposite directions, faster the further you push.
7. Open **Monitor**: no `@xbx` lines in it, and the page still says the hub is connected.
8. Change "one stick" to "two sticks (tank)", then to "racing", and drive with each.
9. Press **Menu** (☰): the program stops, the panel says Menu was pressed, and every motor stops.
10. Run again, then switch the controller off (hold the Xbox button for about 6 seconds): the
    panel says the controller was lost, the hub light turns red, and the motors stop.
11. With the controller off, press Run: within about a minute (30 seconds, and the hub tries
    twice) the hub light turns red and the panel says no controller connected. The Monitor
    says "No Xbox controller connected. The hub said:" with Pybricks' reason, then what to do.
    (Before 2026-11-08: about 45 seconds, and no reason.)
12. **Blinking** (added 2026-11-08): press Run with the controller off. The hub light **blinks**
    blue all the time the hub looks, not steady blue. Turn the controller on and pair it: the
    light turns steady green and the hub beeps twice, low then high.
13. **Still connected** (added 2026-11-08): stop the program with the hub's button, leave the
    controller on, and press Run again: green and the beeps come at once, without pairing (the
    controller stays connected when a program ends).
14. **Only the Xbox button** (added 2026-11-08): switch the controller off (hold the Xbox button
    for about 6 seconds), press Run, and turn the controller on with a short press of its Xbox
    button, without the pair button. Note whether it connects. Then turn the hub off and on,
    connect the page again, and try once more.
15. **If it does not connect** (added 2026-11-08): copy the Monitor's "The hub said:" line into
    the report. "Connected, but not allowed to read buttons" means the controller was last used
    with something else and must be paired again (step 2).
16. **The ports are checked** (added 2026-11-08): with the hub connected and Live on, and
    nothing on port C, put "A ↻ and B ↺ runs motors C ↻" into the program. Under the blocks:
    "Fix the ports before running … Port C is empty, but … needs a motor there", and **Run**
    stays off. Tap the line: the block is shown. Plug a motor into C (or change the block to
    another motor port): the note goes and Run comes back.
17. **A stop on a missing device is explained** (added 2026-11-08): untick **Live**, keep the
    motor C block with nothing on C, and Run. The program stops at once, and under the blocks:
    "The program stopped at its start: port C has no motor (line … of main.py: motor_c =
    Motor(MOTOR_C_PORT)) …".
18. **Two motors on the triggers** (added 2026-11-29): with motors on C and D (for example
    the second medium motor instead of the colour sensor), open **Controller** and drag
    "triggers RT ↻ and LT ↺ runs motors C ↻ D ↻" (under "Two motors together") into the
    "repeat forever" of check 1. Run: squeeze RT a little, then fully: C and D turn together,
    faster the harder you squeeze. LT turns them the other way. Let go: both stop and hold.
    "Your controls" says "triggers RT ↻ and LT ↺ runs motors C ↻ D ↻".

### Controller blocks results

| Date       | Browser    | OS         | Hub         | Firmware | Controller | Result                                                                                            |
| ---------- | ---------- | ---------- | ----------- | -------- | ---------- | ------------------------------------------------------------------------------------------------- |
| 2026-11-07 | not stated | not stated | SPIKE Prime | 4.0.1    | Xbox       | Tried ("played with it"); no failure reported; details open (see notes)                           |
| 2026-11-08 | not stated | not stated | SPIKE Prime | 4.1.3    | Xbox       | Did not connect; what the light and the Monitor showed not reported (see notes)                   |
| 2026-11-08 | not stated | not stated | SPIKE Prime | 4.1.3    | Xbox       | Second try: connected, but the drive blocks were not attached, so nothing ran (see notes)         |
| 2026-11-08 | not stated | not stated | SPIKE Prime | 4.1.3    | Xbox       | Third try: blocks did not connect (motor on empty port C); `/program` example connects every time |

Notes (2026-11-07; the maintainer, reported in conversation; browser, OS, hub, firmware and
controller assumed to be those of the earlier runs):

- The checks were tried after the Xbox check, and no failure was reported. Not reported: check
  3's number, and whether "two sticks (tank)" or "racing" felt better (check 8).
- **Pairing:** the first pairing took several tries, during the Xbox check. Once paired, the next
  Runs connected at once.
- **The maintainer's child** has not built a car yet. Seeing the motors turn showed them that it
  works, and they were happy with that. Their opinion of driving comes once the car exists (no
  date).

Notes (2026-11-08; the maintainer, reported in conversation with two screenshots of the
Blocks page; browser and OS not stated). The hub had been updated from v4.0.1 to v4.1.3 earlier
that day.

- **The controller did not connect** ("tried to connect, not successful"). The program was the
  ready-made group ("use the controller Xbox", then "repeat forever" with "drive with the
  controller: one stick" and "A ↻ and B ↺ runs motors C ↻"). Not reported: the hub light's
  colour, the Monitor's text, and whether the pair button was held. The reason is therefore
  unknown. Pybricks' own source names two likely ones: a controller last used with something
  else must be paired again, and a controller turned on after the search ended (about 42
  seconds then) is not found (ADR 0012, amendment of 2026-11-08).
- **Second try, the same evening, with the blinking and beeps (PR #52)** (a screenshot of the
  Blocks page and a 3-second video): the controller still seemed not to work. What the
  screenshot shows:
  - The program's **"repeat forever" group was not attached**: it lay apart from "use the
    controller Xbox" and was drawn striped (turned off). The program was therefore only "use
    the controller", which connects and ends.
  - The Monitor: one search ended "not found" at 17:43:44 (the "The hub said:" line is cut off
    in the screenshot). Then one run of 2.2 s at 17:44:50, and three runs of about 0.2 s each:
    no "not found" message, and the Controller pane said "The program ended". So the controller
    connected at 17:44:50, and the next runs found it still connected at once.
  - The video shows the hub with no program running (the centre button light off), and the
    controller's Xbox button blinking, so it was not connected at that moment. When it was
    filmed, relative to those runs, is not known.
  - Not reported: whether the hub beeped.
    Next try: attach "repeat forever" under "use the controller" (it snaps in and stops being
    striped). The page now lists blocks that are not attached under "Not running", the Monitor says
    "Looking for the controller..." and "The controller is connected.", and the Controller pane
    says when a program ended right after connecting without reading the controller (ADR 0012,
    decision 17).
- **Third try (20:42, the same evening):** with "repeat forever" attached, the blocks still did
  not connect: no beep, nothing in the Monitor as reported. On `/program`, the example "Xbox
  controller check (no motors)" connected every time: "Connected" 1.6 s after the start, and
  on later runs just running it and turning the controller on was enough. So the hub, the
  controller and the pairing work, and **reconnecting with only the Xbox button works** (the
  maintainer's words: after the first connection, the next times just run and turn the
  controller on).
  - The cause, found from the program the blocks make: the ready-made group's "A ↻ and B ↺
    runs motors C ↻" makes a motor on port C, and the earlier screenshot shows **port C
    empty** (the car has motors on A and B only). Making a motor on an empty port stops the
    program at once with Pybricks' "A sensor or motor is not connected to the specified port"
    (ADR 0012, decision 18), on Setup's first device line, before the blinking and the search.
    The example uses no motors, so it was not affected.
  - The maintainer confirmed it was motor C, and asked that ready-made blocks like this not be
    offered ("makes errors very easy") and for a protection, since a user could hardly find
    this alone. Fixed the same day (ADR 0012, decision 18): the ready-made group only drives;
    the Blocks page checks the ports against what the hub sees and keeps Run off until they
    fit ("Fix the ports before running"); and a run that stops on a missing device is
    explained by port. Checks 16 and 17.
  - Next try: delete "A ↻ and B ↺ runs motors C ↻" (or plug a motor into C), then Run.
- **The maintainer asked** for the hub to show the search (blinking blue, then steady green and
  a beep) and for a controller paired before to connect by itself, as their car program does.
  Both are in the amendment: the blinking, the beeps, a longer search, the hub's reason in the
  Monitor, and words saying that after the first pairing the Xbox button is enough. Checks 2 and
  11 changed, and checks 12 to 15 were added.

## Python editing checks (milestone 8)

These check editing a tab's Python on `/blocks` and turning it back into blocks
([ADR 0014](adr/0014-python-editing-on-blocks-page.md)). All but check 9 need no hub. Any program
works; the steps use the one from the tabs checks (main calls `shapes.square(200)`). Checks 10
to 12 came after the maintainer's first try (suggestions, help and comments), check 13 after the
second (colours).

1. Open the **Python** panel and press **Edit**. The open tab's Python appears in colour. The
   grey parts (imports, ports, devices, `try:` and `finally:`) refuse typing, and the page says
   they are made from the blocks and the devices. Under the editor: "This Python can become
   blocks." Run, Load, Start over and the other tabs wait, and the blocks cannot be moved.
2. Under Main, change `shapes.square(200)` to `shapes.square(300)` and press **Update blocks**. The
   editor closes, the block says 300, and the notice says "Updated the blocks of “main” from its
   Python." Press **Undo** in the notice: 200 is back.
3. Press **Edit** and add a line `robot.straigt(300)` under Main. It is underlined in red, and under
   the editor: "There is no block for robot.straigt(). Did you mean robot.straight()?". **Update
   blocks** changes nothing. Tap the problem: the cursor goes to it. Correct it to
   `robot.straight(300)` and press **Update blocks**: a move block appears.
4. Press **Edit** and delete a `)`: the place is marked "Python cannot read this (syntax error)."
   Press **Cancel**: the blocks and the Python are as before, and the tabs work again.
5. Press **Edit** and add, under Main:

       speed = 3
       for count in range(speed):
           robot.turn(90)

   **Update blocks**: a "set speed to 3" block (and `speed` under Variables), and a repeat block.

6. Press **Edit**. Above Main, in the Functions part, type:

       def wiggle():
           hub.light.on(Color.RED)

   and `wiggle()` under Main. **Update blocks**: a "define wiggle" block below the others, and a
   block that calls it.

7. Open the tab `shapes`, press **Edit**: the panel shows `shapes.py`. Change `robot.turn(90)` to
   `robot.turn(120)` and press **Update blocks**: the turn block says 120°.
8. Try a mistake a beginner makes: `print(speeed)` under Main says there is no variable
   "speeed", with an example of how to set one.
9. With the hub: press **Run** after an update. The program does what the new blocks say.
10. Suggestions: on a new line under Main, type `robot.`. A list opens: straight, turn, brake,
    drive. Beside the chosen one, a help box says what it does, the block it becomes
    ("move forward for … mm") and an example. Press Enter: `robot.straight(200)` appears with
    200 selected, so typing a number replaces it. Ctrl+Space on an empty line lists your
    variables, functions and tabs, and `print`, `wait`, `for`, `if` and more.
11. Help: rest the pointer on `straight` (or `print`, `square`, `Color.RED`). The same help box
    opens.
12. Comments: above a line under Main, type `# go forward a bit`, and at the end of another line
    `# turn here`. **Update blocks**: both are still there, above their lines, and the blocks
    show a comment bubble (right-click a block, Add Comment, does the same from the blocks).
13. Colours: the Python panel, the **Python** view and the editor colour the code as VS Code does
    (purple `import`/`if`/`for`, blue `def`/`True`, orange text, green numbers and comments,
    yellow functions, teal `Color`/`setup`, light blue names, brackets by depth), in the light
    and the dark theme.

### Python editing results

| Date       | Browser    | OS         | Hub    | Firmware | Result                                                                       |
| ---------- | ---------- | ---------- | ------ | -------- | ---------------------------------------------------------------------------- |
| 2026-11-07 | not stated | not stated | (none) | —        | Checks 1 to 9 tried, no failure reported; two requests (notes), now 10 to 12 |

Notes (2026-11-07; the maintainer, reported in conversation): the checks were tried. Two
requests came out of them, both built the same day
([ADR 0014](adr/0014-python-editing-on-blocks-page.md), amendment): suggestions with help, as in
an editor such as VS Code, because a beginner does not know the names (checks 10 and 11); and a
way to leave comments in the Python (check 12). On the second try, checks 10 to 12 worked well,
and the maintainer asked for the colours of VS Code and similar editors, in the editor and in the
read-only Python panel too (check 13).

## AI helper checks (milestone 9)

These check the AI helper on `/blocks` ([ADR 0015](adr/0015-ai-helper.md)) with a real key. No hub
is needed. An adult does checks 1 and 2. A key is never sent to anyone but its provider, so these
are the only checks with a real provider: the automated tests answer with a fake one. Any
program works; the steps use the one from the tabs checks (main calls `shapes.square(200)`).

1. Press **AI helper** at the bottom right. The panel says an adult sets it up first, and nothing
   is sent. Press **Set up (for adults)**, choose **Anthropic (Claude)**, paste a key, and press
   **Check the key and list models**: the dialog says the key was accepted and how many models
   there are, and the **Model** list shows them. Choose one, tick **Turn the AI helper on**, set
   **Questions a day**, and **Save**.
2. Repeat with **DeepSeek** and its key. Leave **Remember the keys** unticked: after closing the
   browser tab and opening `/blocks` again, the panel asks for the key again.
3. Choose **Explain**, leave the prompt empty, and press **Ask the AI**. The answer is marked
   "Answer from an AI", with the provider and the model, and it explains the program in steps,
   naming blocks (for example "move forward for … mm"). Under it: the tokens used, and "1 of N
   questions left today" goes down by one.
4. Type a prompt in Thai, for example `ทำไมหุ่นไม่หยุด อยากให้หยุดหลังวาดสี่เหลี่ยม ช่วยใบ้หน่อย`. The
   checklist ticks its items as you type. The answer comes in Thai (with "Answers in: the
   language of the question").
5. Choose **Review** and press **Ask the AI**. The answer points at lines as **Line N** buttons,
   with hints rather than the fixed code. Press one: the Python panel opens with that line
   marked.
6. Open **What the AI sees**: it shows the fixed instructions, the program with numbered lines,
   and the prompt last. It contains no key.
7. Ask something that is not about the robot, for example about a film. The AI declines kindly
   and suggests a question about the program.
8. Press **Yes** under "Did this help?", then open **Your earlier prompts**: the prompts are
   listed with their answers, and **Use this prompt again** puts one back in the box.
9. With the daily limit reached, **Ask the AI** is greyed out.
10. With a wrong key (type one letter wrong and save), asking says the key was not accepted.

### AI helper results

| Date       | Browser    | OS         | Provider and model                   | Result                                                  |
| ---------- | ---------- | ---------- | ------------------------------------ | ------------------------------------------------------- |
| 2026-11-07 | not stated | not stated | Anthropic (Claude), model not stated | Passed with Claude. DeepSeek (check 2) not reported yet |

Notes (2026-11-07; the maintainer, reported in conversation): "tried, passed with Claude". The
browser, the operating system, the model and which of the ten checks were done one by one were not
stated. DeepSeek is still to be tried.

## Robots checks (milestone 7)

These check the Robots page and a program that uses a robot
([ADR 0016](adr/0016-robots-and-mats.md), step 7a, and its calibration helper) and a robot made
from a LEGO model ([ADR 0017](adr/0017-lego-part-builder.md)). Checks 1 to 6 and 8 need no hub;
checks 7 and 9 need the hub and the robot, and a ruler or a tape measure; check 10 needs the robot
built in BrickLink Studio, and a ruler; check 12 needs the hub and the robot.

1. Open **Robots** in the top bar and press **Make a robot**. Go through the tabs with **Next**
   (the page is tabs with pictures since 2026-12-30). **Body** says "4 to measure" and **Wheels**
   3: measure your robot and type in its width, length and height, how far the middle of the wheel
   is from the back, the wheel diameter (the number on the tyre), the wheel width and the axle
   track (middle of one wheel to the middle of the other). Each picture moves as you go into its
   box, and each number typed takes one from what is left. On **Motors**, choose the drive ports,
   and under **Mounted turned round** which motor is. The drawing on the right looks like your
   robot from above, front up, and from the side.
2. On **More**, with **The hub's own**, the **i** gives the speeds the hub uses by default for these
   motors and wheels (195 mm/s and 167 °/s for 56 mm wheels 112 mm apart). The numbers on the right
   show the size, the circle the robot needs to turn on the spot, and the top speed.
3. Open **Competition rules**. With **WRO 2026 RoboMission, Elementary**, the checks say whether
   the robot fits the 250 mm cube and the start area; move the slider to see the start area at an
   angle. Type the mass on **More** to check the weight. **Where these come from** quotes the rules.
4. On **Sensors**, press **Colour** and say where the sensor is (ahead of the wheels, left or right
   of the middle): its port's letter appears in the drawing at that place. Type a wrong value (an
   axle track of 5): it turns red and says what to type, and its tab gets a red "!".
5. **Save** it as a file on this computer, then **Load** that file: the page opens the same robot
   and does not make a second one.
6. Open **Blocks**. At the end of the tab row, **Robot**: choose yours. In the Python (the
   `setup.py` file when the program has tabs), Config says `# The robot “…” (the Robots page).`,
   with its ports and wheel sizes. Change something on the Robots page and come back:
   **Update** appears beside the choice.
7. With the hub and the robot: a program with "move forward 200 mm", then "turn right 90°". Run
   it and measure. If it drives a different distance, make the wheel diameter
   `diameter × measured / 200` on the Robots page (190 mm with 56 mm wheels gives 53.2) and
   press **Update** on Blocks. Then, if the turn is off, make the axle track
   `track × 90 / measured angle` (80° with 112 mm gives 126). Run again: it should be close.
8. GitHub (with the GitHub set up on Blocks): **Save**, then **Save to GitHub**: the robot goes
   into the same folder as the programs. **Load** lists it under **From GitHub**.
9. The calibration helper (check 7 done for you), with the hub, the robot and a tape measure:
   **Measure on the floor…** on the Robots page. **Connect hub**, then under **1. Drive 1 metre**
   mark the floor at the robot's front, **▶ Run on the robot**, and type how far it drove (and,
   if you like, how far to the side it ended). Under **2. Turn 10 times**, line it up with an
   edge, run it, count the turns, and say where it stopped (before or past the way it started,
   by how many degrees: make the picture look like the robot). **Use these numbers**: the wheel
   diameter and the axle track change on the page. Run both again: it should now drive about
   1000 mm and end pointing about the way it started. Note the numbers before and after.
10. A robot from a LEGO model, with the real robot built as in Studio and a ruler. In BrickLink
    Studio, open the robot and choose **File → Export As → LDraw** (`.ldr`, or `.mpd` when it
    has submodels). On the Robots page, choose (or make) a robot, then **Make from a LEGO
    model…** and choose that file. Check, against the real robot: the model in 3D (drag to turn
    it) and the pictures from above and from the side look like it, the arrow pointing to its
    front; **The front is up** (else **Turn the front round**); the wheels'
    diameter and the axle track; the width, length and height against a ruler; each sensor's
    place (mm ahead or behind, left or right of the middle) and the way it looks; which drive
    motor is "turned round" (the one whose shaft points to the robot's left). Give each motor and
    sensor its real port, **Use these numbers**, then run check 7 or 9: it should drive and turn
    as the program says. Note the numbers MatPilot gave and what the ruler said, and anything in
    the yellow notes. Also try the Studio `.io` file itself: it should say how to export it.
    Since 2026-12-01 MatPilot reads Studio's names for the hub, the wheels, the battery and the
    sensors ([ADR 0017](adr/0017-lego-part-builder.md#studios-names-for-parts-read-2026-12-01)):
    no note should say a SPIKE part is unknown, and check each sensor's place with the ruler.
11. How to measure (added 2026-11-08, needs no hub): press the **i** of the tab **Body**: pictures
    from above and from the side, and the steps. Press the **i** of the tab **Wheels**: the caliper
    on the wheel, the axle track as (A + B) ÷ 2, and how to read a vernier (56 + 0.4 = 56.4 mm).
    Ask a child to measure the robot with only that help, and note what was unclear.
12. The robot a program is for (added 2026-12-18, after the claw robot drove backward; ADR 0016,
    amendment of 2026-12-18), with the hub and a robot whose wheels are not left A, right B (the
    claw robot: left B, right A). On the Robots page, open that robot. Open **Blocks** and press
    **Start over**: **Robot** shows it, and beside it "Wheels: left B, right A · from the robot".
    Choose **No robot**: the ports turn yellow ("MatPilot's default") and a note above the blocks
    offers the robot. Connect the hub and press **Run**: a question asks which robot the program
    is for, and the hub does nothing until you answer. Choose the robot: "move ↑ for 3 rotations"
    drives forward. Then load a program file saved with No robot: it opens with No robot.
    Note the browser, and whether anything moved before you answered. Since 2026-12-19 (ADR
    0016, amendment of 2026-12-19), with the robot chosen: add “colour sensor … sees red” from
    Sensors, in a “wait until” from Control under “when the program starts”, then “beep”: the
    colour block takes the port of the robot's left colour sensor (F on the maintainer's claw
    robot, its right one being E). Run it and hold a red brick under the robot's left sensor: it
    beeps. “line up on the line” from Movement takes the left sensor as its left port and the
    right one as its right port. Since 2026-12-19 too (ADR 0016, amendment "move the blocks to
    another robot's ports"): on the Robots page, move the claw robot's left colour sensor to
    another port (also its cable on the real robot) and come back to Blocks: press **Update**
    beside the robot, and beside the ports "Move these blocks to …'s ports?" shows "F → …".
    Press **Move**: the colour block shows the new port, and the red brick test beeps again. One
    **Undo** puts it back on F; **Not now** keeps it there. And (ADR 0016, amendment "new motor
    blocks take the robot's ports"): with the claw robot chosen, add “motor … run for 1 rotation”
    from Motors under “when the program starts”: it takes the claw's port (D on the maintainer's
    claw robot), never a wheel's. Run it: the claw moves and the wheels stay still. ⊕ on that
    block adds a free port (C), not A or B. And (ADR 0016, amendment "the port picker names the
    robot's devices"): tap the colour block's port: beside F the hub drawing says "left colour
    sensor", beside E "right colour sensor", beside B and A "left wheel" and "right wheel", beside
    D the claw's motor; with the hub connected, what the hub sees is under each name. Check that
    each name is the device really plugged in there.

## Mats checks (milestone 7)

These check the Mats page ([ADR 0016](adr/0016-robots-and-mats.md), step 7b) with your own mat. No
hub is needed. Have the competition's printing PDF for the mat (for WRO 2026, the Elementary game
mat's printing file from the WRO website) and a robot made on the Robots page.

1. Open **Mats** and press **Add a mat**. Choose the PDF. The dialog says its real size and where
   it came from; for the WRO 2026 Elementary mat, 2362 × 1143 mm from the trim box. Choose
   **WRO 2026 RoboMission, Elementary** under **Competition rules** and press **Add the mat**. The mat appears in a
   few seconds, looking like the printed one, with a 100 mm grid over it.
2. Move the pointer over the mat: the corner shows x and y in mm, 0, 0 being the bottom-left
   corner. Zoom with the wheel (two fingers on a phone), drag to look around, **Fit** to see it
   all.
3. Choose **Area** and drag a rectangle over the start area printed on the mat: it is drawn and
   listed as "Start", in the colour the mat has there. Press its picture in the list: its size shows
   (WRO's is about 250 × 250 mm), with the five kinds and the colours to choose.
4. Under **Robot**, choose your robot: it appears in the start area, facing right. The checks say
   "On the mat ✓" and "Wholly inside “Start” ✓". Drag it out of the start area: the second check
   turns ✗. **Put it in the start area** brings it back.
5. Drag the round handle in front of the robot to turn it. Press **Its place in numbers** and type
   45 in **Facing**: a robot near the 250 mm limit no longer fits the start area.
6. Choose **Ruler** and drag between two marks on the mat whose distance you know (the rules or a
   tape measure on the printed mat): the distance shows in mm.
7. Reload the page: the mat, the area and the robot are still there. **Save**, then **Save to
   this computer**; **Load**, then **Choose a file…** with it: a second copy of the mat opens.
8. GitHub (with the GitHub set up on Blocks): **Save**, then **Save to GitHub**. The dialog names
   the same repository and folder as on Blocks, without asking for anything again; if the
   repository is public it asks for a tick first. The full WRO mat (about 13 MB) appears in the
   folder on github.com. **Load** lists it under **From GitHub**: open it, and a copy of the mat
   opens.

## Running a program on a mat (milestone 7)

These check steps 7c and 7d, how sure a run is, and a path drawn on the mat
([ADR 0016](adr/0016-robots-and-mats.md)). No hub is needed for 1 to 4, 6, 8 and 9; 5, 7, 10 and
11 compare with the real robot.

1. On **Blocks**, make a short program: move forward 300 mm, turn right 90°, move forward
   200 mm. Choose your robot in **Robot**.
2. Open **Mats**, place the robot (facing right, 0°). On the **Run** tab the program is the one
   "From the Blocks page". Press **▶ Run on the mat**: in a moment the page says how
   long it took, draws the path in red, and plays it back; the robot ends 300 mm right and 200 mm
   down from where it started, facing down (−90°).
3. Drag the slider under the mat: the robot stands where it was at that moment. Try 4×.
4. Add `print` blocks: what they print shows under the run, with the time. Make a program that
   drives forever: it stops at 120 s (WRO's 2 minutes), and the motors stop.
5. Run the same program on the real robot on the real mat, from the same start. Compare where it
   ends with the simulation. A big difference usually means the wheel size or the axle track on
   the Robots page is off: the Robots checks show how to measure them.

Checks 6 to 9 are step 7d (sensors read the mat). The robot needs its colour sensor on the Robots
page, looking down, at the port the program uses.

6. On **Blocks**, make: start moving forward; wait until the colour sensor's reflection is below
   30; stop; print the distance driven. On a mat with a black line ahead of the robot, Run on the
   mat: it stops on the line, and the printed distance is about the line's distance from the
   sensor.
7. Print the colour the sensor sees over a red, a green, a blue and a white part of the mat: the
   page should say the same colours as the real robot over the same places. Reflection numbers
   will differ from the real sensor (the page guesses them from the picture): note both.
8. Draw an area, press its picture in the list and make it a **Solid object**. With a distance sensor looking forward, print its
   distance with the robot facing the object: the distance from the sensor to the object, in mm.
   Drive into it: the result says "Ran into …" (the robot drives through; it does not stop).
9. Change the program's colour sensor to a port where the robot has none: the result names the
   missing sensor, and the sensor reads nothing.
10. How sure is it: give the robot its drift on the Robots page (**Measure on the floor** finds
    the drift per metre; type the drift per 90° turn). Run on the mat: **How sure is it?** says
    how close 9 in 10 runs end, and how often the robot ends in each target. Run the real robot
    from the same start five times and mark where it ends each time: most marks should fall
    inside the circle drawn on the mat.
11. A path: on **Mats**, place the robot, open the **Path** tab, and click three or four points
    towards a mission. The panel lists the moves. **Run it on the mat**: the robot ends on the last
    point. **Send to Blocks**, open **Blocks**: **Add at the end of main** puts the moves at the
    end of the program (Undo in the notice takes them back). Run the program on the real robot
    from the same start and compare where it ends.
12. A path into a tab (added 2026-11-08): on **Blocks**, open a tab other than main (or make
    one with +), then send a path from **Mats** again. The button says **Add at the end of** and
    the tab's name. In an empty tab the moves become a new block of your own, “path”, and the
    notice says to use it from main (Functions › path); in a tab with a “define” block they go
    at the end of its last one. Call it from main and Run: the robot drives the path.
13. More moves and pictures (added 2026-11-10): on the **Path** tab, tap two points, then choose
    **Backward** under "Tap on the mat, and the robot goes" (on a phone, **Back up to** in the bar over
    the mat) and tap a third: the robot turns its back to it and the mat shows that part in orange. Add a **Turn**: drag the round handle around the robot (a
    faint robot turns, and the angle shows on the mat), or tap a ready-made turn. Add a
    **Forward** and pull its handle past the robot's nose; add a **Wait** (− / +) and a **Speed**
    (the lever). Press a move in the list and change its number to an exact value. **Run it on the mat**: it ends
    where the faint robot shows, slower after a lower speed. **Send to Blocks** and add it: the
    blocks are "move backward … mm", "turn", "wait … seconds" and "set movement speed". Run them
    on the real robot from the same start and compare where it ends; reload the Mats page: the
    path is still there.

## Finding the robot's place again (milestone 14)

Checks 1 to 17 check ADR 0021 on the real mat ([ADR 0021](adr/0021-find-the-place-on-the-mat.md)).
➡️ The real-world checks added since keep this one numbering, from check 18 on: physics, the
example robot, Learn, Tasks, the navigator, Debug, the ports from the hub and the projects, each
group under its own heading below. Steps
14b (lines on the mat and **To a line**), 14d (**Follow line**), 14a (the walls and **Wall**),
14c (**Line up**) and 14e (**How sure**) are built. For checks 1 to 8, 13 and 14 the robot needs colour sensors
looking down, set on the Robots page at their real places. Checks 3 to 5, 7, 8, 11, 12, 14 and 15
need the hub.

1. On **Mats**, Mat tab, press **Lines on this mat**, then **+ Pick a line**, and tap the mat's
   black line near its edge. A row "Black line" appears with two swatches (the line and the mat
   beside it), "estimate", and two readings, about 10 % and 90 % or more. Tap a yellow or light
   line, if the mat has one: the row warns that the sensor may not tell it from the mat.
2. On the **Path** tab, place the robot facing the line, press **To a line**: the mat shows where it stops, with the sensor on the line's edge, and the move has a green ✓ on its
   picture in the list; press it, and it says "✓ resets" (so do the moves of the checks below). Tap a point after
   it: its turn and drive start from the stop. Turn the robot away from the line: the move says
   the sensor reaches the mat's edge. Start inside a start area with a coloured border: the move
   says the sensor stops on something that is not the chosen line.
3. Put the real robot on the real mat and press **Measure on the real mat**. Connect the hub,
   read with the sensor over the line, then over the mat, and press **Use these readings**. The
   row says "measured", with the robot, the port and the date. Note the estimate and the
   measured readings.
4. **Send to Blocks**, add it, and Run on the hub from the same start, five times: the robot
   stops with its sensor on the line's edge each time. Mark where the axle stops; the marks
   should be within a few millimetres of each other, even from starts a few centimetres apart.
5. On a floor with no line for 2 m, run the move again: the robot stops after 1.5 m, beeps,
   and prints "Nothing found within 1500 mm: stopped." (Do not lift the robot to try this: a
   sensor in the air reads dark, as if it saw the line.)

Checks 6 to 8 are step 14d, **Follow line** (built 2026-11-30).

6. On the Path tab, put the robot with its colour sensor on the black line's edge, press
   **Follow line**, choose that edge (left or right, seen the way the robot drives) and a
   distance: the mat draws the curve along the edge, and the move says "✓ resets". Choose the
   other edge: the move says the robot loses the line, or turns round.
7. **Send to Blocks**, add, and Run on the hub: the robot follows the black line's edge for the
   distance without wobbling off it. Try 500 mm. If it wobbles, lower `FOLLOW_SPEED_MM_S` in the
   program's Config (the steering follows the speed); note the speed that works.
8. With two colour sensors looking down: **Follow line** until the second sensor sees a crossing
   line. On the hub the robot stops with that sensor on the crossing line; it beeps and prints
   "No crossing line within 1500 mm: stopped." if there is none.

Checks 9 to 12 are step 14a, the walls and **Wall** (built 2026-11-30).

9. On the Path tab, turn the robot about 10° and press **Wall**: the move drives backward to
   40 mm from the wall its back meets, pushes for 1 s, and says "✓ resets" with the wall's
   name. Turn it 45°: the move says it may slide along the wall. Add a **Turn** right after it:
   the move says the robot turns into the wall; put a **Forward** of 120 mm before the turn and
   the note goes.
10. **Run it on the mat**: the robot backs to the wall and turns flat against it, and the run
    says it met the wall. On the Mat tab, turn off **Walls round the mat**: Wall is greyed out,
    and a run drives through the edge.
11. **Send to Blocks**, add, and Run on the hub from five starts a few centimetres and up to
    about 20° apart. After each, measure the distance from the wall to the axle and the robot's
    angle against the wall: both should be the same each time, within a few millimetres and
    about a degree. Note how the robot's back meets the wall (a flat back or a bumper squares
    best).
12. If the robot does not lie flat, raise `WALL_PUSH` (in the program's Config) or push for
    longer, and note what works.

Checks 13 and 14 are step 14c, **Line up** (built 2026-11-30). The robot needs two colour
sensors looking down, one on each side.

13. On the Path tab, place the robot 10 to 20 cm from the black line, facing it about 15° off
    square, and press **Line up**: the move ends square to the line ("✓ resets … facing …").
    Swap the two ports: the move says to swap them. With one sensor on the Robots page, Line up
    is greyed out with the reason.
14. **Send to Blocks**, add, and Run on the hub from five slanted starts: the robot ends square
    to the line each time, both sensors on its edge. Measure its angle against the line. If it
    rocks back and forth, lower `LINE_UP_GAIN` in Config; if it is slow, raise `LINE_UP_SPEED`;
    note what works. Note the sensors' spacing too: with them 32 mm apart the page's simulation
    ends within about 2.5° (ADR 0021, "The sensors' spacing, chosen"); is the real robot
    squarer?

Check 15 is step 14e, **How sure** on the Path tab (built 2026-11-30). The robot needs its drift
on the Robots page.

15. Make a path of about 2 m with a turn or two. Press its last move and note "9 in 10 within …
    mm"; press **How sure** under the list and note the With / Without numbers. Add a **To a line**, **Line up** or **Wall**
    in the middle: the number after it drops, and With is smaller than Without. Run the path on
    the hub five times from the same start and mark where it ends: most marks should be inside
    the end's circle. If they are not, the resets' own errors (a choice until measured, ADR 0021
    section 4) or the drift are off: note how far.

Checks 16 and 17 are the two-sensor follower (ADR 0021, amendment of 2026-11-30). Mount the two
colour sensors about 30 to 35 mm apart, centre to centre, about 60 mm ahead of the wheels, and
set them on the Robots page.

16. On the Path tab, **Follow line** starts as "two sensors, the line between". With the line
    between the sensors it says "✓ resets on the line's middle"; with the sensors set more than
    40 mm apart on the Robots page it notes the spacing. Pick the line on the Mat tab first, so
    the page knows its width.
17. **Send to Blocks** and Run on the hub: follow the black line for 500 mm with one sensor on
    an edge, then with two sensors, at the same speed. Watch or film the robot from above: the
    two-sensor robot should wobble less and ride on the line's middle. Then try "until both see
    a crossing line" towards a junction: it should stop at the junction. Note the speeds that
    work.

### Checks 18 to 27: physics, moving parts and the example robot (milestones 10 and 13)

Checks 18 to 21 are physics on the mat and its blocks (ADR 0020, step 13a). Weigh the object on
a kitchen scale first, and type its weight on the Mat tab.

18. On the Mats page, draw a box where the robot will meet it, make it a solid object with its
    weight, and Run a path that drives into it. Note how long the page takes from Run to the end
    the first time (it downloads the physics engine) and the second time, and the computer. Then
    run the same path on the real mat with the real box: compare where the box ends and whether
    it turns.
19. Back the robot into the wall with `drive()` until `stalled()`, on the page and on the hub:
    the toolbox's “start moving backward”, “wait until the robot is stuck”, “stop moving” make it.
    Start once square to the wall and once turned about 10°. Note the time until it stalls and
    the heading it ends at. The page lets the wall turn the robot flat; on the hub the drive
    base's heading control holds the heading, so a robot that comes turned may stop before it
    lies flat (then “square up on the wall” after it helps).
20. On the hub, a program that drives `straight()` into a wall for more than it can go, then
    prints: the page says the program keeps waiting there (the firmware's rule, not yet seen on
    the hub). Does the hub wait too, or move on?
21. On the hub, with a claw or an arm on a motor port: “motor … run ↻ until it stalls, strength
    40 %”, then a “print”. Does the motor stop when the claw closes on an object (or the arm
    reaches its end), hold there, and the program go on to the print? Try strength 20 and 80:
    does the grip change? Then “motor … start ↻” and “wait until motor … is stalled”: does the
    wait end when the claw is closed? These blocks follow the firmware (cited in
    `src/lib/blocks/pybricks.ts`) and are not yet seen on the hub.

Check 22 is moving parts and a claw (ADR 0020, steps 13c and 13d).

22. Build a claw in Studio with each finger a submodel whose origin is on its axle (straight
    beams, not L-shaped ones, each finger held to its axle by an axle hole: an axle turns inside a
    round hole), set its moving parts on the Robots page, and put a block of known
    weight between the fingers on a mat. With "motor … run … until it stalls", note the angle
    where the motor stops, on the page and on the hub, and whether the real claw holds the block
    while the robot turns and drives.

Check 23 is a robot's weight from its parts (ADR 0020, D6 as amended on 2026-12-01).

23. Weigh the robot on a kitchen scale, then open its LEGO model on the Robots page: compare the
    weight under "What MatPilot found" with the scale's. Weigh the hub with its battery, a large
    motor, a medium motor and a colour sensor on their own too, and note each next to the
    figure in `src/lib/ldraw/weights.ts`.

Check 24 is the example robot in BrickLink Studio (ADR 0017, Studio's names, 2026-12-01).

24. Open `src/lib/ldraw/fixtures/claw-bot.ldr` in Studio: every part is drawn, the colour
    sensors too, with no red "?" boxes (Studio's sign for a part it cannot find), and no part has
    a yellow "!" (most likely Studio's Color Validator; 2026-12-01 second try: on every part in
    colour 16 or white). If one still has it, note the part and what the Color Validator tab says. Then, in a new Studio model, place a SPIKE hub with its
    battery, a 56 mm and an 88 mm wheel, a medium motor, and a colour, a distance and a force
    sensor from Studio's own parts; export it as LDraw and open it on the Robots page: no note
    says a part is unknown, every part is drawn in 3D, and each sensor is where Studio shows it.
    Third try, 2026-12-01: the example opened. Its claw was then rebuilt to work as built (check
    25), so open the new file once more. ➡️ Fourth try, the same evening: no "?" and no "!"
    (Robots results below).

Check 25 is the example's claw as a build (ADR 0020, the example claw rebuilt, 2026-12-01).

25. Build the claw of `src/lib/ldraw/fixtures/claw-bot.ldr` on a medium motor, from Studio's
    steps or from the parts in ADR 0020. Turn the motor's hub by hand: both fingers turn
    together, in opposite directions, and close on a 32 mm block; nothing slides along its axle.
    Note any part your set does not have. ➡️ Since 2026-12-01 the whole robot is pinned and the
    file has build steps: build all of it from Studio's Instruction Maker, and note any part that
    does not fit where the steps put it. ➡️ Built 2026-12-03 (Robots results below): it went
    together, but stood on its colour sensors with its ball caster in the air. Since then the
    drive motors and wheels sit 4 studs further forward (ADR 0020, the example robot balanced):
    move them (each motor's two pins into the 2nd and 6th holes on top of the frame's side rim,
    counting from the front; they were in the 4th and the 8th, the last). The motors' front ends
    then nearly touch the colour sensors' backs: note it if they push the sensors. Then check that
    it stands on its wheels and ball caster with both colour sensors clear of the floor, and stays
    so when it stops after driving forward or backward. ➡️ Since the same day (later) the file is
    the sturdier 80-part robot (ADR 0020, the example robot made sturdy): the hub sits one beam
    higher, on two 13-hole beams along the frame's front and an 11-hole beam across its back, and
    is pinned in two rows; the claw motor is also pinned from its back into the hub and from its
    top through an L-shaped beam; each finger's axle turns in two places, with its gear between
    two fixed faces. Rebuild the front and the hub from the steps, then check: press on the hub's
    front and on the claw: nothing rocks; drive it back and forth for a minute, then look at the
    finger axles: neither has crept down, and the gears still mesh. ➡️ Built from the printed
    guide on 2026-12-17: each beam under the gears hung on one long pin and swung, so the axles
    spread and the gears slipped; and its fingers' parts and three of its long pins are not in
    the SPIKE Prime set. Since then (ADR 0020, the example robot from the SPIKE Prime set) the
    file is built from that set's parts in its colours, but for the two 16-tooth gears: each
    finger is a 2-hole beam and an L-shaped beam joined by a pin, each claw axle turns in a 5-hole
    beam on two long pins under the gears, and the two are tied by a 3-hole beam across. Rebuild
    the claw from the new guide, then check: squeeze the fingers together by hand and push them
    apart: the gears stay in mesh; and every pin goes in where and when the guide shows it.

Check 26 is the Robots page's axle check (ADR 0020, built 2026-12-01).

26. In Studio, swap one finger's thin 4-hole liftarm of the example for a 3-hole beam, export the
    model as LDraw, and open it on the Robots page with both fingers on motor E. Under Moving
    parts, the note should name the beam ("sits on its axle by a round hole"). The example as it
    is should say "Checked by the holes in its parts". ➡️ Since 2026-12-17 the finger has no thin
    liftarm: swap its 2-hole beam (the one with the axle hole) for a 3-hole beam instead.

Check 27 is the Robots page's balance note (ADR 0020, built 2026-12-03).

27. Open `src/lib/ldraw/fixtures/claw-bot.ldr` on the Robots page. Under What MatPilot found,
    **Balance** should say that its weight is 20 mm behind the wheels' axle, that it stands on
    its wheels and the ball caster, and that only stopping faster than 3837 mm/s² tips it
    forward (4148 mm/s² until the robot was made sturdy on 2026-12-03; 3982 mm/s² until it was
    rebuilt from the SPIKE Prime set's parts on 2026-12-17: 21 mm behind). Then open `claw-bot-tipped.ldr` (the robot as first built): it should say
    **Balance: check it.**, and that every stop tips it forward. With the robot rebuilt as in
    check 25, compare: does it stand, and does it stay on its ball caster when a straight move
    stops? And on the robot as first built (if it is still to hand), how high are the fingers'
    bottoms above the floor while it stands level? The file says 8 mm; the photos suggest more.
    Since 2026-12-18 three lines follow the sentence (ADR 0020, "Tipping with a load"): stopping
    (3837 mm/s², 5.2 times), starting forward (10879 mm/s² tips it backward over the ball caster,
    14.8 times) and turning (at 195 mm/s and 167°/s it pushes its weight at 605 mm/s², and
    7241 mm/s² would tip it over to the right, 11.9 times as much). Switch the site to Thai: is the
    whole note Thai, and does it read well?

### Checks 28 to 33: Learn, and Stop while a program is sent (milestones 15 and 3)

Check 28 is the Learn course (ADR 0022, unit 1 built 2026-12-03); check 31 is making your own
level (ADR 0023).

28. Open `/learn` on a phone and on a computer, and play every level (83 on 2026-12-04: units 1 to 10,
    and the guides 0-1 to 0-3 with the real set), or have the child play them. For each: is the story clear, are the blocks enough, does the result say what
    went wrong in a way a child can act on, and does the 3D view show the run well? Note any level
    that is too easy, too hard, or confusing, and anything that does not work on the phone. With
    the real claw robot: does a parcel the claw's back touches slide away as far as on the page
    (about 4 cm)? Unit 8's levels play a recorded controller: press **🤖 On the real robot** on a
    passed level, then **Open it** on the Blocks page, connect the hub and press Run, and drive
    it with the real Xbox controller the way the recording does. Does the robot
    move as it did on the page (about 195 mm/s at full stick, a quarter turn in about half a
    second), and do A and B (or RB and LB) close and open the claw? For a level with colours or
    lines, open **🧰 Set it up for real**: is the list enough to lay the mat out, and does the
    downloaded picture print at its real size (measure a 200 mm house)?
29. On the hub, with the claw robot: “set motor E position to 0”, “motor E run until it stalls”
    on something between the fingers, then “motor E go to position 0 °” (added 2026-12-03). Does
    the claw open back to where it was at the start, every time, however hard it closed? Then
    play Learn level 7-5 (three parcels) on the real mat with **🤖 On the real robot**.
30. On a computer, with the Xbox controller plugged in by USB (or paired with the computer, not
    the hub): open level 8-1 and press **🎮 Record my own drive**, then a button on the
    controller. Does the count start, does the preview's triangle follow the left stick (up
    goes forward, left turns left), and does Menu (☰) finish? Then Run: does the robot drive as
    you did? Which browser and OS? A page sees a controller only after one of its buttons is
    pressed (the Gamepad API's rule: https://www.w3.org/TR/gamepad/#dfn-gamepad-user-gesture).
31. Make your own level (ADR 0023, added 2026-12-04). On a computer, under **Your levels** on
    `/learn`, press **➕ Make a level**, put a zone and a block on the mat, add a goal, and press
    **▶ Try it**: pass it. Then **Save…** to the team's real GitHub repository. On another
    computer or browser (or after deleting it here), **Load a level…** from GitHub: does it open
    with the same mat, goals and blocks, and does it say it was solved by its maker? Play it
    there. Then **Save…** it to the computer, and **Load a level…** that file on a phone. Is the
    maker usable on a phone, and on a tablet with a finger (dragging pieces and the robot's blue
    dot)? Which browsers and OS?
    Added the same day (ADR 0023 D11–D13): give a level **+ Another version of the mat** with a
    card or a block moved, and a **Predict** level with a question. Do both prove in ▶ Try it, and
    play on another computer? When a proved level is loaded, does the notice say its maker's
    solution was run here and passed, and how long did loading take?
    Added later the same day (ADR 0023 D14–D16): a level with the controller blocks, its
    recording made in ▶ Try it with an Xbox controller plugged into the computer (🎮 Record my
    own drive, then Use this recording for the level); a level with a block of your own; and a
    guide (With the real robot) with a link. Does the recording play back to a player's program
    on another computer, and does the guide's link open the page?
32. Stop while a program is sent (ADR 0007, added 2026-12-04 after a safety review). On the
    Blocks page, with the hub connected (Bluetooth, then USB), make a long program (a program
    with many blocks takes longer to send), press **Run**, and press **Stop** while it says
    "Sending to the hub…". The program must not start: nothing moves, and the log says "Stopped
    before the program started." Then press Run again: does it run as usual? Which hub firmware,
    browser and OS? Then a second press of Stop (added 2026-12-22): with a program that drives the
    robot, wheels off the table, press **Stop** twice quickly, as if in a hurry. The robot must stay
    stopped, with Run off for about a second. Then press it on and on for three seconds: still
    stopped, and Run comes back about a second after the last press. Try it on the Blocks page and on Program and Monitor,
    and with Debug too.
33. The parking sensor (Learn unit 12, ADR 0022, added 2026-12-05). Build the last step of
    `claw-bot-parking.ldr` onto the claw robot (12-6 lists it: a 9-hole beam on two pins in the
    ball caster's outer holes, the distance sensor on two pins in the beam's second holes,
    looking back, its cable in F). Does it hold firmly, and does the robot still stand on its
    wheels and ball? On 12-1's page, take the program to the robot (🤖 On the real robot), put the
    robot in front of a wall facing away from it, and run it from three places: how far from the
    wall does the sensor stop each time (the screen says about 100 mm)?

### Checks 34 to 39: Tasks on the hub (milestone 4)

Checks 34 to 37 are "at the same time" on the hub (ADR 0025 D6, built 2026-12-07); they need one
SPIKE Prime hub. Checks with two real robots wait for a second Pybricks hub (ADR 0026, step 16f).

34. Two things at once. On the Blocks page, with the claw robot: “at the same time, wait for
    all: do move forward 300 mm, and motor E run for 90 degrees”, then “turn right 90°”. Do the
    drive and the claw move together, and does the turn start only when both are done? Press
    **Python**: does it show `async def main()`, `await multitask(part_1(), part_2())` and
    `run_task(main())`? Run it again and press **Stop** in the middle: does everything stop?
35. Until the first one finishes. “at the same time, until the first one finishes: do move forward
    500 mm, and repeat forever: set button light to green, wait 0.2 seconds, turn off the button
    light, wait 0.2 seconds”, then “print done”. Does the light blink while the robot drives,
    stop when the drive ends, and does the Monitor say “done”?
36. One motor in two places. “at the same time, wait for all: do motor E run until it stalls,
    and wait 0.2 seconds, motor E run for 40 degrees” (the claw, with nothing between the
    fingers). Does the page show the block's note under **Good to know** (“Motor E is used in two
    places at the same time …”; until 2026-12-21 “Motor E is in two places …”)? On the hub, does
    the claw stop closing and open, as on the mat (the later command takes over)?
37. Learn unit 14 on the real robot. Play 14-1 Drive and open on the page, press **🤖 On the real
    robot**, and run it on the real mat: does the claw open while the robot drives, and does it
    carry the parcel into the Blue house in about the time the page says (5.7 s)?

Checks 38 and 39 are the "when" block on the hub (ADR 0025 D1 C, step 15c, built 2026-12-07);
they need one SPIKE Prime hub.

38. When a button is pressed. On the Blocks page: “when the program starts: repeat forever”
    (empty), and beside it, from Control, “when hub button left is pressed: play beep”. Run it and
    press the left button five times: one beep each time? Hold it down: still one beep? Press
    **Python**: does it show `async def when_1():` and
    `run_task(multitask(main(), when_1(), race=True))`? Does **Stop** (or the hub's centre
    button) end it?
39. When the colour sensor sees red. The same, with “when colour sensor D sees red: play beep”
    from Conditions (the port of the robot's colour sensor). Slide a red brick or red paper under
    the sensor and away again, three times: one beep each time, even when it stays under the
    sensor for a while?

### Checks 40 to 42: the navigator (milestone 17)

Checks 40 to 42 are the navigator on the hub (ADR 0027 step 17e, its blocks built 2026-12-09);
they need one SPIKE Prime hub and the claw robot, with its colour sensors looking down. Set the
Blocks page's robot to the claw robot, so the navigator knows where its sensors are.

40. The gyro's heading. On the Blocks page: “keep track of where I am: start at x 0 y 0 facing 0”,
    then “repeat 4 times: move forward 300 mm, turn left 90°”. The robot drives a square and ends
    where it started: how far from its start mark, in mm, and how many degrees turned from where it
    faced (a ruler and a protractor, or the square's corner on a grid)? And the same with “turn
    right 90°”. Each `@nav` line in the Monitor ends with the facing: does it go 0, 90, 180, 270
    and back to 0 (or 359)?
41. A line crossed at speed. Lay a strip of black electrical tape (about 20 mm wide) across the
    table, 600 mm in front of the robot's wheels. “keep track of where I am: start at x 0 y 0
    facing 0”, “a line at x = 600 mm” (the tape's middle), “move forward 900 mm”. Put the robot
    down 30 mm further back than its mark and run it: is there an `@nav fix x 600 …` line in the
    Monitor for each colour sensor, putting x about 30 mm right? Without the line block, the last
    `@nav` line says it is 30 mm further than the tape says?
42. “drive to” on the real robot. On a mat or table with a grid (or measured marks), start at its
    bottom left corner facing right, “keep track of where I am: start at x 100 y 100 facing 0”,
    then “drive to x 700 y 400”, then “drive to x 100 y 100”. How far from each place, in mm, does
    the robot stop? Then put the claw robot on WRO's table (or a mat with black lines 20 mm wide)
    and add a “a line at” for each line it crosses: are the stops closer?

### Check 43: carrying a load (milestone 13)

Check 43 is carrying a load (ADR 0020, "Tipping with a load", built 2026-12-18). It needs the
claw robot built as `claw-bot.ldr`, a weight of about 120 g that can be taped to it (a phone's
spare battery, a few coins in a bag: weigh it), and a straight program from the Blocks page
("move forward 400 mm").

43. On the Robots page, open `claw-bot.ldr` and type under **With a load**: the weight you
    weighed, 60 mm ahead of the wheels' axle, its middle 80 mm above the floor. With 120 g,
    **Balance: check it.** should say that every stop tips it forward (696 mm/s² against 733);
    with its middle 30 mm up, that a stop does not tip it, but less than twice as much would
    (844 mm/s²). Then tape the weight to the real robot at each height (its middle as typed, on
    the robot's middle line) and run the program five times each: does the back lift (the ball
    caster leaves the floor) when it stops? How far from the mark does it end? Note anything that
    touches the floor in front when it tips, and the weight's real place if it differs.

### Checks 44 to 55: Debug on the real hub (milestone 23)

Checks 44 to 55 are Debug on the real hub ([ADR 0036](adr/0036-debug-on-the-real-hub.md), built
2026-12-18; the maintainer tried Debug with their robot on 2026-12-19 and confirmed its design,
**but no check below is recorded one by one yet**). They need one SPIKE Prime hub on Pybricks v4.1.3 and the claw
robot (its colour sensor and distance sensor plugged in), on the Blocks page with the claw robot
chosen. Run them over Bluetooth, then checks 44, 45, 47 and 48 again over USB. Note the browser and
OS, and anything the bar says that is not what happened.

44. Debug starts paused. “move forward 200 mm”, “turn right 90°”, “print hello”. Connect, press
    **Debug** (beside Run). Within about a second the bar under the port bar says “Paused before:
    when the program starts”, that block glows amber, and nothing moves. Does the Monitor say
    “Program started.” and show no `@stp` lines?
45. Next. Press **Next**: the bar says “Paused before: move forward for 200 mm” and that block
    glows; still nothing moves. Next: the robot drives 200 mm and stops, and the bar says “Paused
    before: turn …”. Next again: it turns, then pauses before “print”. Next: “hello” in the
    Monitor, then “The program ended.” Did each block run only after Next, and did the right block
    glow each time?
46. Motors while paused. “motor E run until it stalls” (the claw closes on something), then “move
    forward 100 mm”. Debug, Next twice: the claw closes and the robot pauses before the move. Is the claw
    still closed and gripping (it holds; it should not open), and do the wheels resist being turned
    by hand? Then “start moving forward”, “wait 2 seconds”, “stop moving”: Debug, Next twice (the
    second runs “start moving”): the robot starts and stops at once, and the bar says the robot was moving, so it
    stopped for the pause. Next: does it stand still for the 2 seconds (as the bar says it will)?
    Then Debug again and press **Continue** at the first pause: does it drive for 2 seconds?
47. The hub's right button. Paused, press the hub's right arrow button and let go: does the program
    go on one block and pause again, the bar following? Hold it down: still only one block? The
    left button does nothing while paused; the centre button stops the program, and the bar says
    so.
48. Stop. Press **Stop** on the bar while paused: does the program stop at once, and the claw let go
    (the program's own end stops every motor)? Debug again, **Continue**, and Stop while it drives:
    does it stop at once?
49. Watch it run. “repeat 10 times: move forward 50 mm, change count by 1” (a variable). Debug, then
    **Continue**: the robot runs the loop, the block it is on glows sky blue, “×n” counts rise on the
    blocks, and count grows in the values. Press **Pause**: does it pause before the next block
    (within one block's time), amber again?
50. Sensor values. “repeat forever: if colour sensor D sees black: beep”, with the distance sensor
    plugged in too. Debug; at each pause hold black, then white paper under the colour sensor and a
    hand in front of the distance sensor. Do the values say “Colour sensor D: light … %”, its colour,
    and “Distance sensor …: … mm”, changed at each Next, close to the port bar's live values before
    the run?
51. How much slower. “set timer to 0”, “repeat 200 times: change count by 1”, “print timer” (or the
    nearest blocks). Run it and note the time it prints; then Debug, **Continue** at the first pause,
    and note the time again. Over Bluetooth and over USB. Then a line follower (Learn unit 6, 🤖 On
    the real robot): Run, then Debug and Continue: does it still follow the line? (ADR 0036 D10
    estimated a few tenths of a millisecond a block on the hub; this is its real figure.)
52. Several things at once. “at the same time, wait for all: do move forward 300 mm, and repeat 4
    times: set button light to green, wait 0.5 seconds, turn off the button light, wait 0.5
    seconds”. Debug and Next a few times: does a pause stop both parts (the light stops blinking
    too), and does the bar say that the block lit is the one the hub reached last, and that it reads
    no sensors here? Does Stop end it?
53. Blocks of your own in tabs. A tab “moves” with a block “square” (repeat 4: move 100 mm, turn
    90°), called from main. Debug and Next: does the page open the “moves” tab when the hub is in
    “square”, and back to main after?
54. The copy left on the hub. After a debug run, press **Disconnect**, then start the program from
    the hub's centre button: does it start after about half a second and run as the plain program
    (no pause)? Connect again and press **Upload**: the plain program is back (Upload or Run puts
    it there).
55. A lost link while paused. Paused, switch Bluetooth off on the computer (or pull the USB cable):
    the page says the connection was lost and the program may still run. Does the robot stay held
    still, does the right button still step it, and the centre button stop it?

### Checks 56 to 66: the ports from the hub (milestone 24)

Checks 56 to 66 are the robot's ports from the hub ([ADR 0037](adr/0037-ports-from-the-hub.md),
accepted and built 2026-12-19). **They are open: on 2026-12-19 the maintainer tried the dev site and gave the OK for production,
but which of these checks were run was not reported, so none is recorded yet**, and 45°, 15
points and 20 seconds stay the starting values until checks 57 and 59 set them. They need one
SPIKE Prime hub on Pybricks v4.1.3 and the claw robot, with `claw-bot.ldr` (or the parking robot's
`claw-bot-parking.ldr` for check 61) open in the LEGO model dialog on the Robots page (**Make from
a LEGO® model…**). Run them over Bluetooth, then check 65 over USB. Note the browser and OS.

56. **The kinds.** Press **Fill in from the hub…** above the Ports list, then **Connect hub**: does
    the list show each port's device as the Blocks page's device bar does (the two large motors,
    the medium motor, the colour sensors)? Does nothing on the robot move, and do the hub's lights
    stay as during live values?
57. **The left wheel.** Lift the robot and turn the left wheel a quarter turn: is its port picked
    within about a second, and the right wheel's after it? Note the smallest turn that worked, and
    whether a slow turn works (it sets the 45°).
58. **Rolled, not lifted.** On the table, push the robot so both wheels turn: does the panel say
    both turned, and start the step again?
59. **The left colour sensor.** Robot lifted, a hand about 1 cm under the left colour sensor, then
    away: is its port picked? Note both sensors' reflection with and without the hand, also with
    the robot on the mat (it sets the 15 points).
60. **Nothing for 20 seconds** in a step: Try again, It is not plugged in and Pick by hand; Pick by
    hand keeps what was found and lets the lists be changed.
61. **Missing and extra.** The parking robot with its distance sensor unplugged: "Not plugged in",
    with an empty port to plug it into. The claw robot with a distance sensor on C: "Also plugged
    in", and the robot does not get it.
62. **Another size.** A medium motor on the right wheel (the model has large): the step still finds
    it, and the row says the sizes differ.
63. **The robot's program first.** With the panel open, start the robot's program with the hub's
    button (the first press stops the reading, the panel says so; the second starts the program):
    does the panel wait and say so, and go on once the program is stopped? Did the page never stop
    the program itself?
64. **A lost link** during "Turn the left wheel" (Bluetooth off on the computer): the panel says so.
    Wait 5 seconds (the reader ends itself after 4 without the page), then Connect again: is the
    hub idle (no "a program is running"), and are the ports read again?
65. **USB.** Checks 56, 57 and 59 again over the USB cable.
66. **On the Blocks page.** After Use these numbers, a program for this robot offers Update; after
    it, the ports beside the Robot choice are the hub's, Run is not held back, and "move forward"
    drives the robot forward (the case of 2026-12-18).

### Checks 67 to 69: project 2 (milestone 20)

Checks 67 to 69 are project 2's robot and levels ([ADR 0033](adr/0033-projects-in-learn.md), "As
built: project 2's robot" and "As built: project 2's levels", 2026-12-19). **They are open: nothing
of project 2 has run on a real robot yet.** They need one SPIKE Prime hub on Pybricks v4.1.3, the
claw robot and its distance sensor, and a light box at least 10 cm tall: one robot is enough
(2026-12-20). Note the browser and OS.

67. **The front distance sensor.** Build the last step of `claw-bot-cruise.ldr` onto the claw robot
    (P2-5 lists it: two pins into the claw motor's left side at its front end, one above the other,
    the distance sensor on them by the two holes of its right side, looking forward, its cable in
    F). Does it hold firmly, and do the claw's fingers open and close without touching it? On the
    Blocks page, with live values, hold a box ahead of the robot: does F read about the gap from the
    robot's front (on the screen the eyes are at the front, 32 mm left of the middle, 84 mm up)?
    Does it see a box lower than 70 mm, and a soft or narrow one?
68. **Slow down smoothly for real.** P2-2's program through **On the real robot**, a box at least
    10 cm tall a metre ahead: does it slow down and stop close behind the box without touching it?
    Note the gap it stops at, the time it takes, and the gains that work (on the screen 0.25 to 0.6,
    the front 59 mm from the box). With a gain of 2, does it stop hard, and does the robot tip
    forward onto its claw (the screen's balance says above about 2.5 m/s²)?
69. **Following.** P2-3's robot A program on the real robot (P2-5's step after the box: robot A
    picked, then **On the real robot**), with a light box pulled slowly by hand ahead of it, held
    on top or from its far side, never between it and the robot (a string helps; or a second
    robot, when there is a second Pybricks hub: ADR 0026 step 16f): does it follow, stop gently
    when the box stops, and go on when it moves?

### Checks 70 to 72: project 3 (milestone 20)

Checks 70 to 72 are project 3, "Where am I?" ([ADR 0033](adr/0033-projects-in-learn.md), "As
built: project 3's levels", 2026-12-20). **They are open: nothing of project 3 has run on a real
robot yet.** They build on checks 40 to 42 (the gyro's heading, a line crossed at speed, "drive
to"), which test the navigator itself; these test the project's levels as P3-5 has a child run
them. They need one SPIKE Prime hub on Pybricks v4.1.3, the claw robot as it is (colour sensors D,
left, and C, right, looking down: ADR 0022 D5 as amended on 2026-12-23), black tape about 20 mm wide, and a straight way about 1.5 metres long on a
light floor or white card. Note the browser, the OS and the floor.

70. **The error over 1 metre.** P3-5's set-up: the robot's wheels at a start mark, a strip of tape
    across the way 650 mm ahead (x 800), a paper square 1000 mm ahead (x 1150). P3-3's program
    through **On the real robot**, its 1800 and 2150 changed to 800 and 1150, with "a line at
    x = 800 mm" dragged out: how far from the
    paper square does the middle of the robot stop, in mm, and which way? Three runs: is the error
    about the same each time (a robot's own a), and is it within the 2 to 3 cm per metre the
    screen's robots 2 and 3 have, or less, as the typical 1 cm per metre would be?
71. **The landmark.** The same with the line block in: is there an `@nav fix x 800 …` line in the
    Monitor for each colour sensor, by about the error check 70 found? Does the robot now stop
    within 30 mm of the paper square (the screen's charging spot), three runs out of three? Put the
    robot down 30 mm behind its mark too: does the line still put it right?
72. **The car park, for real (optional).** P3-4's program on a floor laid out as its mat (a tape line
    up at x 2050 and across at y 350, the bay a paper square at x 2150, y 760, measured from the
    start mark at x 150, y 200): does the robot turn at the corner and park within 30 mm of the
    square, with both lines' `@nav fix` lines in the Monitor? After a correction that puts the
    robot forward, does it drive past the corner and turn back to it, as on the screen?

### Checks 73 to 76: project 4 (milestone 20)

Checks 73 to 76 are project 4, "Warehouse robots" ([ADR 0033](adr/0033-projects-in-learn.md), "As
built: project 4's levels", 2026-12-21). **They are open: nothing of project 4 has run on a real
robot yet.** They build on checks 40 to 42 (the navigator) and 70 to 71 (a line that puts the count
right). They need one SPIKE Prime hub on Pybricks v4.1.3, the claw robot as it is, black tape about
20 mm wide, boxes at least 10 cm tall as racks (a book inside each, so they cannot slide), the shelf
(two 2 × 4 LEGO bricks side by side, four layers high: unit 7's parcel), a 70 mm paper square as
the tray, an A4 coloured sheet as the people's area, sticky notes as the chargers, and a red and a
green paper card (14 × 9 cm), on a light floor or white card about 2 × 1.2 m. P4-5's steps lay it
out, measured from the robot's middle on charger 1 (x 1850, y 350). Note the browser, the OS and
the floor.

73. **Grab at the floor code.** P4-2's solution through **On the real robot**, three runs, the claw
    opened by hand first: does the robot stop at the tape with the shelf between the fingers, and
    grip it each time? Note how far the wheels stop from the tape (on the screen sensor D stops on
    it, the wheels about 30 mm before it, the shelf about 90 mm ahead of them) and the sideways
    offset that still grips (on the screen about ±10 mm).
74. **The code as a landmark.** P4-3's solution, three runs. With "a line at x = 960": does the
    shelf land inside the 70 mm paper square, and is there an `@nav fix x 960 …` line in the
    Monitor? Without the line: how far off does it land? That is this robot's own error over about
    1.5 metres (on the screen, without the line, robots 2 and 3 land 35 mm and 52 mm from where
    robot 1 puts it).
75. **Racks and the people's area.** Does the robot pass between boxes 30 cm apart without touching
    them, and stop with its front at least 5 cm short of the people's sheet?
76. **The card (optional).** P4-4's solution on a floor laid out as its mat: does D read a red and
    a green paper card at the end aisle, three times out of three each, and take the free aisle
    round to the shelf? The parked robot can be a box.

### Checks 77 to 80: project 5 (milestone 20)

Checks 77 to 80 are project 5, "Robots that talk" ([ADR 0033](adr/0033-projects-in-learn.md), "As
built: project 5's levels", 2026-12-22). **They are open: nothing of project 5 has run on a real
robot yet.** On the screen two robots talk by radio; for real there is one robot, and a person plays
robot B with cards (the maintainer's rule of 2026-12-20, one SPIKE Prime robot), so these checks are
of the colour sensor, not of messages: two real hubs talking are still 16f, which waits for a
second hub ([ADR 0026](adr/0026-two-robots.md)). They need one SPIKE Prime hub on Pybricks v4.1.3,
the claw robot as it is, a red and a green paper card (about 10 × 15 cm) and a light floor. P5-5's
program is P5-1's robot A program through **On the real robot** (so it keeps the claw robot),
changed on the Blocks page: "move forward until D sees red"; "wait until" with "colour sensor D
sees green"; "move forward 870 mm". The red card lies flat across the robot's road, the robot 30 cm
before it. Note the browser, the OS, the floor and the paper.

77. **The stop on the red card.** Three runs: does the robot stop with sensor D over the red card
    each time? Note how far past the card's near edge sensor D stops (on the screen, a red stripe
    stops it at once).
78. **The wait.** With the red card alone under sensor D, does the robot stay still for at least 10
    seconds, its wheels held, the program still running?
79. **The go on green.** Slide the green card on top of the red one, under sensor D, from the side:
    does the robot drive on, each of three times? Note how soon after the card is in place, and
    whether a hand near the sensor ever starts it.
80. **Green over red.** Does sensor D read the green card as green while the red card lies under
    it, not red or none? Try the green card face up on its own too, and note the paper (on the
    screen a colour is exact).

### Checks 81 and 82: leaving a page while a program runs (milestone 3)

[ADR 0007](adr/0007-ble-transport-writes.md), amendment "leaving a page" (2026-12-22). The robot
stands with its wheels off the table, connected over Bluetooth.

81. **Closing the calibration dialog.** On the Robots page, open the calibration helper, connect, and
    run the turns. In the middle of them close the dialog: does the robot stop at once? Again, and
    close it in the moment after pressing Run, before the wheels move: do they stay still, or stop
    at once? Then open the dialog and connect again: does the link hold?
82. **Going to another page.** On the Blocks page, run a program that drives for a long time, and
    press **Mats** in the top bar while it drives: does the robot stop at once? Again, just after
    pressing Run. Then go back to Blocks and connect again: does the link hold, and does Run work?
    Added 2026-12-24 (the amendment "closing the tab"): run it again and close the tab while it
    drives. Does the browser ask whether to leave, and has the robot stopped before you answer?
    Again on a phone or tablet: does the browser ask there?

Notes (2026-12-24; the maintainer, in conversation; the browser, the OS and whether the page was
matpilot.org or the dev site not stated): **check 32: works** ("ใช้ได้"). Checks 81 and 82: the
files made for them could not be used, so they made a program of their own: after changing page the
wheels still turned, and after closing the browser the robot still drove. In headless Chromium with
a fake hub, on the same day: matpilot.org, which did not have the amendment of 2026-12-22 yet, drove
on in both cases; the dev site stopped at the change of page and drove on when the tab closed, which
the amendment of 2026-12-24 mends. **Both checks stay open** until tried again on the dev site.

➡️ 2026-12-28: asked to run the one file below on the dev site's Blocks page with the real robot, and
to answer “ขึ้น production ได้” (it may go live) if it passed, the maintainer answered those words, and
the release (#400) went out. **Checks 82 and 83 are taken as passed on that answer**; the hub's
firmware, the browser and what was seen were not said. Check 81, which the file does not cover,
stays open.

### Check 83: a block of your own in a place cut short (milestone 4)

[ADR 0025](adr/0025-tasks.md) D4, note of 2026-12-23. The robot stands with its wheels off the
table. On the Blocks page, in Functions, make “define go” with “start moving forward” in it. The
program: “at the same time, until the first one finishes: do wait 2 seconds, and go, repeat
forever: wait 0.1 seconds”; under it “print cut” and “wait 5 seconds”.

83. **The wheels stop at the cut.** Do the wheels turn for 2 seconds and stop as the Monitor says
    “cut”, and stay still for the 5 seconds after it (before 2026-12-23 they turned until the
    program ended)? Then move “define go” to another tab (right-click it) and run it again: the
    same? Then, with a motor on E: “start moving forward” above “at the same time”, and in “go”
    “motor E start clockwise” in place of “start moving”: does motor E stop at the cut while the
    wheels go on until the program ends?

**One file for 82 and 83** (the maintainer's ask of 2026-12-24): the program `robot-stop-test.json`,
sent to them, runs check 83's three cases by itself, measures whether the wheels (then motor E)
still turn after the cut and says so in the Monitor, then turns the wheels and beeps once a second
for a minute, for check 82.

### Checks 84 to 87: project 6 (milestone 20)

Checks 84 to 87 are project 6, "The robot vacuum" ([ADR 0033](adr/0033-projects-in-learn.md), "As
built: project 6's robot" and "project 6's levels", 2026-12-23). **They are open: nothing of
project 6 has run on a real robot yet.** They need one SPIKE Prime hub on Pybricks v4.1.3, the claw
robot with the touch sensor on its front (`claw-bot-bumper.ldr`, port F), books or boxes at least
10 cm tall and too heavy for the robot to push, and paper for the floor. Note the browser, the OS
and the floor.

84. **The bumper.** Build the last step of `claw-bot-bumper.ldr` onto the claw robot. Do the two
    pins hold the sensor so that it does not turn when the robot bumps into a wall? Is the button
    the first part to touch, the claw open and closed? With P6-1's program, does the robot stop at
    the wall and back off 40 mm, each of five times? Note how far the button goes in.
85. **Stuck in the corner.** P6-2's program, the robot facing a corner at 45°: does "the robot is
    stuck" become true there on a real floor, or do the wheels slip and spin on? If they spin, on
    paper and on the bare floor, note it: the level's guide says to lift the robot out.
86. **By chance for two minutes.** P6-2's program in a room of 110 × 100 cm, a pen on the robot's
    back: about how much of the paper is left without a line nearby? Does the robot get stuck, and
    where?
87. **The rows.** P6-3's program in the same room: do the nine rows stay beside each other, or do
    they lean, and by how much at the last row? (On the screen the turns are exact.)

### Checks 88 and 89: project 7 (milestone 20)

Checks 88 and 89 are project 7, "Two minutes" ([ADR 0033](adr/0033-projects-in-learn.md), "As built:
project 7's levels", 2026-12-24). **They are open: nothing of project 7 has run on a real robot
yet.** They need one SPIKE Prime hub on Pybricks v4.1.3, the claw robot as it is, a floor of about
2 × 1.1 metres, sixteen 2 × 4 LEGO bricks, paper and a stopwatch.

88. **P7-4's room, timed.** Set it out as P7-5 says and run plants, box, lamp, cup: are the box and
    the cup picked up and put on their squares, and how long does it take (37 s on the screen)? Then
    box, cup, plants, lamp and plants, box, cup, lamp: is the order of the three times the screen's?
89. **How often it works.** The best order five times: which job fails, and why? With the cup before
    the box, does the robot really knock the box away?

### Mats results

| Date       | Browser    | OS         | Mat                                             | Result                                                       |
| ---------- | ---------- | ---------- | ----------------------------------------------- | ------------------------------------------------------------ |
| 2026-11-07 | not stated | not stated | WRO 2026 Elementary printing PDF (the real one) | Checks 1 to 7 tried, "works"; asked for GitHub (now check 8) |

Notes (2026-11-07; the maintainer, reported in conversation): tried with the real WRO 2026
Elementary PDF and it works. They asked for Load and Save on GitHub on the Mats page (and every
page), using the GitHub already set up for programs; built the same day (ADR 0016, amendment), so
check 8 is new.

### Robots results

| Date       | Browser                               | OS         | Hub             | Firmware   | Result                                                                                             |
| ---------- | ------------------------------------- | ---------- | --------------- | ---------- | -------------------------------------------------------------------------------------------------- |
| 2026-12-01 | BrickLink Studio (version not stated) | not stated | none            | none       | Check 24, first half: the example claw robot as rebuilt in PR #83 opens with no "?" and no "!"     |
| 2026-12-03 | none (a build)                        | none       | SPIKE Prime hub | not stated | Check 25: the 74-part robot (PR #85) goes together, but tips forward onto its colour sensors       |
| 2026-12-03 | none (a build, and pictures of it)    | none       | SPIKE Prime hub | not stated | Check 25, balanced robot (PR #87): the hub pinned in one row, the claw motor loose, an axle creeps |

Notes (2026-12-01 evening; the maintainer, a screenshot): the main model lists 23 entries, its 21
parts and the two finger submodels. They will try building it next. The second half of check 24
(a new Studio export opened on the Robots page) and check 25 (the claw, built) are not tried yet.

Notes (2026-12-03; the maintainer, three photos): "แบบที่คุณทำมาต่อได้จริง" ("the design you made
really does go together"), "รถล้มไปข้างหน้า ข้างหลังยก ทำให้ color sensor ติดกับพื้น" ("the car tips
forward, its back lifts, so the colour sensors touch the floor"). Worked out from its parts, its
weight was 2.4 mm behind the wheels' axle. The file now has the drive motors and wheels 4 studs
further forward, which puts it 21 mm behind (ADR 0020, the example robot balanced); not built
yet. The claw turned by hand (the rest of check 25) is not reported yet. The second half of check
24 is still not tried.

Notes (2026-12-03, later; the maintainer, in conversation, with pictures marked in red): "hub
มันไม่ลอยก็จริง แต่มันยึด pin แค่ สองจุดตามรูปแบบนี้รันจริงจะไม่มั่นคง" ("the hub doesn't float,
true, but pinned only like this it won't be steady on a real run"), the medium motor "ควรยึดให้มันคง
กว่านี้" ("should be held more firmly"), and the axle down from the motor "ขยับลงมาเรื่อยๆ
ทำให้เกียร์ไม่ขบกัน หรืออาจจะหลุดออกไปได้" ("creeps down until the gears no longer mesh, or may come
out"). The file is now the 80-part robot (ADR 0020, the example robot made sturdy); not built yet.

## USB connection checks (milestone 11)

Connecting with a USB cable ([ADR 0018](adr/0018-usb-connection.md),
[protocol](protocol/pybricks-usb.md)) needs **Pybricks v4.1.1 or newer** on the hub: v4.0.1 only
charges over USB. Built 2026-11-08; ~~not yet run on a hub~~ ➡️ tried on a hub on v4.1.3 the same
day, "works", not itemised; checks 7 and 8 not run yet ([USB results](#usb-results)). Web Serial is in Chrome and Edge on
Windows, macOS, ChromeOS and Linux, in Chrome for Android 148 and newer, and in Firefox 151 and
newer; not in Safari.

1. Update the hub: the steps under "Put Pybricks on your hub" in MatPilot's Docs
   (`/docs/get-started`), with Pybricks' installer. The home page's hub check (over Bluetooth)
   then shows v4.1.x.
2. Plug the hub into the computer with its USB cable and turn it on. On the Blocks page a **USB**
   button sits beside **Connect hub**. Press it: the browser lists the hub (its name, or "SPIKE
   Prime"). Choose it. The top bar shows the hub's name with **USB** beside it.
3. Run the starter program: motor A turns, the Plotter draws `angle`, the Monitor ends with `done`.
4. Run it again and press **Stop** in the middle: the motor stops.
5. Live values: with no program running, the bar above the blocks shows what is plugged into each
   port, as over Bluetooth.
6. A program with `input()` on the Program & Monitor page (`/program`, its **Connect with USB**
   button): type a line and it arrives.
7. Start a program that runs forever, then pull the cable: the page says the connection was lost
   and that the program keeps running; the centre button stops it.
8. Plug in again and connect over USB, then press **Disconnect** while a program runs: it stops
   first, then the page lets go of the hub. Connect over Bluetooth now: it works (the hub
   advertises again once USB has let go).
9. Linux only: if the port cannot be opened, add your user to the `dialout` group, log out and in,
   and try again.

### USB results

| Date       | Hub and Pybricks    | Browser and OS | Checks passed                | Notes                                                                                                               |
| ---------- | ------------------- | -------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 2026-11-08 | SPIKE Prime, v4.1.3 | not stated     | "tried, works"; not itemised | The maintainer updated the hub to v4.1.3 and tried the USB button; it worked. Checks 7 to 9 not reported separately |
| 2026-11-08 | SPIKE Prime, v4.1.3 | not stated     | 7 and 8 not run yet          | No cable at hand for pulling it out during a run (check 7); check 8 also later. Check 9 is for Linux only           |

## EV3 checks (milestone 12)

These prepare an EV3 for MatPilot ([ADR 0019](adr/0019-ev3-support.md)). MatPilot cannot program
an EV3 yet; step 12a (the hub type and USB) comes next and adds its own checks here.

1. **Put Pybricks v4 on the EV3** with the steps on the Docs' Get started page, under "LEGO
   MINDSTORMS EV3 (coming soon)". An EV3 running ev3dev: turn it off and take its microSD card
   out first, and keep the card.
2. Note what the EV3 showed: "Updating…" after holding the right button and pressing the centre
   button; the name the browser's pop-up gave the brick ("LEGO EV3 Firmware Update"); whether the
   installer said it was done; and what the screen shows when the EV3 starts again.
3. Find the firmware version on the EV3's screen and note it.
4. Run a one-line program from Pybricks Code (`print("hello")`) to see that the brick works,
   over USB or over Bluetooth, and note which.
5. Note the computer, the operating system, the browser, and anything that went differently from
   the Docs' steps.

### EV3 results

| Date | Computer and OS | Browser | Pybricks on the EV3 | Result |
| ---- | --------------- | ------- | ------------------- | ------ |

No run yet.

## Offline checks (milestone 6)

MatPilot without the internet, and installed as an app ([ADR 0024](adr/0024-offline-app.md)).
Built 2026-12-06 and checked in headless Chromium (`scripts/e2e/offline.py`, 17 of 17); **not yet
tried on a real device.** Use `https://matpilot.org`: an `http://` address cannot keep a copy.

1. In Chrome or Edge on the computer you take to competitions, open MatPilot. The top bar shows
   **Install**. Press it, then **Install MatPilot**: MatPilot opens in its own window.
2. The button says **Saving …%**, then **Offline ready**. Note how long it took, and the size the
   dialog gave.
3. Turn the Wi-Fi off (and unplug any network cable). Close MatPilot and open it again from its
   icon. The button says **No internet**; Blocks, Robots, Mats, Learn and the Docs open.
4. Still without the internet, connect the hub over Bluetooth, then over the USB cable, and run
   a program on it.
5. Still without the internet, run a Learn level in the simulation, and open a robot's 3D view on
   the Robots page.
6. Turn the Wi-Fi on again. When MatPilot is next changed, a notice says **A new version of
   MatPilot is ready** (and the button says **Update**) within 30 minutes, when MatPilot is
   brought to the front, or on the next start. **Later** hides the notice; **Reload now** opens the
   new version. **Check for a new version** in the dialog says whether this is the newest.
7. In the dialog, choose **Update by itself the next time MatPilot opens**. After the next change,
   close MatPilot and open it again: it says "Updating MatPilot to the new version…" and opens
   the new one.
8. Optional: on an iPhone or iPad, Safari, Share, **Add to Home Screen**, then **Keep on this
   device** in the dialog; with the Wi-Fi off, a Learn level runs.

### Offline results

| Date       | Device, OS and browser | Checks passed                  | Notes                                                                                                                                            |
| ---------- | ---------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-06 | not stated             | 1 ("install ได้แล้ว", installed) | The maintainer installed MatPilot and asked for a notice of new versions and an automatic choice (ADR 0024, D10). Checks 2 to 8 not reported yet |

## Pybricks v4.2.0 (beta), read from its source

Pybricks published v4.2.0b1 on 2026-11-26 and v4.2.0b2 on 2026-11-27, both pre-releases
([releases](https://github.com/pybricks/pybricks-micropython/releases)). On 2026-12-06 their source
was compared with the baseline, v4.1.3 (`c860b6a00301fb7c6ecd429da11dcb5a6c557c7a`), at v4.2.0b2
(`078e60baf82070ac0db3c90e260b85ad753f9041`). **Not tried on a hub.** The baseline stays v4.1.3
until a stable 4.2.0 is out and the checks below pass on the hub.

- **Nothing MatPilot uses changed:**
  - The Bluetooth and USB protocol is still 1.7.0:
    [`protocol.h` at v4.2.0b2](https://github.com/pybricks/pybricks-micropython/blob/078e60baf82070ac0db3c90e260b85ad753f9041/lib/pbio/include/pbio/protocol.h#L23-L30).
    No file the two protocol pages cite changed.
  - MicroPython is the same commit at both tags: the `micropython` submodule of
    [v4.1.3](https://github.com/pybricks/pybricks-micropython/tree/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a)
    and of
    [v4.2.0b2](https://github.com/pybricks/pybricks-micropython/tree/078e60baf82070ac0db3c90e260b85ad753f9041)
    is
    [`pybricks/micropython@740cbf265cda`](https://github.com/pybricks/micropython/tree/740cbf265cda4d404fef11848e3bdf32fcd24420)
    (GitHub's own links into a submodule's folder, `…/tree/<commit>/micropython`, do not open),
    so the `.mpy` format MatPilot's compiler writes is unchanged.
  - The code behind every Pybricks name MatPilot generates or simulates is unchanged: motors, the
    drive base, sensors, the hub and the Xbox controller.
- **The version:** a 4.2 hub reports `4.2.0b2`
  ([`version.h`](https://github.com/pybricks/pybricks-micropython/blob/078e60baf82070ac0db3c90e260b85ad753f9041/lib/pbio/include/pbio/version.h#L17-L29)).
  MatPilot reads it and says it is newer than the tested baseline.
- **New names:**
  - `pybricks.tools.maybe_async`
    ([`pb_module_tools.c#L209-L242`](https://github.com/pybricks/pybricks-micropython/blob/078e60baf82070ac0db3c90e260b85ad753f9041/pybricks/tools/pb_module_tools.c#L209-L242));
  - `run_task` now returns the coroutine's result
    ([`#L186-L189`](https://github.com/pybricks/pybricks-micropython/blob/078e60baf82070ac0db3c90e260b85ad753f9041/pybricks/tools/pb_module_tools.c#L186-L189)).
  - [ADR 0025](adr/0025-tasks.md) (Tasks, proposed then; ➡️ accepted 2026-12-07) does not need
    either.
- **One change runs on every SPIKE Prime port:**
  - I2C is enabled on all six ports, with a software I2C driver: commit
    [`e94594578b47`](https://github.com/pybricks/pybricks-micropython/commit/e94594578b47af41d8807870c55df32afcca7fee)
    ("Use Qwiic devices directly without an active adapter"). It is not in the CHANGELOG.
  - The port's device detection now calls
    [`pbdrv_i2c_release_port()`](https://github.com/pybricks/pybricks-micropython/blob/078e60baf82070ac0db3c90e260b85ad753f9041/lib/pbio/src/port.c#L168-L176)
    each time round.
  - **Before moving the baseline:** run the hub checks with a motor and a sensor on each port, A
    to F.
- **Re-citing:** some files MatPilot cites gained lines above the cited ones.
  - For example, `primehub_f4/mpconfigport.h#L42` is `#L43` at v4.2.0b2, and
    `pb_module_tools.c#L422` (AppData) is `#L469`.
  - The permalinks pinned to v4.1.3 stay valid. They are re-cited only when the baseline moves.

## Keeping this file current

The supported and unsupported lists also live in `README.md` (copied matrix) and
`src/lib/compat/support.ts` (the message shown in the app). Change all three together. The
hardware test steps above also live in `src/lib/hwtest/session.ts`.
