import type { ReactNode } from 'react';
import { KeepNotice } from '@/components/KeepNotice';

/**
 * Full-window editors (Blocks, Robots, Mats). Each page brings its own top bar and fills the
 * window, so nothing scrolls under the editor. How to use them, the credits and the footer's
 * notices are on the home page and in the Docs (/docs), which the top bar links to.
 *
 * These pages keep a child's work in this browser: one notice says when the browser would not
 * keep it (ADR 0031, D2).
 */
export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <KeepNotice />
    </>
  );
}
