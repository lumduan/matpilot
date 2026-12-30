'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { PageIcon } from '@/components/PageIcon';
import type { StudioPage } from '@/components/StudioNav';
import { useWords } from '@/hooks/useLocale';

/** Controls a dialog's focus goes to first: something to type in or choose from. */
const FIELDS = [
  '[autofocus]',
  'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
].join(', ');

/**
 * A modal dialog (the browser's own `<dialog>`): it opens when rendered, keeps keyboard focus
 * inside, and closes with ×, Escape, or a click outside it. Render it only while it is open.
 */
export function Dialog({
  title,
  page,
  onClose,
  children,
  testId,
}: {
  readonly title: string;
  /** The page this window's things belong to: its picture stands before the title. */
  readonly page?: StudioPage;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly testId?: string;
}) {
  const words = useWords();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  /** Where the pointer went down: words selected in a text box may end outside the dialog. */
  const pressed = useRef<EventTarget | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // The browser puts the focus on the first control, which is Close. It goes instead to the
    // dialog's first field to type in or choose from, or else to its title, so a screen reader
    // reads it first and Tab goes on from there (accessibility review 2026-12). A control marked
    // `data-autofocus` comes before them all (a lesson clip's Play): React never writes
    // `autofocus` into the page.
    const field =
      dialog.querySelector<HTMLElement>('[data-autofocus]') ??
      [...dialog.querySelectorAll<HTMLElement>(FIELDS)].find(
        (element) => !element.closest('.dialog-header'),
      );
    (field ?? dialog.querySelector<HTMLElement>(`#${CSS.escape(titleId)}`))?.focus();
  }, [titleId]);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onPointerDown={(event) => {
        pressed.current = event.target;
      }}
      onClick={(event) => {
        // A click on the backdrop lands on the <dialog> itself, outside its content.
        if (event.target === event.currentTarget && pressed.current === event.currentTarget) {
          event.currentTarget.close();
        }
      }}
      data-testid={testId}
    >
      <div className="dialog-inner">
        <div className="dialog-header">
          <h2 id={titleId} tabIndex={-1}>
            {page && <PageIcon page={page} />}
            {title}
          </h2>
          <button
            type="button"
            className="icon-button"
            onClick={() => ref.current?.close()}
            title={words('cert.close')}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
              <path
                d="M4 4l8 8M12 4l-8 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            <span className="visually-hidden">{words('cert.close')}</span>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
