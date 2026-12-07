# MicroPython's licences

MicroPython's WebAssembly port is served from `/vendor/micropython/` (ADR 0016). Its npm package,
`@micropython/micropython-webassembly-pyscript`, declares "MIT" but ships no licence file, so the
texts are kept here and `scripts/vendor-assets.mjs` serves them beside it:

- `LICENSE`: MicroPython's LICENSE at v1.29.0 (commit
  `0fd6c573ea815774668bbb16b8e197c8822368b2`), unchanged.
- `THIRD-PARTY.txt`: the parts of MicroPython's `lib/` that its WebAssembly build carries under
  other licences (re1.5, uzlib, crypto-algorithms), each with its source.

When the package moves to another MicroPython release, take both again from that release.
