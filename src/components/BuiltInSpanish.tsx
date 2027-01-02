'use client';

import { use, type ReactNode } from 'react';
import { BuiltLocale } from '@/hooks/builtLocale';
import { fetchWords } from '@/lib/i18n/tables';

const spanishWords = fetchWords('es');

/**
 * The pages built in Spanish, under `/es/` (ADR 0061 D3), as ./BuiltIn.tsx does the Thai ones. A
 * file of its own: each asks for its language's words as soon as it is loaded.
 */
export function BuiltInSpanish({ children }: { children: ReactNode }) {
  use(spanishWords);
  return <BuiltLocale value="es">{children}</BuiltLocale>;
}
