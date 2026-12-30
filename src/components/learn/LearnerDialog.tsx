'use client';

import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/Dialog';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import {
  FACE_EXTRAS,
  GROUNDS,
  HAIR_COLOURS,
  HAIR_STYLES,
  READY_FACES,
  SKINS,
  sameFace,
  type Face,
} from '@/lib/learn/faces';
import { MAX_NAME_LENGTH } from '@/lib/learn/progress';
import { LearnerFace } from './LearnerFace';

/** A row of choices to make a face of one's own from: each shows the face with it, or a colour. */
interface Row {
  readonly part: keyof Face;
  readonly label: WordKey;
  readonly choices: readonly { readonly face: Partial<Face>; readonly colour?: string }[];
}

const ROWS: readonly Row[] = [
  { part: 'hair', label: 'face.hair', choices: HAIR_STYLES.map((hair) => ({ face: { hair } })) },
  {
    part: 'extra',
    label: 'face.extra',
    choices: FACE_EXTRAS.map((extra) => ({ face: { extra } })),
  },
  {
    part: 'skin',
    label: 'face.skin',
    choices: SKINS.map(([colour], skin) => ({ face: { skin }, colour })),
  },
  {
    part: 'hairColour',
    label: 'face.hairColour',
    choices: HAIR_COLOURS.map((colour, hairColour) => ({ face: { hairColour }, colour })),
  },
  {
    part: 'ground',
    label: 'face.ground',
    choices: GROUNDS.map(([colour], ground) => ({ face: { ground }, colour })),
  },
];

/**
 * A learner's face and name (ADR 0031, D4 as amended on 2026-12-29): twelve ready faces, one press
 * each, or one of the child's own from five rows of parts. The name may stay empty: then they are
 * "Learner 2".
 */
export function LearnerDialog({
  title,
  name,
  face,
  unnamed,
  onDone,
  onClose,
}: {
  readonly title: string;
  readonly name: string;
  readonly face: Face;
  /** What they are called without a name, shown in the empty box. */
  readonly unnamed: string;
  readonly onDone: (name: string, face: Face) => void;
  readonly onClose: () => void;
}) {
  const words = useWords();
  const [typed, setTyped] = useState(name);
  const [chosen, setChosen] = useState(face);
  const [own, setOwn] = useState(() => !READY_FACES.some((each) => sameFace(each, face)));
  // On a touch screen the name's box would bring up the keyboard, over the faces.
  const [touch] = useState(() => window.matchMedia('(hover: none)').matches);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onDone(typed.trim(), chosen);
  };
  return (
    <Dialog title={title} onClose={onClose} testId="learner-dialog">
      <form className="face-form" onSubmit={submit}>
        <div className="face-who">
          <span className="face-big" data-testid="face-big">
            <LearnerFace face={chosen} />
          </span>
          <label>
            {words('learners.name')}
            <input
              value={typed}
              maxLength={MAX_NAME_LENGTH}
              placeholder={unnamed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              data-testid="learners-name"
            />
          </label>
        </div>
        {own ? (
          <div className="face-rows" data-testid="face-rows">
            {ROWS.map((row) => (
              <div
                key={row.part}
                className={row.choices[0]!.colour ? 'face-row face-row-colours' : 'face-row'}
                role="group"
                aria-label={words(row.label)}
              >
                {row.choices.map((choice, k) => {
                  const next: Face = { ...chosen, ...choice.face };
                  return (
                    <button
                      key={k}
                      type="button"
                      className={choice.colour ? 'face-choice face-choice-colour' : 'face-choice'}
                      aria-label={words('face.choice', { part: words(row.label), n: k + 1 })}
                      aria-pressed={next[row.part] === chosen[row.part]}
                      onClick={() => setChosen(next)}
                      data-testid={`face-${row.part}-${k}`}
                    >
                      {choice.colour ? (
                        <span className="face-colour" style={{ background: choice.colour }} />
                      ) : (
                        <LearnerFace face={next} />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <div
            className="face-ready"
            role="group"
            aria-label={words('face.ready')}
            data-testid="face-ready"
          >
            {READY_FACES.map((each, k) => {
              const on = sameFace(each, chosen);
              return (
                <button
                  key={k}
                  type="button"
                  className="face-choice"
                  aria-label={words('face.choice', { part: words('face.one'), n: k + 1 })}
                  aria-pressed={on}
                  data-autofocus={(touch && on) || undefined}
                  onClick={() => setChosen(each)}
                  data-testid={`face-ready-${k}`}
                >
                  <LearnerFace face={each} />
                </button>
              );
            })}
          </div>
        )}
        <div className="face-end">
          <button
            type="button"
            className="button"
            data-autofocus={(touch && own) || undefined}
            onClick={() => setOwn(!own)}
            data-testid="face-mode"
          >
            {words(own ? 'face.ready' : 'face.own')}
          </button>
          <span>
            <button type="button" className="button" onClick={onClose}>
              {words('learners.cancel')}
            </button>
            <button type="submit" className="button button-primary" data-testid="learners-ok">
              {words('learners.ok')}
            </button>
          </span>
        </div>
      </form>
    </Dialog>
  );
}
