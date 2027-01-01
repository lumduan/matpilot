'use client';

import { useWords } from '@/hooks/useLocale';

/**
 * The first stop of the Tab key on a page with blocks, seen only while it is there: straight to the
 * blocks one can take, from where Blockly's own keys go on (Docs › Blocks, "With the keys"). Without
 * it they were 30 presses of Tab away in a level, and 26 on the Blocks page (2026-12-31).
 */
export function SkipToBlocks() {
  const words = useWords();
  return (
    <button type="button" className="skip-link" onClick={goToBlocks} data-testid="skip-to-blocks">
      {words('nav.skipToBlocks')}
    </button>
  );
}

/**
 * The Blocks page's search box, its categories' first row; in a level, the blocks it gives. Each tab
 * of a program has a box of its own, and only the open one's can be gone to.
 */
function goToBlocks() {
  const places = document.querySelectorAll<HTMLElement | SVGElement>(
    '[data-testid="block-search"], .learn-workspace .blocklyWorkspace[tabindex="0"]',
  );
  [...places].find((place) => !place.closest('[inert]'))?.focus();
}
