import type { ReactNode } from 'react';
import StudioLayout from '@/app/(studio)/layout';

/** The Learn pages in Spanish: the notice of the English ones (src/app/(studio)/layout.tsx). */
export default function SpanishStudioLayout({ children }: { children: ReactNode }) {
  return <StudioLayout>{children}</StudioLayout>;
}
