import type { ReactNode } from 'react';
import { DocsNav } from '@/components/docs/DocsNav';

/** The Docs built in Thai: each page is its Thai twin itself (src/components/docs/th/). */
export default function ThaiDocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container container-wide docs">
      <DocsNav />
      <main className="docs-main">{children}</main>
    </div>
  );
}
