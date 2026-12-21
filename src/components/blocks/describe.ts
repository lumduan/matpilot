import { GitHubError } from '@/lib/github/client';
import type { FileKind } from '@/lib/github/files';
import type { Locale } from '@/lib/i18n/locales';
import type { WordKey, Words } from '@/lib/i18n/words';
import { say, type Said } from '@/lib/learn/said';

/** A sentence in the language shown (ADR 0029): a key of the word tables with its slots. */
export function sayIn(locale: Locale, said: Said): string {
  return say(said, { locale, label: (english) => english, version: (_, english) => english });
}

/** Something refused, in the language shown: its words when it has them, else its message. */
export const sayRefusal = (
  locale: Locale,
  refusal: { readonly message: string; readonly said?: Said | null },
): string => (refusal.said ? sayIn(locale, refusal.said) : refusal.message);

/**
 * How dates and times are written in each language shown, as BackupPanel writes them: not the
 * browser's own language, which may differ from the page's. The time zone stays the browser's.
 */
const DATE_LOCALES: Readonly<Record<Locale, string>> = { en: 'en-GB', th: 'th-TH' };

/** A message for the user from anything a GitHub call threw, in the language shown. */
export function describeGitHubError(error: unknown, locale: Locale = 'en'): string {
  if (error instanceof GitHubError) {
    const message = error.said ? sayIn(locale, error.said) : error.message;
    if (error.kind === 'rate-limit' && error.retryAt) {
      const time = error.retryAt.toLocaleTimeString(DATE_LOCALES[locale], {
        hour: '2-digit',
        minute: '2-digit',
      });
      return sayIn(locale, { key: 'github.retryAt', values: { message, time } });
    }
    return message;
  }
  return error instanceof Error ? error.message : sayIn(locale, { key: 'github.wrong' });
}

/** The words for a kind of file (a robot, a mat, a level), one or several. */
const NOUNS: Readonly<Record<string, readonly [WordKey, WordKey]>> = {
  robot: ['files.noun.robot', 'files.nouns.robot'],
  mat: ['files.noun.mat', 'files.nouns.mat'],
  level: ['files.noun.level', 'files.nouns.level'],
};

/** "robot", or "robots" when `several`, in the language shown. */
export function kindNoun(words: Words, kind: FileKind, several = false): string {
  const keys = NOUNS[kind.noun];
  if (!keys) return several ? `${kind.noun}s` : kind.noun;
  return words(several ? keys[1] : keys[0]);
}

/**
 * "6 Nov, 10:42" ("6 พ.ย. 10:42" in Thai): when a program was saved, from its file, in the
 * language shown and the browser's time zone; empty when unknown.
 */
export function describeSavedAt(savedAt: string, locale: Locale): string {
  const time = savedAt ? new Date(savedAt) : null;
  return time && !Number.isNaN(time.getTime())
    ? time.toLocaleString(DATE_LOCALES[locale], {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
}

/**
 * What the Load dialog says once a program file is open: who saved it and when ("saved by Ploy,
 * 6 Nov, 10:42"); only when ("saved on 6 Nov, 10:42") for a file with no name in it, such as one
 * saved before a name was set or Learn's hand-over (../../lib/learn/to-blocks.ts); and neither
 * when the file says neither. The time is written in `locale`, the language shown.
 */
export function openedSaid(
  file: { readonly name: string; readonly savedBy: string; readonly savedAt: string },
  fromGitHub: boolean,
  locale: Locale,
): Said {
  const { name } = file;
  const by = file.savedBy.trim();
  const when = describeSavedAt(file.savedAt, locale);
  if (by) {
    const saved = when ? `${by}, ${when}` : by;
    return { key: fromGitHub ? 'files.openedGitHubBy' : 'files.openedBy', values: { name, saved } };
  }
  if (when) {
    return { key: fromGitHub ? 'files.openedGitHubOn' : 'files.openedOn', values: { name, when } };
  }
  return { key: fromGitHub ? 'files.openedGitHub' : 'files.opened', values: { name } };
}

/** "2.3 KB", "12.6 MB". */
export function describeSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
