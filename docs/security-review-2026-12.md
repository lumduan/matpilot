# Security review, December 2026

Reviewed on 2026-12-03 and 2026-12-04 at commit `e295739` (main after PR #134). Fixes landed in
PRs #135 to #138. This page records what was checked, what was found, what was fixed, and what is
left: decisions for the maintainer and known limits.

## How it was done

Four independent, read-only reviews, one per area. Each reviewer read the code, and wrote probe
tests outside the repository to confirm a finding before reporting it; a finding marked
"confirmed" was reproduced. No hardware was connected, and nothing was written to GitHub, a hub or
a provider.

| Area | What it covers                                                                                            |
| ---- | --------------------------------------------------------------------------------------------------------- |
| A    | Files other people wrote (programs, robots, models, mats, levels, progress) and the Python made from them |
| B    | Secrets (the GitHub token, AI keys), the origins the page talks to, and web security headers              |
| C    | Writing to the real hub (Bluetooth and USB), and the sandboxes (the simulation worker, MicroPython)       |
| D    | Supply chain, the build, the Docker toolchain and CI                                                      |

## Findings and what was done

Severity is the reviewer's. "Fixed" means the change is merged with a test that fails without it.

| ID  | Severity   | Finding                                                                                                                                                                                                                                                | Status                                                                                                                                                                                                                                                       |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C1  | HIGH       | Stop pressed while a program was being sent to the hub was ignored: the upload went on and START was sent, so the robot drove off after Stop.                                                                                                          | Fixed, #135. `stop()` tells `run()` to send nothing more and never START. ADR 0007 records it; hardware check 32 asks for it on a real hub.                                                                                                                  |
| A1  | HIGH       | A define block's input name from a file went into `def name(...)` unchecked (Blockly does not validate a field when it is made), so a file could run Python its blocks do not show, at the top of `main.py`.                                           | Fixed, #136. Names are cleaned on load (`cleanInputs`), and an unsafe name is a problem that stops Run.                                                                                                                                                      |
| A2  | HIGH       | A block comment with a lone carriage return: Blockly makes `# ` lines at `\n` only, and MicroPython also ends a line at `\r`, so code followed the `#`.                                                                                                | Fixed, #136. The generator's `scrub_` cleans every comment (`cleanComment`).                                                                                                                                                                                 |
| B1  | MEDIUM     | (Also C2 and A6.) The Mats page ran the Python stored in a program file, not its blocks. That Python runs in a Web Worker, which a meta CSP does not reach, and MicroPython's `js` module gives it the worker's JavaScript: it could fetch any origin. | Fixed, #136: the Mats page makes the Python again from the blocks (`blocks/headless.ts`; ADR 0016). #138: the preview image sends the CSP as a header, which holds workers to it. See "Known limits".                                                        |
| A3  | MEDIUM     | A 185-byte LDraw model whose part placed itself three times ran the page out of memory.                                                                                                                                                                | Fixed, #137. No part inside itself; a limit on carried points (`MAX_CARRIED_POINTS`) and on lines read for a part's holes (`MAX_HOLE_LINES`).                                                                                                                |
| A4  | MEDIUM     | A mat whose id was `constructor`, `toString` or `__proto__` crashed the Mats page on every load, until site data was cleared.                                                                                                                          | Fixed, #137. Paths and level progress are read by own key only.                                                                                                                                                                                              |
| C3  | MEDIUM     | A program printing without a newline grew one monitor line without end and froze the page and its Stop button.                                                                                                                                         | Fixed, #135. A line past 4096 characters comes out in pieces.                                                                                                                                                                                                |
| D1  | MEDIUM     | The dev container runs as the host user's uid with the repository mounted read-write, so code a dependency runs during lint, test or build could plant a git hook, a `core.fsmonitor` command or a Claude Code hook that the host then runs.           | Fixed, #138. `.git` and `.claude` are mounted read-only in the container. See "Known limits".                                                                                                                                                                |
| A5  | LOW-MEDIUM | The `0 FILE` pattern of the LDraw reader backtracked over long runs of spaces (80,000 characters took 7.6 s).                                                                                                                                          | Fixed, #137. One linear helper, `fileLineName`.                                                                                                                                                                                                              |
| D2  | LOW-MEDIUM | Nothing on GitHub enforces review for `main`: no branch protection or ruleset; Dependabot security updates are off.                                                                                                                                    | Done 2026-12-05 on the maintainer's word: a ruleset on main (a pull request and both checks, no force push or deletion), SHA-pinned actions required, Dependabot alerts and security updates on. Its first update, cross-spawn 7.1.2 (D7), is merged (#144). |
| B2  | LOW        | The site sent no security headers: no `frame-ancestors` (any site could frame it with Bluetooth and Serial allowed), no nosniff, Referrer-Policy or Permissions-Policy; HTML could be cached after a deploy.                                           | Fixed, #138. `docker/security-headers.conf`, included in every nginx location; HTML and `/vendor/` are `no-cache`.                                                                                                                                           |
| B3  | LOW        | The GitHub token is remembered by default, while the hook's comment said it was kept only when Remember is ticked.                                                                                                                                     | The comment is corrected, #138. The default is ADR 0011's decision 8 and is unchanged; whether to change it is below.                                                                                                                                        |
| B4  | LOW        | AI keys that are not remembered are in sessionStorage, which a browser restoring closed tabs can bring back; the dialog said they are forgotten when the tab closes.                                                                                   | The dialog and the Docs now say so, and advise Forget on a shared computer, #138. Memory only would change ADR 0015; below.                                                                                                                                  |
| B5  | LOW        | (Also D6.) `verify-export.mjs` did not require `object-src`, `base-uri` or `form-action`, missed `\\host`, space-led and `http:host` URLs, and did not look for `<meta http-equiv="refresh">` or `<base>`.                                             | Fixed, #138. Checked against crafted pages: each one fails.                                                                                                                                                                                                  |
| D4  | LOW        | pnpm's release-age rule came from its built-in default, which is not strict: `pnpm add` of a too-new release quietly added an exclusion. No trust policy.                                                                                              | Fixed, #138. `minimumReleaseAge: 1440` set explicitly (strict), and `trustPolicy: no-downgrade`. It flagged one package, checked and excluded by exact version (`pnpm-workspace.yaml`).                                                                      |
| D5  | LOW        | The Dockerfile installed pnpm trusting only the registry.                                                                                                                                                                                              | Fixed, #138. The build checks that the registry reports the lockfile's sha512 for pnpm and its Linux binary; CI keeps the Dockerfile's values equal to the lockfile.                                                                                         |
| C4  | LOW        | `dispose()` skipped STOP while a program was starting, before the hub reported it running.                                                                                                                                                             | Fixed, #135.                                                                                                                                                                                                                                                 |
| C5  | LOW        | A hub reporting a maximum write size of 1 or less made the live-values paste write forever.                                                                                                                                                            | Fixed, #135.                                                                                                                                                                                                                                                 |
| C6  | LOW        | A run on a mat kept every printed line, possibly hundreds of MB.                                                                                                                                                                                       | Fixed, #135. A run keeps 20,000 lines.                                                                                                                                                                                                                       |
| D7  | INFO       | `pnpm audit`: 4 advisories (cross-spawn, minimatch), all in ESLint's dependencies, none in shipped code and none reachable.                                                                                                                            | cross-spawn 7.1.2 by Dependabot (#144, 2026-12-05); minimatch goes with the next ESLint update.                                                                                                                                                              |

## Checked and sound

Each reviewer also listed what held. In short:

- **Hub writes:** only `HubConnection` and the USB link write, one write at a time; disconnect
  sends STOP first; the probe is read-only; data from the hub is bounded (frames, the REPL tail,
  the log, the plot).
- **Generated Python:** dropdown values, motor sets, names of functions, tabs, variables and plot
  labels are all checked; a missing function or a stray input block is a problem that stops Run.
- **No HTML sinks:** no `innerHTML`, `dangerouslySetInnerHTML` or `eval` in `src`; program output
  and AI answers are text; AI answers cannot change the program.
- **Secrets:** the GitHub token goes only to `https://api.github.com` with `credentials: 'omit'`,
  and AI keys only to their provider; neither goes into files, saves, the journal or logs.
- **Supply chain:** exact pins, a lockfile with sha512 for every package, dependency build scripts
  denied, base images pinned by digest, GitHub Actions pinned by SHA with read-only permissions.

## Decisions for the maintainer

1. ➡️ **Done 2026-12-05** (see D2). **A ruleset for `main` on GitHub (D2).** Suggested: require a pull request and both CI checks
   ("Lint, typecheck, test, build" and "Docker toolchain"), block force-pushes and deletion, and
   turn on Dependabot security updates. Merging after green CI keeps working as it does now.
2. **The GitHub token's Remember default (B3).** ADR 0011 chose "on", so a child only presses Save
   afterwards. On shared computers, off is safer. Changing it means amending ADR 0011.
3. **AI keys in memory only (B4).** It would keep them out of a restored tab, at the cost of
   typing the key again after every reload. Changing it means amending ADR 0015.
4. ➡️ **Done 2026-12-15** (the maintainer, at Cloudflare). **HSTS for matpilot.org.** It is best
   set at Cloudflare, which terminates HTTPS, rather than in nginx. Set: Always Use HTTPS on, so
   `http://` answers 301 to the same path on `https://`; HSTS with a max-age of one month
   (`max-age=2592000`), without includeSubDomains, preload or Cloudflare's No-Sniff header (the
   origin already sends `nosniff`). Checked the same day from the server. Suggested next: a
   longer max-age (6 to 12 months) once it has run without trouble.

## Known limits

- **The simulation's Python can still reach JavaScript.** MicroPython's WebAssembly build has the
  `js` module, and the bridge's functions lead to JavaScript's `Function` as well, so removing
  `js` would not close it. What holds instead: only Python made from blocks runs there (A1, A2,
  B1), and on the preview image the worker is held to the CSP by the header. A static host that
  sends no header leaves the worker without a policy. ➡️ Since 2026-12-15 matpilot.org is served
  by Cloudflare Pages, which sends the same header from `out/_headers`
  ([ADR 0032](adr/0032-cloudflare-pages.md); `verify-export.mjs` check 8). ➡️ Since 2026-12-22 the
  worker is also closed off before a program runs: the JavaScript its Python can reach has neither
  this site's storage nor the network (`src/lib/sim/lockdown.ts`,
  `scripts/e2e/sim_worker.py`).
- **The dev container can still change any file in the repository.** `.git` and `.claude` are
  read-only because the host runs what is in them without a diff to look at. Any other change shows
  in `git status` and in review.
- **The CSP meta tag comes after Next.js's own scripts and styles in `<head>`**, so those are not
  under it. They are all from this site, which `verify-export.mjs` checks, and the header covers
  them on the preview image (➡️ and on Cloudflare Pages since 2026-12-15, ADR 0032).
- **Over Bluetooth, the STOP sent when the page closes is best effort** (ADR 0007): it is not
  queued behind a write in flight, and the page cannot wait for it.
- **Not checked:** whether Chrome exposes Web Serial to dedicated workers.

## Running it again

The reviewers' probes are not in the repository. The regression tests for the fixed findings are:
`src/lib/ble/hub-connection.test.ts` (Stop while sending, dispose),
`src/lib/blocks/crafted-files.test.ts` and `headless.test.ts`, `src/lib/ldraw/limits.test.ts`,
`src/lib/mats/path-edit.test.ts` and `src/lib/learn/progress.test.ts` (prototype-named ids),
`src/lib/monitor/monitor.test.ts`, `src/lib/sim/runner.test.ts` and `src/lib/csp.test.ts`.
