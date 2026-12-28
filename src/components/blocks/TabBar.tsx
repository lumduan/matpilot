'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocale } from '@/hooks/useLocale';
import type { AddTabResult, EditorTab } from '@/lib/blocks/editor';
import type { Refusal } from '@/lib/blocks/program-file';
import type { TabNameCheck } from '@/lib/blocks/tabs';
import { sayRefusal } from './describe';

interface Renaming {
  readonly id: string;
  readonly text: string;
}

/** A name or a new tab refused; `old`: the name the tab keeps, when renaming was left. */
interface TabError {
  readonly refusal: Refusal;
  readonly old: string | null;
}

/**
 * The program's tabs, like a browser's (ADR 0013): main first, then the tabs the user makes.
 * Each tab is a Python file of functions. Tap a tab to open it, + to make one, double-tap (or ✎)
 * to rename it, × to close it.
 */
export function TabBar({
  tabs,
  active,
  problemTabs,
  disabled,
  onSelect,
  onAdd,
  onRename,
  onClose,
  trailing,
}: {
  readonly tabs: readonly EditorTab[];
  readonly active: string;
  /** Tabs with something to fix. */
  readonly problemTabs: ReadonlySet<string>;
  readonly disabled: boolean;
  readonly onSelect: (id: string) => void;
  readonly onAdd: () => AddTabResult;
  readonly onRename: (id: string, text: string) => TabNameCheck;
  readonly onClose: (id: string) => void;
  /** Shown at the right end of the bar (the program's robot). */
  readonly trailing?: ReactNode;
}) {
  const [renaming, setRenamingState] = useState<Renaming | null>(null);
  // What is being renamed right now, also for a blur that fires as the input goes away.
  const current = useRef<Renaming | null>(null);
  const setRenaming = (next: Renaming | null) => {
    current.current = next;
    setRenamingState(next);
  };
  const [error, setError] = useState<TabError | null>(null);
  const { locale, words } = useLocale();
  const errorText =
    error &&
    (error.old === null
      ? sayRefusal(locale, error.refusal)
      : words('tabs.stillCalled', { message: sayRefusal(locale, error.refusal), old: error.old }));
  const input = useRef<HTMLInputElement>(null);
  const mainId = tabs[0]?.id;
  const renamingId = renaming?.id ?? null;

  // Select the whole name when renaming starts, so typing replaces it.
  useEffect(() => {
    if (renamingId === null) return;
    input.current?.focus();
    input.current?.select();
  }, [renamingId]);

  const startRename = (tab: EditorTab) => {
    if (tab.id === mainId || disabled) return;
    setError(null);
    setRenaming({ id: tab.id, text: tab.name });
  };

  /** Enter keeps the input open on a bad name; leaving it keeps the old name. */
  const finishRename = (leaving: boolean) => {
    const editing = current.current;
    if (!editing) return;
    const result = onRename(editing.id, editing.text);
    if (result.ok) {
      setRenaming(null);
      setError(null);
    } else if (leaving) {
      const old = tabs.find((tab) => tab.id === editing.id)?.name ?? '';
      setRenaming(null);
      setError({ refusal: result, old });
    } else {
      setError({ refusal: result, old: null });
    }
  };

  const add = () => {
    const result = onAdd();
    if (result.ok) {
      setError(null);
      setRenaming({ id: result.tab.id, text: result.tab.name });
    } else {
      setError({ refusal: result, old: null });
    }
  };

  return (
    <div className="block-tabs-bar">
      {/* The tabs, and after them the trailing things (the program's robot, the blocks' language
          button): on one line when they fit, else the trailing ones on a line above the tabs. */}
      <div className="block-tabs-row">
        {/* A group, not a tablist: a tablist may hold only tabs, and this row also has the pencil,
            the cross and the +, which a screen reader would then leave out or miscount. */}
        <div className="block-tabs" role="group" aria-label={words('tabs.label')}>
          {tabs.map((tab) => {
            const isActive = tab.id === active;
            const isMain = tab.id === mainId;
            if (renaming?.id === tab.id) {
              return (
                <div key={tab.id} className="block-tab" data-active="true">
                  <input
                    ref={input}
                    className="block-tab-input"
                    value={renaming.text}
                    maxLength={20}
                    aria-label={words('tabs.name')}
                    spellCheck={false}
                    autoCapitalize="none"
                    autoComplete="off"
                    onChange={(event) => setRenaming({ id: tab.id, text: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        finishRename(false);
                      } else if (event.key === 'Escape') {
                        event.preventDefault();
                        setRenaming(null);
                        setError(null);
                      }
                    }}
                    onBlur={() => finishRename(true)}
                    data-testid="tab-name-input"
                  />
                </div>
              );
            }
            return (
              <div key={tab.id} className="block-tab" data-active={isActive}>
                <button
                  type="button"
                  className="block-tab-name"
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => onSelect(tab.id)}
                  onDoubleClick={() => startRename(tab)}
                  title={
                    isMain ? words('tabs.mainTitle') : words('tabs.tabTitle', { name: tab.name })
                  }
                  data-testid={`tab-${tab.name}`}
                >
                  {tab.name}
                  {problemTabs.has(tab.id) && (
                    <span className="block-tab-problem">
                      <span className="visually-hidden"> {words('tabs.toFix')}</span>
                    </span>
                  )}
                </button>
                {isActive && !isMain && (
                  <>
                    <button
                      type="button"
                      className="block-tab-icon"
                      onClick={() => startRename(tab)}
                      disabled={disabled}
                      title={words('tabs.renameTitle')}
                      data-testid="tab-rename"
                    >
                      <PencilIcon />
                      <span className="visually-hidden">
                        {words('tabs.rename', { name: tab.name })}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="block-tab-icon"
                      onClick={() => {
                        setError(null);
                        onClose(tab.id);
                      }}
                      disabled={disabled}
                      title={words('tabs.closeTitle')}
                      data-testid="tab-close"
                    >
                      <CrossIcon />
                      <span className="visually-hidden">
                        {words('tabs.close', { name: tab.name })}
                      </span>
                    </button>
                  </>
                )}
              </div>
            );
          })}
          <button
            type="button"
            className="block-tab-add"
            onClick={add}
            disabled={disabled}
            title={words('tabs.newTitle')}
            data-testid="tab-add"
          >
            <PlusIcon />
            <span className="visually-hidden">{words('tabs.new')}</span>
          </button>
        </div>
        {trailing && <div className="block-tabs-trailing">{trailing}</div>}
      </div>
      {errorText && (
        <p className="block-tabs-error" role="alert" data-testid="tab-error">
          {errorText}
        </p>
      )}
    </div>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        d="M8 3v10M3 8h10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path
        d="M4 4l8 8M12 4l-8 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path
        d="M10.5 3 13 5.5 6 12.5H3.5V10z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
