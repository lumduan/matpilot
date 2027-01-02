'use client';

import { Icon } from '@/components/Icon';
import { useLastPrograms } from '@/hooks/useLastPrograms';
import { useLocale } from '@/hooks/useLocale';
import type { LastProgram } from '@/lib/blocks/last-programs';
import type { ProgramTabState } from '@/lib/blocks/program-file';
import { tinyPicture } from '@/lib/blocks/tiny-picture';
import { describeSavedAt } from './describe';

const ROW = 9;
const WIDTH = 120;

/** A program from far away: its blocks as coloured bars (src/lib/blocks/tiny-picture.ts). */
function TinyProgram({
  workspace,
  colourOf,
}: {
  readonly workspace: object;
  readonly colourOf: (type: string) => string;
}) {
  const bars = tinyPicture(workspace);
  return (
    <svg viewBox={`0 0 ${WIDTH} ${ROW * 9 + 6}`} aria-hidden="true" focusable="false">
      {bars.map((bar, row) => (
        <rect
          key={row}
          x={6 + bar.deep * 10}
          y={4 + row * ROW}
          width={26 + bar.long * 12}
          height={ROW - 1}
          rx={2.5}
          fill={colourOf(bar.type)}
        />
      ))}
    </svg>
  );
}

/**
 * The last programs on this computer, in the Load window (ADR 0031): a card each, with the program
 * seen from far away, its name and when it was put aside. Nothing at all until there is one.
 */
export function LastPrograms({
  now,
  onOpen,
}: {
  /** The program on the page, which is not shown again here. */
  readonly now: () => readonly ProgramTabState[];
  readonly onOpen: (program: LastProgram) => void;
}) {
  const { locale, words } = useLocale();
  const { programs, colourOf, clear } = useLastPrograms(now);
  if (programs.length === 0) return null;
  return (
    <section className="last-programs" aria-labelledby="last-programs-title">
      <div className="last-programs-head">
        <h3 id="last-programs-title">{words('files.last')}</h3>
        <button
          type="button"
          className="button button-small"
          onClick={(event) => {
            if (!window.confirm(words('files.lastClearConfirm'))) return;
            // The button goes with the programs: the keyboard goes on from the window's first one.
            const first = event.currentTarget.closest('dialog')?.querySelector('button');
            clear();
            first?.focus();
          }}
          data-testid="last-programs-clear"
        >
          <Icon name="bin" /> {words('files.lastClear')}
        </button>
      </div>
      <ul data-testid="last-programs">
        {programs.map((program, index) => {
          const when = describeSavedAt(program.at, locale);
          return (
            <li key={index}>
              <button type="button" onClick={() => onOpen(program)} data-testid="last-program">
                <span className="last-program-picture">
                  <TinyProgram workspace={program.tabs[0]!.workspace} colourOf={colourOf} />
                </span>
                <span className="last-program-name">{program.name}</span>{' '}
                <span className="last-program-when">{when}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
