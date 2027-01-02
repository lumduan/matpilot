import type { ReactNode } from 'react';
import { DocsNav } from '@/components/docs/DocsNav';
import { OwnDocsMain } from '@/components/docs/OwnDocsMain';

/** The Docs built in Spanish: each page is its Spanish twin itself (src/components/docs/es/). */
export default function SpanishDocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container container-wide docs">
      <DocsNav />
      <OwnDocsMain built="es">{children}</OwnDocsMain>
    </div>
  );
}
