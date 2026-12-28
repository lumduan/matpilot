/**
 * A browser too old for MatPilot says so. The site's code is written for the browsers in
 * package.json (`browserslist`); an older one shows the built page's words, but the page never
 * starts, so its buttons and blocks do nothing, and before 2026-12-28 nothing said why.
 *
 * This script, which the root layout puts in `<head>`, looks for the two newest things every page
 * needs (`Object.hasOwn` and `structuredClone`: Safari 15.4, Chrome 98, Firefox 94) and, where one
 * is missing, fetches public/too-old.js, which puts a note at the bottom of the page. Both are
 * written in the oldest JavaScript. The words are in that file, not here, because this is in every
 * page. The CSP allows inline scripts and the site's own files (../csp.ts).
 */
export const TOO_OLD_SCRIPT = [
  'try{if(!(Object.hasOwn&&window.structuredClone)){',
  'var s=document.createElement("script");s.src="/too-old.js";document.head.appendChild(s)}',
  '}catch(e){}',
].join('');
