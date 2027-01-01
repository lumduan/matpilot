'use client';

import { useWords } from '@/hooks/useLocale';
import { plainAddress } from '@/lib/compat/address';

/**
 * Before a box for a key or a token, where the page came over plain http:// from a computer in the
 * room (ADR 0057): nothing proves there that the page is the one that computer sent, so whoever is
 * on the network could change it and take what is typed. Nothing at an https:// address or on that
 * computer itself.
 */
export function KeyNotHere() {
  const words = useWords();
  if (!plainAddress()) return null;
  return (
    <p className="notice notice-warn" role="note" data-testid="key-not-here">
      {words('address.key')}
    </p>
  );
}
