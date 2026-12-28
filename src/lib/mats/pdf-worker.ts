/**
 * pdf.js's worker as this site serves it (`/vendor/pdfjs/pdf.worker.min.js`, made from this file by
 * scripts/vendor-assets.mjs): what an older browser lacks first, then pdf.js's own worker, in words
 * such a browser can read. Not imported by any page.
 */
import './older-browsers';

// @ts-expect-error pdf.js ships no types for its worker, and nothing here uses any.
export * from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs';
