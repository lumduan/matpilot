import type { ReactNode } from 'react';
import { DocsNav } from '@/components/docs/DocsNav';
import { ThaiDocsMain } from '@/components/docs/ThaiDocsMain';

/** The Docs built in Thai: each page is its Thai twin itself (src/components/docs/th/). */
export default function ThaiDocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container container-wide docs">
      <DocsNav />
      <ThaiDocsMain>{children}</ThaiDocsMain>
    </div>
  );
}
