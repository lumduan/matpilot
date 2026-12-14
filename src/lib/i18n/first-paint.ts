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
 * the next picture shows the Thai words; or after `WORDS_WAIT_MS` whatever happens, so a page that
 * cannot start still shows its English words. English visitors get neither, and without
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

/** The words are shown after this long, in ms, even if the page has not started. */
export const WORDS_WAIT_MS = 3000;

const q = (value: unknown) => JSON.stringify(value);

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
  `w.setTimeout(function(){d.removeAttribute(${q(WORDS_WAIT_ATTRIBUTE)})},${WORDS_WAIT_MS})}`,
  '}catch(e){}',
].join('');

/** The page has drawn its words in the language the script chose. */
let shown = false;
/** Parts of the page still loading their words in that language (`holdWords`). */
let holds = 0;
let settling = false;

const waiting = (): boolean =>
  typeof document !== 'undefined' && document.documentElement.hasAttribute(WORDS_WAIT_ATTRIBUTE);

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
