# LDraw data (ADR 0017)

Made from the LDraw Parts Library by `scripts/ldraw-library.mjs`; do not edit by hand. It is
copied to `/vendor/ldraw/` on build (`scripts/vendor-assets.mjs`) and loaded by the Robots page
only when a LEGO model is opened (only the shape files a model uses are fetched).

| File             | What it is                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| `boxes.json`     | Every part's and primitive's size: the smallest box around its shape in its own frame, in LDraw units   |
| `library/`       | The shapes the 3D view draws: 1,667 files of the release, unchanged (the SPIKE Prime and Technic parts, the small angular motor, and the low-detail p/8 version of each primitive they use that has one) |
| `shapes.json`    | Each name a model places, to its file in `library/`                                                     |
| `LDConfig.ldr`   | The LDraw colours, unchanged                                                                            |
| `CAreadme.txt`   | The library's licence summary (CC BY 2.0 and CC BY 4.0), unchanged                                      |
| `CAlicense.txt`  | The CC BY 2.0 licence text, unchanged                                                                   |
| `CAlicense4.txt` | The CC BY 4.0 licence text, unchanged                                                                   |

Release: **ldraw.org Parts Update 2026-11**, from
`https://library.ldraw.org/library/updates/complete.zip` (dated 2026-11-29, 137,100,624 bytes,
SHA-256 `5aa29ab0e89f8956922eb3ccee8bdc98b99c1b51f2766ca3419315b9ad210241`), downloaded
2026-12-05. (Since 2027-01-01 the small angular motor, 68488, is among them: 17 files more, for its
picture on the Robots page.) (Before that, Parts Update 2026-10: of the 1,622 files the subset then held, 1,610
are the same in 2026-11, 11 changed only in their header, and one, `parts/s/60483s01.dat`, in
its shape; none is a SPIKE part.)

The 3D view draws each primitive that has a low-detail version (LDraw's `p/8`: 8 segments to a
circle, not 16) as that version, for about half the triangles (`src/lib/ldraw/pack.ts`); the
script takes those versions along with the primitives the parts use.

Licence: the LDraw Parts Library is licensed under CC BY 4.0 (parts edited before 2023-03-05 also
under CC BY 2.0); see `CAreadme.txt` and the LDraw section of [NOTICE](../../NOTICE). Each file in
`library/` names its authors and its licence in its header. `boxes.json` is adapted from the
library (each part reduced to its size) and keeps that licence.

To move to a newer release, follow the steps at the top of `scripts/ldraw-library.mjs`, update
the release, size and SHA-256 above and in NOTICE, and run the tests: `src/lib/ldraw/parts.test.ts`
checks the release name, the number of parts and the SPIKE parts' facts against the new table.
