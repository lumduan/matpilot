import type { ReactNode } from 'react';
import type { Locale } from '@/lib/i18n/locales';

/**
 * A small flag beside each language on the language button and in its list (the maintainer's ask of
 * 2027-01-02): a child finds their language by it before reading a word. For the eye only, never
 * alone: the letters or the name stand beside it, since a flag is a country's and a language is
 * spoken in many. Drawn here, 3:2 and the same size for all, because a system without flags in its
 * emoji font (Windows) shows two letters instead. English has the United Kingdom's, Spanish has
 * Mexico's: its words are written for Latin America (ADR 0061, D1).
 *
 * No `id` in a drawing: the button's flag and the list's stand on one page.
 */
const FLAGS: Readonly<Record<Locale, ReactNode>> = {
  en: (
    <>
      <path fill="#012169" d="M0 0h60v40H0z" />
      <path stroke="#fff" strokeWidth="8" d="m0 0 60 40M60 0 0 40" />
      <path
        fill="#c8102e"
        d="M0 0l30 20h-4.8L0 3.2zM60 40 30 20h4.8L60 36.8zM60 0 30 20v-3.2L55.2 0zM0 40l30-20v3.2L4.8 40z"
      />
      <path stroke="#fff" strokeWidth="13.4" d="M30 0v40M0 20h60" />
      <path stroke="#c8102e" strokeWidth="8" d="M30 0v40M0 20h60" />
    </>
  ),
  th: (
    <>
      <path fill="#a51931" d="M0 0h60v40H0z" />
      <path fill="#f4f5f8" d="M0 6.67h60v26.66H0z" />
      <path fill="#2d2a4a" d="M0 13.33h60v13.34H0z" />
    </>
  ),
  es: (
    <>
      <path fill="#fff" d="M0 0h60v40H0z" />
      <path fill="#006847" d="M0 0h20v40H0z" />
      <path fill="#ce1126" d="M40 0h20v40H40z" />
      <path fill="none" stroke="#3f7d3a" strokeWidth="2.2" d="M23.6 21.5a6.6 6.6 0 0 0 12.8 0" />
      <path
        fill="#8a5a2b"
        d="M31.6 12.6c-1.7-.6-3.2.3-3.3 1.8-2.3.8-3.6 3-3.3 5.8 1.5-.7 2.4-.8 3.4-.5l-1.2 4.5h5.4l-.5-3.6c1.9-1 2.8-3.3 2.4-6.2-1 .9-1.8 1.2-2.8 1.1l1.7-1.3z"
      />
    </>
  ),
};

export function LanguageFlag({ locale }: { locale: Locale }) {
  return (
    <svg className="language-flag" viewBox="0 0 60 40" aria-hidden="true" focusable="false">
      {FLAGS[locale]}
    </svg>
  );
}
