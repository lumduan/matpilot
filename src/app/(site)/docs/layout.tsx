import type { ReactNode } from 'react';
import { DocsMain } from '@/components/docs/DocsMain';
import { DocsNav } from '@/components/docs/DocsNav';

/** The Docs: how to use MatPilot, with pictures, for children and the grown-ups helping them. */
export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container container-wide docs">
      <DocsNav />
      <DocsMain>{children}</DocsMain>
    </div>
  );
}
