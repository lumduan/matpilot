/**
 * A visitor who will see Thai sees Thai first (U7 of the 2026-12-14 review; ADR 0029 D4, amended
 * 2026-12-15). The site is built in English (D4: one address for both languages), so until the
 * page has started in the browser it holds the English words. On a slow laptop that took seconds
 * on the Learn map (4.7 s with the CPU slowed 4x, in the review), and then every word changed at
 * once.
 *
 * Now the script the root layout puts in `<head>` (`LOCALE_BOOT_SCRIPT`) decides the language
 * before the page is first drawn, by the same rule as ./locales.ts `chooseLocale`. For a language
 * other than English it sets `<html lang>` and `data-words-wait` on `<html>`, under which the
 * page's words are drawn transparent (src/app/globals.css): the frame, its colours, borders,
 * pictures and icons, is drawn as usual. The attribute goes when the page has drawn its words in
 * that language (`showWords`, once nothing holds them back, `holdWords`), in the same task, so
 * the next picture shows the Thai words. A page that has not started after `WORDS_WAIT_MS` shows its
 * English words; one that has (`pageStarted`) gets `WORDS_WAIT_MORE_MS` more for its Thai, which on
 * a slow phone comes a second after its scripts. English visitors get neither, and without
 * JavaScript there is no script to set it.
 */
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  LOCALES,
  THAILAND_TIME_ZONE,
  type Locale,
} from './locales';

/** On `<html>` while the words are hidden. */
export const WORDS_WAIT_ATTRIBUTE = 'data-words-wait';

/** The words are shown after this long, in ms, if the page has not started. */
export const WORDS_WAIT_MS = 3000;

/** A page that has started by then has this long more, in ms, to draw its words in the language. */
export const WORDS_WAIT_MORE_MS = 3000;

/** The attribute's value once the page's scripts run (`pageStarted`). */
const STARTED = 'started';

/**
 * Where the head script has the addresses of a page's words in a language, the files the page
 * loads for it (src/lib/i18n/tables.ts, and on the Learn pages src/lib/learn/texts/): a place that
 * scripts/words-preload.mjs fills in after the build, which names the files, with a space between
 * them. The dev server leaves it as it is, and the page then asks for them when its scripts run.
 */
export const wordsFiles = (locale: Locale): string => `%words:${locale}%`;

const q = (value: unknown) => JSON.stringify(value);

/** The addresses of the other languages' words, for the script. */
const WORDS_FILES = Object.fromEntries(
  LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).map((locale) => [
    locale,
    wordsFiles(locale),
  ]),
);

/**
 * The script in `<head>`. It runs before the page is first drawn, as the theme's does
 * (../theme/theme.ts), and repeats `chooseLocale` in plain JavaScript; first-paint.test.ts runs it
 * against `chooseLocale` for every case. The site's CSP allows inline scripts (src/lib/csp.ts).
 */
export const LOCALE_BOOT_SCRIPT = [
  'try{var w=window,d=document.documentElement,l=null,s=null,z=null;',
  `try{s=w.localStorage.getItem(${q(LOCALE_STORAGE_KEY)})}catch(e){}`,
  `if(${q(LOCALES)}.indexOf(s)>=0)l=s;else{`,
  'try{z=w.Intl.DateTimeFormat().resolvedOptions().timeZone}catch(e){}',
  'var n=w.navigator.languages,f=String((n&&n[0])||"").toLowerCase();',
  `l=z===${q(THAILAND_TIME_ZONE)}||f==="th"||f.indexOf("th-")===0?"th":${q(DEFAULT_LOCALE)}}`,
  `if(l!==${q(DEFAULT_LOCALE)}){d.lang=l;d.setAttribute(${q(WORDS_WAIT_ATTRIBUTE)},"");`,
  `var g=function(){d.removeAttribute(${q(WORDS_WAIT_ATTRIBUTE)})};`,
  `w.setTimeout(function(){d.getAttribute(${q(WORDS_WAIT_ATTRIBUTE)})===${q(STARTED)}`,
  `?w.setTimeout(g,${WORDS_WAIT_MORE_MS}):g()},${WORDS_WAIT_MS});`,
  // The words themselves, asked for at once, beside the page's scripts.
  `var u=${q(WORDS_FILES)}[l].split(" ");u.forEach(function(u){if(u.charAt(0)!=="/")return;`,
  'var k=document.createElement("link");k.rel="preload";k.as="script";k.href=u;',
  'document.head.appendChild(k)})}',
  '}catch(e){}',
].join('');

/** The page has drawn its words in the language the script chose. */
let shown = false;
/** Parts of the page still loading their words in that language (`holdWords`). */
let holds = 0;
let settling = false;

const waiting = (): boolean =>
  typeof document !== 'undefined' && document.documentElement.hasAttribute(WORDS_WAIT_ATTRIBUTE);

/** The page's scripts run, so its words are on their way: the head script waits longer for them. */
export function pageStarted(): void {
  if (waiting()) document.documentElement.setAttribute(WORDS_WAIT_ATTRIBUTE, STARTED);
}

/**
 * Shows the words once the page has drawn them and nothing holds them back. It looks after the
 * current task's other work (a microtask): React runs every effect of a commit in one go, so a
 * part that holds the words in the same commit as `showWords` is counted first.
 */
function settle(): void {
  if (settling) return;
  settling = true;
  queueMicrotask(() => {
    settling = false;
    if (shown && holds === 0 && waiting()) {
      document.documentElement.removeAttribute(WORDS_WAIT_ATTRIBUTE);
    }
  });
}

/**
 * The page has drawn its words in `locale`, the language it shows. Called after every commit
 * that changes the language (src/hooks/useLocale.ts `usePageLanguage`): the words are shown when
 * it is `target`, the language to show (../i18n/store.ts `currentLocale`, the head script's
 * choice). While the page starts it draws English, the built page's words, first.
 */
export function showWords(locale: Locale, target: Locale): void {
  if (locale !== target || shown) return;
  shown = true;
  settle();
}

/**
 * Holds the words back while a part of the page loads its words in the language shown (a Learn
 * level's own words, a Docs page's Thai twin); the function it returns lets go. Nothing is held
 * once the words are shown.
 */
export function holdWords(): () => void {
  if (!waiting()) return () => {};
  holds += 1;
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    holds -= 1;
    settle();
  };
}

/** For tests: forget what this page has shown and held. */
export function resetFirstPaint(): void {
  shown = false;
  holds = 0;
  settling = false;
}
