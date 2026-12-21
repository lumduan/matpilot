# ADR 0002: Next.js static export, no server features

- Status: Accepted
- Date: 2026-11-04

## Context

[ADR 0001](0001-browser-only-web-bluetooth.md) rules out a backend. MatPilot still benefits from a
modern React framework: routing, a build pipeline, TypeScript, and code splitting. Next.js offers a
static export mode in which `next build` writes plain HTML, CSS, and JavaScript files.

During development the app is served from a home server through a Cloudflare HTTPS hostname. In
production it will be served from a static host behind Cloudflare. Neither should need a Node.js
process. Many Next.js features do need one at runtime, and some would fail only at deploy time if
used by accident. ➡️ **Since 2026-12-15 production is Cloudflare Pages**
([ADR 0032](0032-cloudflare-pages.md)), deployed by CI from `out/`.

## Decision

1. `next.config.ts` sets **`output: 'export'`**. The `out/` folder must be deployable to any static
   host unchanged.
2. The following are **not used**: API routes, Route Handlers, Server Actions, middleware,
   `getServerSideProps`, and the default `next/image` loader. `images.unoptimized` is set to `true`
   so any future `next/image` use stays static.
3. The build **fails** if `out/index.html` is not produced or if exported HTML or CSS loads a resource
   from another origin (`scripts/verify-export.mjs`, run by `pnpm build` and checked again in CI).
4. Production pages carry a `Content-Security-Policy` meta tag that only allows the page's own
   origin. Static export cannot use per-request nonces, so scripts need `'unsafe-inline'` for the
   inlined Next.js bootstrap.
   ➡️ **Widened later, each by its own ADR:** `connect-src` allows GitHub's API
   ([ADR 0011](0011-save-load-github.md)) and the AI helper's providers
   ([ADR 0015](0015-ai-helper.md)), and `media-src` allows `blob:` for the page's own lesson clips
   ([ADR 0030](0030-lesson-videos.md) D10). Since 2026-12-04 (PR #138) the policy is written once,
   in `src/lib/csp.ts`, and is also sent as an HTTP header.
5. No service worker yet. Offline support is a later milestone with its own decision.
   ➡️ **Superseded 2026-12-06 by [ADR 0024](0024-offline-app.md):** one service worker, which keeps
   this site's own files on a device that asks for them, and nothing else.

## Consequences

- Any static host works, and a CDN can cache everything.
- No per-request rendering. Every route must be known at build time (dynamic routes need
  `generateStaticParams`).
- HTTP response headers (HSTS, `Permissions-Policy`, a header-based CSP) cannot be set by the app;
  they belong to the hosting configuration, which is out of scope for the app repository.
- A meta-tag CSP cannot use `frame-ancestors` or reporting; those also need the host.
- ➡️ **Changed: the repository now carries the headers.** Since 2026-12-04 (PR #138)
  `docker/security-headers.conf` gives the preview image's nginx the CSP as a header (with
  `frame-ancestors`), `Permissions-Policy` and others; since 2026-12-15 the build turns it into
  `out/_headers` for Cloudflare Pages ([ADR 0032](0032-cloudflare-pages.md)). HSTS is set at
  Cloudflare.
- Contributors must not add server-dependent features. Reviewers check this, and the static build
  fails on several of them.
