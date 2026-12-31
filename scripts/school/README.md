# A copy for a school

One computer gives MatPilot to all the others in a room without internet, or with one slow line
([ADR 0057](../../docs/adr/0057-a-copy-for-a-school.md)). The copy is one zip:

| In it        | What it is                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------ |
| `site/`      | the built site, unchanged                                                                  |
| `serve.py`   | gives `site/` to the room: Python's standard library only, read-only, nothing but the site |
| `README.txt` | how a teacher starts it, in English and Thai (`copy-readme.txt` here)                      |
| the licences | `LICENSE` and `NOTICE.txt`; those of the parts are in `site/vendor/`                       |

**To get one:** every pull request's run in GitHub Actions keeps `matpilot-school.zip` for seven days
(job `Lint, typecheck, test, build`; it needs a GitHub account). There is no release of
it yet. To make one from a build:

```sh
docker compose run --rm dev pnpm build
python3 scripts/school/make_copy.py out matpilot-school.zip
```

It has no lesson clips; a page says so where one is opened. With the clips of one language, or of both
without `--language` (`node scripts/lesson-clips.mjs` fetches them into `public/lessons/`):

```sh
python3 scripts/school/make_copy.py out matpilot-school-th.zip --clips public/lessons --language th
```

**The checks:** `python3 scripts/school/test_serve.py` asks a running `serve.py` for what it should give
and for what it must not. `scripts/e2e/school_copy.py` runs that, makes the zip, unpacks it, starts it
and walks through the site at the address it prints, as CI does. `src/lib/offline/school.test.ts` keeps
the file types in `serve.py` equal to the site's.

**Changing `serve.py`:** it runs on whatever Python a school has, so nothing newer than 3.7 and nothing
from outside the standard library.
