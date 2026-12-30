import type { ReactNode } from 'react';
import { InAppNotice } from '@/components/InAppNotice';
import { KeepNotice } from '@/components/KeepNotice';
import { RefusedFile } from '@/components/RefusedFile';

/**
 * Full-window editors (Blocks, Robots, Mats). Each page brings its own top bar and fills the
 * window, so nothing scrolls under the editor. How to use them, the credits and the footer's
 * notices are on the home page and in the Docs (/docs), which the top bar links to.
 *
 * These pages keep a child's work in this browser: one notice says when the browser would not
 * keep it (ADR 0031, D2). Above Learn, a level and the Blocks page another says when the page is
 * open inside an app such as LINE, whose own browser keeps the work apart (ADR 0049).
 */
export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <InAppNotice />
      {children}
      <KeepNotice />
      <RefusedFile />
    </>
  );
}
