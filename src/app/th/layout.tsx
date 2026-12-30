import type { ReactNode } from 'react';
import { BuiltInThai } from '@/components/BuiltIn';

/**
 * The pages built in Thai (ADR 0048): the site's own, at a second address, for the readers and the
 * search engines that look for them in Thai. Which pages have one is src/lib/i18n/addresses.ts.
 * scripts/words-preload.mjs puts `<html lang="th">` in each after the build.
 */
export default function ThaiLayout({ children }: { children: ReactNode }) {
  return <BuiltInThai>{children}</BuiltInThai>;
}
