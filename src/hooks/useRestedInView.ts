'use client';

import { useCallback, useState } from 'react';

/** How long a thing must stay in the window to count as looked at: longer than scrolling past it. */
const REST_MS = 800;

/** One watcher for the whole page: the Learn map has some two hundred levels. */
let watcher: IntersectionObserver | null = null;
const resting = new Map<Element, { readonly tell: () => void; timer?: number }>();

function watch(element: Element, tell: () => void): () => void {
  watcher ??= new IntersectionObserver((changes) => {
    for (const { target, isIntersecting } of changes) {
      const one = resting.get(target);
      if (!one) continue;
      window.clearTimeout(one.timer);
      if (isIntersecting) one.timer = window.setTimeout(one.tell, REST_MS);
    }
  });
  resting.set(element, { tell });
  watcher.observe(element);
  return () => {
    window.clearTimeout(resting.get(element)?.timer);
    resting.delete(element);
    watcher?.unobserve(element);
  };
}

/**
 * Whether an element has stayed in the window for a moment, once and for all: what is only scrolled
 * past has not. Give the first to the element as its `ref`.
 */
export function useRestedInView(): [
  (element: Element | null) => (() => void) | undefined,
  boolean,
] {
  const [rested, setRested] = useState(false);
  const ref = useCallback((element: Element | null) => {
    if (!element) return undefined;
    const stop = watch(element, () => {
      setRested(true);
      stop();
    });
    return stop;
  }, []);
  return [ref, rested];
}
