'use client';

/**
 * On the "not found" page: if the address is a page that moved (src/lib/moved.ts), go there at
 * once, keeping what follows the path; otherwise nothing.
 */
import { useEffect } from 'react';
import { movedTo } from '@/lib/moved';

export function MovedPage() {
  useEffect(() => {
    const next = movedTo(window.location.pathname);
    if (next) window.location.replace(`${next}${window.location.search}${window.location.hash}`);
  }, []);
  return null;
}
