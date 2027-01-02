import type { ReactNode } from 'react';
import { BuiltInSpanish } from '@/components/BuiltInSpanish';

/**
 * The pages built in Spanish (ADR 0061 D3), as src/app/th/ has them in Thai (ADR 0048): the site's
 * own, for the readers and the search engines that look for them in Spanish.
 */
export default function SpanishLayout({ children }: { children: ReactNode }) {
  return <BuiltInSpanish>{children}</BuiltInSpanish>;
}
