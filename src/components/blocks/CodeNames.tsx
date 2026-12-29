'use client';

import { useMemo } from 'react';
import { Say } from '@/components/Say';
import { useWords } from '@/hooks/useLocale';
import { hiddenNames, type NamesShown } from '@/lib/blocks/names-shown';

/**
 * Above the Python: which of its names is which of the child's ("block1 = ยกแขน"), for the names
 * nobody could tell from the Python itself (ADR 0046 Q4). Nothing when there is none.
 */
export function CodeNames({ names }: { names: NamesShown | undefined }) {
  const words = useWords();
  const list = useMemo(() => hiddenNames(names), [names]);
  if (list.length === 0) return null;
  return (
    <div className="code-names" data-testid="code-names">
      <span>{words('code.yourNames')}</span>
      <ul>
        {list.map(({ python, block, own }) => {
          const name = <code title={python}>{python}</code>;
          return (
            <li key={`${block ?? ''} ${python}`}>
              {block ? (
                <Say k="code.nameIn" slots={{ name, block: <code title={block}>{block}</code> }} />
              ) : (
                name
              )}{' '}
              = <strong>{own}</strong>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
