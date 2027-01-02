import type { ReactNode } from 'react';
import { DocsNav } from '@/components/docs/DocsNav';
import { OwnDocsMain } from '@/components/docs/OwnDocsMain';

/** The Docs built in Thai: each page is its Thai twin itself (src/components/docs/th/). */
export default function ThaiDocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container container-wide docs">
      <DocsNav />
      <OwnDocsMain built="th">{children}</OwnDocsMain>
    </div>
  );
}
