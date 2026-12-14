'use client';

import { useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useLearners } from '@/hooks/useLearners';
import { useWords } from '@/hooks/useLocale';
import { MAX_LEARNERS, type Learner } from '@/lib/learn/learners';
import { MAX_NAME_LENGTH } from '@/lib/learn/progress';

/** A learner's name as shown: theirs, or "Learner 2" until they have one. */
export function useLearnerLabel(): (learner: Learner, index: number) => string {
  const words = useWords();
  return (learner, index) => learner.name.trim() || words('learners.unnamed', { n: index + 1 });
}

/**
 * "Who is learning?" on the Learn map (ADR 0031, D4): one button per learner on this computer,
 * the one learning pressed; adding a learner, renaming the one learning, and removing them (asked
 * first). Each learner has their own stars and the programs they left in the levels.
 */
export function LearnersPicker() {
  const learners = useLearners();
  const words = useWords();
  const label = useLearnerLabel();
  /** Typing a new learner's name, or the one learning's new name. */
  const [editing, setEditing] = useState<'add' | 'rename' | null>(null);
  const [draft, setDraft] = useState('');
  const current = learners.current;
  const index = Math.max(
    0,
    learners.list.findIndex((each) => each.id === current.id),
  );
  const full = learners.list.length >= MAX_LEARNERS;
  const only = learners.list.length === 1;
  const start = (kind: 'add' | 'rename') => {
    setEditing(kind);
    setDraft(kind === 'rename' ? current.name : '');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const name = draft.trim();
    if (!name) return;
    if (editing === 'add') learners.add(name);
    else if (editing === 'rename') learners.rename(current.id, name);
    setEditing(null);
  };
  const remove = () => {
    if (only) return;
    if (!window.confirm(words('learners.removeConfirm', { name: label(current, index) }))) return;
    learners.remove(current.id);
  };
  return (
    <section className="learners" aria-labelledby="learners-title" data-testid="learners">
      <h3 id="learners-title" className="learners-title">
        <Icon name="person" /> {words('learners.title')}
      </h3>
      <div className="learners-list" role="group" aria-labelledby="learners-title">
        {learners.list.map((learner, k) => (
          <button
            key={learner.id}
            type="button"
            className="learner-chip"
            aria-pressed={learner.id === current.id}
            onClick={() => {
              learners.switchTo(learner.id);
              setEditing(null);
            }}
            disabled={!learners.loaded}
            data-testid={`learner-${k}`}
            data-learner={learner.id}
          >
            <span className="learner-initial" aria-hidden="true">
              {Array.from(label(learner, k))[0]?.toLocaleUpperCase()}
            </span>
            <span className={learner.name.trim() ? undefined : 'learner-unnamed'}>
              {label(learner, k)}
            </span>
          </button>
        ))}
        <button
          type="button"
          className="button button-small"
          onClick={() => start('add')}
          disabled={!learners.loaded || full}
          title={full ? words('learners.full', { n: MAX_LEARNERS }) : undefined}
          data-testid="learners-add"
        >
          <Icon name="plus" /> {words('learners.add')}
        </button>
      </div>
      {editing ? (
        <form className="learners-form" onSubmit={submit} data-testid="learners-form">
          <label>
            <span>
              {editing === 'add'
                ? words('learners.newName')
                : words('learners.renameTo', { name: label(current, index) })}
            </span>
            <input
              value={draft}
              maxLength={MAX_NAME_LENGTH}
              onChange={(event) => setDraft(event.target.value)}
              autoFocus
              autoComplete="off"
              data-testid="learners-name"
            />
          </label>
          <button
            type="submit"
            className="button button-small button-primary"
            disabled={!draft.trim()}
            data-testid="learners-ok"
          >
            {editing === 'add' ? words('learners.addOk') : words('learners.renameOk')}
          </button>
          <button type="button" className="button button-small" onClick={() => setEditing(null)}>
            {words('learners.cancel')}
          </button>
        </form>
      ) : (
        <div className="learners-actions">
          <button
            type="button"
            className="button button-small"
            onClick={() => start('rename')}
            disabled={!learners.loaded}
            data-testid="learners-rename"
          >
            <Icon name="pencil" /> {words('learners.rename', { name: label(current, index) })}
          </button>
          <button
            type="button"
            className="button button-small"
            onClick={remove}
            disabled={!learners.loaded || only}
            title={only ? words('learners.onlyOne') : undefined}
            data-testid="learners-remove"
          >
            {words('learners.remove', { name: label(current, index) })}
          </button>
        </div>
      )}
      <p className="field-hint">{words('learners.about')}</p>
    </section>
  );
}
