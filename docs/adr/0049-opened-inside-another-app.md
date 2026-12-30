# ADR 0049: MatPilot opened inside another app

- Status: **Accepted** 2026-12-30, as built: proposed on 2026-12-29 on a branch of its own, and the
  maintainer's yes on 2026-12-30, asked for after a try in LINE. Which phone and app it was is not
  noted yet, so the table in compatibility.md still says what was tested and how.
- Date: 2026-12-29
- Builds on:
  - [ADR 0024](0024-offline-app.md): the installed app and the copy for use without the internet;
  - [ADR 0031](0031-learners-and-keeping-work.md): keeping a child's work, and saying when it is not;
  - [ADR 0042](0042-share-a-program-by-link.md): a program as a link.

## Context

Links to MatPilot will be posted on Facebook and sent in LINE. Both apps open a link in a small
browser of their own, not in the phone's. What that changes, and where each fact is from, is in
[compatibility.md, "Opened inside another app"](../compatibility.md#opened-inside-another-app). In
short: the page works, but

- what a child makes there is kept in that app, and is not in the phone's browser the next day;
- a file made on the page is never saved, and on an iPhone the file's text can open over the page;
- a hub cannot be connected.

Nothing on the site said so, and Save even answered "Your browser saved …".

## Decisions

**D1. Tell it once, calmly, and send nobody away.** One line above Learn, a level and the Blocks
page, with a picture. It is in the page's flow, so it covers nothing and a level plays as before. It
stays on the first page it was told on until × is pressed, and no other page tells it again on that
device. Not on the home page: nothing is made there yet. The page never opens a browser by itself.

**D2. Only documented ways out.**

| Where                      | The way                                                | Documented by                       |
| -------------------------- | ------------------------------------------------------ | ----------------------------------- |
| LINE, Android and iPhone   | the address with `?openExternalBrowser=1`              | [LINE Developers][line]             |
| the other apps, on Android | a link `intent://…#Intent;scheme=https;end`            | [Chrome for Android][intent]        |
| the other apps, on iPhone  | none: a drawing of the app's own ⋯ menu, and Copy link | Apple documents none ([WebKit][wk]) |

A link that was pressed and changed nothing within two seconds gives way to the drawing too.

_Left out:_ `x-safari-https://`, `instagram://extbrowser` and `fb-messenger://extbrowser`. Others
have found that they work in some apps today ([inapp-debugger][dbg], 27 December 2026: the first
does in Facebook and LINE, not in Instagram, Messenger or TikTok). Nobody documents them, so they may
stop, and MatPilot keeps to official interfaces. The maintainer may decide otherwise: it would be one
line in `wayOut`.

**D3. The drawings are ours.** No app's logo, colours or name, on the page or in its words: "this
app". The dots are drawn at both right corners, because the apps differ and move them.

**D4. Say it when a file cannot be saved.** Every file goes through one function
(`src/hooks/downloadFile.ts`). Inside an app it does not try, and answers "not saved", so no page says
otherwise; a window says in words that the app saves no files and that the work is still there.
Where the app's web view has the device's share sheet (`navigator.share` with a file, a web
standard; iPhone), the window offers it: "Save to Files" is in that sheet. On the Blocks page it names
Share, whose link takes a program along.

**D5. The app is told from the user agent**, in one tested function (`src/lib/compat/in-app.ts`).
Elsewhere MatPilot decides by what a browser can do, not by its name; here there is nothing to ask,
because a web view does not say that its storage is its own or that a download will go nowhere.
Being wrong costs little: a line too many, or none, as before.

## Consequences

- Anything new that saves a file must use `downloadTextFile` or `downloadBlob` and heed their answer.
- Work already made in an app stays there. Only a program can be taken along today, by its link.
  Taking stars along the same way is possible and is not built. ➡️ Proposed 2026-12-31:
  [ADR 0031](0031-learners-and-keeping-work.md), D6 to D14.
- An app can change its user agent, its menu or what its links do at any time; the table in
  compatibility.md says when each was last tested, and by whom.

[line]: https://developers.line.biz/en/docs/line-login/using-line-url-scheme/#opening-url-in-external-browser
[intent]: https://developer.chrome.com/docs/android/intents
[wk]: https://bugs.webkit.org/show_bug.cgi?id=240025
[dbg]: https://github.com/shalanah/inapp-debugger/blob/3ba5e29b2b16ff8d6520ffbf202b980a6bccfefa/README.md
