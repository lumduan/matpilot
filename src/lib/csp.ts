/**
 * The Content Security Policy, written once. The layout puts it in a meta tag on every page
 * (src/app/layout.tsx), and docker/security-headers.conf sends it as an HTTP header as well, with
 * `frame-ancestors`, which a meta tag cannot carry. The header also reaches the Web Workers (the
 * simulation, pdf.js), which take their policy from their own response, never from the page's
 * meta tag (a security review, 2026-12-04). `csp.test.ts` keeps the header equal to this, and
 * scripts/verify-export.mjs checks every exported page's meta tag.
 *
 * It allows only the page's own origin, with two exceptions in connect-src: GitHub's API, which
 * the page calls only when the user saves or loads on GitHub (ADR 0011), and the AI helper's
 * providers, called only after an adult has turned the helper on with a key, when a question is
 * asked (ADR 0015). Media may also come from blob: addresses, which the page makes from this site's
 * own lesson clips (ADR 0030). 'unsafe-inline' is needed for scripts because a static export inlines
 * Next.js bootstrap scripts and cannot use per-request nonces.
 */
import { AI_ORIGINS } from './ai/providers';

export const CSP_DIRECTIVES: readonly string[] = [
  "default-src 'self'",
  // 'wasm-unsafe-eval' lets the page compile WebAssembly (the mpy-cross compiler, ADR 0006). It
  // does not allow JavaScript eval().
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  // A lesson clip plays from blob: addresses when it is saved on this device, or fetched whole
  // where the host answers no range requests (ADR 0030 D10, D11): files of this site, checked
  // against their SHA-256 and kept in the page's memory. Nothing from another origin.
  "media-src 'self' blob:",
  "font-src 'self'",
  ["connect-src 'self' https://api.github.com", ...AI_ORIGINS].join(' '),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
];

/** The policy of the pages' meta tag. */
export const CONTENT_SECURITY_POLICY = CSP_DIRECTIVES.join('; ');

/** The policy of the HTTP header: the meta tag's, and no other site may frame the page. */
export const HEADER_CONTENT_SECURITY_POLICY = [...CSP_DIRECTIVES, "frame-ancestors 'none'"].join(
  '; ',
);
