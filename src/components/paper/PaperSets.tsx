'use client';

import { createPortal } from 'react-dom';
import { BlockWordsButton } from '@/components/BlockWordsButton';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { useBlockLanguage } from '@/hooks/useBlockLanguage';
import { useWords } from '@/hooks/useLocale';
import { usePaperPrint } from '@/hooks/usePaperPrint';
import { wordsFor } from '@/lib/i18n/words';
import { PAPER_ADDRESS, PRINT_SETS, SHEET_IDS, type PrintSet } from '@/lib/paper/sheets';
import { Sheet } from './sheets';

const ENGLISH = wordsFor('en');
const SETS = Object.keys(PRINT_SETS) as PrintSet[];

/**
 * The sheets to print (/docs/on-paper, ADR 0053), as they will come out, in two sets with one Print
 * button each. The cards are in the language of the site's blocks: English until “Translate into
 * Thai” beside them, as on every page with blocks (src/lib/i18n/block-words.ts).
 */
export function PaperSets() {
  const words = useWords();
  const { locale, blockLocale } = useBlockLanguage();
  const cards = blockLocale === locale ? words : ENGLISH;
  const { printing, print, canPrint } = usePaperPrint();
  return (
    <div className="paper-sets">
      <BlockWordsButton />
      {SETS.map((set) => (
        <div key={set} className="paper-set" data-testid={`paper-${set}`}>
          <div className="paper-set-head">
            <strong>{words(`paper.set.${set}`)}</strong>
            <span>{words('paper.sheets', { count: PRINT_SETS[set].length })}</span>
            <button
              type="button"
              className={`button ${tonedClass('print')}`}
              onClick={() => print(set)}
              disabled={!canPrint}
              data-testid={`paper-print-${set}`}
            >
              <ButtonPicture name="print" />
              {words('paper.print')}
            </button>
          </div>
          <div className="paper-set-sheets">
            {PRINT_SETS[set].map((id) => (
              <Sheet key={id} id={id} words={words} cards={cards} />
            ))}
          </div>
        </div>
      ))}
      {!canPrint && (
        <p role="status" data-testid="paper-cannot-print">
          {words('paper.print.none', { address: PAPER_ADDRESS })}
        </p>
      )}
      {printing &&
        createPortal(
          <div className="paper-print" data-testid="paper-print">
            {(printing === 'all' ? SHEET_IDS : PRINT_SETS[printing]).map((id) => (
              <div key={id}>
                <Sheet id={id} words={words} cards={cards} />
              </div>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
