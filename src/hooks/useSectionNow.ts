'use client';

import { useEffect, useState } from 'react';

/**
 * Which of these elements, by id, the reader is at: the last one whose top has passed the upper part
 * of the window, as a chapter is the last heading read. `null` above the first.
 */
export function useSectionNow(ids: readonly string[]): string | null {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    let asked = 0;
    const look = () => {
      asked = 0;
      const line = window.innerHeight * 0.4;
      let last: string | null = null;
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= line) last = id;
      }
      setNow(last);
    };
    // Once for each picture drawn, however many times the window says that it scrolled.
    const soon = () => {
      asked ||= requestAnimationFrame(look);
    };
    soon();
    window.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', soon);
    return () => {
      cancelAnimationFrame(asked);
      window.removeEventListener('scroll', soon);
      window.removeEventListener('resize', soon);
    };
  }, [ids]);
  return now;
}
