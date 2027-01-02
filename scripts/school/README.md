# A copy for a school

One computer gives MatPilot to all the others in a room without internet, or with one slow line
([ADR 0057](../../docs/adr/0057-a-copy-for-a-school.md)). The copy is one zip, in two kinds:
`matpilot-school.zip` for any computer with Python, and `matpilot-school-windows.zip` for Windows 10 and newer,
with Python in it and nothing to install.

| In it                | What it is                                                                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site/`              | the built site, unchanged                                                                                                                                |
| `serve.py`           | gives `site/` to the room: Python's standard library only, read-only, nothing but the site                                                               |
| `README.txt`         | how a teacher starts it, in English, Thai and Spanish (`copy-readme.txt` here: lines that begin with `W\|` are for the Windows zip, `P\|` for the other) |
| the licences         | `LICENSE` and `NOTICE.txt`; those of the parts are in `site/vendor/`                                                                                     |
| `Start-MatPilot.bat` | Windows only: the file to double-click                                                                                                                   |
| `python/`            | Windows only: python.org's embeddable package, unchanged, with its licence                                                                               |

**To get one:** both are on the page of the release
[`school-copy`](https://github.com/lumduan/matpilot/releases/tag/school-copy), where the Docs send a teacher.
Every pull request's run in GitHub Actions keeps both of its own for seven days too (jobs
`Lint, typecheck, test, build` and, a few minutes later, `The school's copy on Windows`; it needs a GitHub account).

**After each release of MatPilot** put the two zips of `main`'s run in their place (a maintainer's step):

```sh
gh api repos/lumduan/matpilot/actions/runs/<run>/artifacts --jq '.artifacts[] | "\(.id) \(.name)"'
gh api repos/lumduan/matpilot/actions/artifacts/<id>/zip > matpilot-school.zip
gh api repos/lumduan/matpilot/actions/artifacts/<other id>/zip > matpilot-school-windows.zip
gh release upload school-copy matpilot-school.zip matpilot-school-windows.zip --repo lumduan/matpilot --clobber
```

(`gh run download` is of no use here: it unpacks the zip.)

To make one from a build:

```sh
docker compose run --rm dev pnpm build
python3 scripts/school/make_copy.py out matpilot-school.zip
python3 scripts/school/make_copy.py out matpilot-school-windows.zip --windows
```

`--windows` downloads Python's package (12 MB) from python.org; `--windows FILE` keeps it there for the next
time. Another file than the one whose SHA-256 is in `make_copy.py` is never put in.

**A newer Python:** look at [python.org](https://www.python.org/downloads/windows/) with each release of MatPilot. When there
is a newer one of the same 3.x, change `PYTHON` and `PYTHON_SHA256` in `make_copy.py` (“Windows embeddable package
(32-bit)”; the page gives the SHA-256). Another 3.x may need a newer Windows: then the readme and the Docs say so too.

It has no lesson clips; a page says so where one is opened. With the clips of one language, or of both
without `--language` (`node scripts/lesson-clips.mjs` fetches them into `public/lessons/`):

```sh
python3 scripts/school/make_copy.py out matpilot-school-th.zip --clips public/lessons --language th
```

**The checks:** `python3 scripts/school/test_serve.py` asks a running `serve.py` for what it should give
and for what it must not, and makes both zips with a stand-in for Python's package. `scripts/e2e/school_copy.py` runs that, makes the zip, unpacks it, starts it
and walks through the site at the address it prints, as CI does. `src/lib/offline/school.test.ts` keeps
the file types in `serve.py` equal to the site's.

**Changing `serve.py`:** it runs on whatever Python a school has, so nothing newer than 3.7 and nothing
from outside the standard library.
