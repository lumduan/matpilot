'use client';

import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/Dialog';
import { NumberField } from '@/components/robots/NumberField';
import { useWords } from '@/hooks/useLocale';
import type { MatDraft, MatsStore } from '@/hooks/useMats';
import { useSaid } from '@/hooks/useSaid';
import {
  MAT_MAX_MM,
  MAT_MIN_MM,
  MatError,
  cleanMatName,
  matNameFromFileName,
  validMatSize,
} from '@/lib/mats/mat';
import type { PageSize } from '@/lib/mats/pdf-box';
import type { RobotProfile } from '@/lib/robots/profile';
import { RULES_PROFILES } from '@/lib/robots/rules';

const round = (value: number) => Math.round(value * 10) / 10;

/** The mat seen from its corner: with walls standing round it, or flat on the floor. */
function PlacePicture({ walls }: { walls: boolean }) {
  return (
    <svg viewBox="0 0 120 66" aria-hidden="true">
      {walls && <path className="add-mat-wall-back" d="M12 34V22L60 4L108 22V34L60 16Z" />}
      <path className="add-mat-sheet" d="M12 34L60 16L108 34L60 52Z" />
      <path className="add-mat-line" d="M36 43L84 25" />
      {walls && <path className="add-mat-wall" d="M12 34V46L60 64L108 46V34L60 52ZM60 52V64" />}
    </svg>
  );
}

/**
 * Adding a mat (ADR 0016, D5): a PDF's real size comes from the file; a picture's size is typed
 * in. The file stays in this browser.
 */
export function AddMatDialog({
  draft,
  mats,
  robot,
  onClose,
  onAdded,
}: {
  draft: MatDraft;
  mats: MatsStore;
  /** The robot that will stand on it. */
  robot: RobotProfile | null;
  onClose: () => void;
  onAdded: (message: string) => void;
}) {
  const words = useWords();
  const sayIt = useSaid();
  const [name, setName] = useState(matNameFromFileName(draft.file.name));
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<PageSize | null>(draft.kind === 'pdf' ? draft.size : null);
  const aspect = draft.kind === 'image' ? draft.pixelHeight / draft.pixelWidth : 1;
  const [widthMm, setWidthMm] = useState<number | null>(null);
  const [heightMm, setHeightMm] = useState<number | null>(null);
  const [rulesId, setRulesId] = useState<string>('');
  // A mat's PDF is a competition's, which lies on a table with walls; a picture is more often a
  // mat of one's own on the floor.
  const [walls, setWalls] = useState(draft.kind === 'pdf');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      const mat = await mats.create(draft, {
        name: cleanMatName(name) || matNameFromFileName(draft.file.name),
        page,
        ...(draft.kind === 'image' ? { widthMm: widthMm ?? 0, heightMm: heightMm ?? 0 } : {}),
        rulesId: rulesId || null,
        walls,
        robot,
      });
      onAdded(
        words('mats.added', {
          name: mat.name,
          width: round(mat.widthMm),
          height: round(mat.heightMm),
        }),
      );
    } catch (reason) {
      setError(
        reason instanceof MatError
          ? sayIt(reason.said)
          : reason instanceof Error
            ? reason.message
            : String(reason),
      );
    }
  };

  const sizeProblem = {
    key: 'robots.problem.range',
    values: { min: MAT_MIN_MM, max: MAT_MAX_MM, unit: { said: { key: 'robots.unit.mm' } } },
  } as const;
  const sizeOk =
    draft.kind === 'pdf' || (validMatSize(widthMm ?? 0) && validMatSize(heightMm ?? 0));

  return (
    <Dialog title={words('mats.add')} onClose={onClose} testId="add-mat">
      <form className="dialog-form" onSubmit={(event) => void submit(event)}>
        <label className="field">
          <span className="field-label">{words('robots.name')}</span>
          <input
            className="field-input"
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
            data-testid="add-mat-name"
          />
        </label>

        {draft.kind === 'pdf' ? (
          <>
            {draft.pageCount > 1 && (
              <label className="field">
                <span className="field-label">{words('mats.page')}</span>
                <select
                  className="field-input"
                  value={page}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    setPage(next);
                    setSize(null);
                    void draft.pdf.size(next).then(setSize);
                  }}
                  data-testid="add-mat-page"
                >
                  {Array.from({ length: draft.pageCount }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {words('mats.pageOf', { n: i + 1, of: draft.pageCount })}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p className="notice notice-ok" data-testid="add-mat-size">
              {size
                ? words(size.sizeFrom === 'trim' ? 'mats.realSizeTrim' : 'mats.realSizePage', {
                    width: round(size.widthMm),
                    height: round(size.heightMm),
                  })
                : words('mats.measuring')}
            </p>
          </>
        ) : (
          <>
            <p className="field-hint">
              {words('mats.pictureHint', { width: draft.pixelWidth, height: draft.pixelHeight })}
            </p>
            <div className="add-mat-size">
              <NumberField
                label={words('model.change.width')}
                unit={words('robots.unit.mm')}
                value={widthMm}
                optional
                onChange={(value) => {
                  setWidthMm(value);
                  if (value !== null) setHeightMm(round(value * aspect));
                }}
                problem={
                  widthMm !== null && !validMatSize(widthMm) ? sayIt(sizeProblem) : undefined
                }
                testId="add-mat-width"
              />
              <NumberField
                label={words('model.change.height')}
                unit={words('robots.unit.mm')}
                value={heightMm}
                optional
                onChange={setHeightMm}
                problem={
                  heightMm !== null && !validMatSize(heightMm) ? sayIt(sizeProblem) : undefined
                }
                testId="add-mat-height"
              />
            </div>
          </>
        )}

        <fieldset className="add-mat-place">
          <legend className="field-label">{words('mats.lies')}</legend>
          {([true, false] as const).map((each) => (
            <label key={String(each)} className="add-mat-place-choice" data-chosen={walls === each}>
              <input
                type="radio"
                name="mat-lies"
                checked={walls === each}
                onChange={() => setWalls(each)}
                data-testid={each ? 'add-mat-table' : 'add-mat-floor'}
              />
              <PlacePicture walls={each} />
              <span>{words(each ? 'mats.lies.table' : 'mats.lies.floor')}</span>
            </label>
          ))}
        </fieldset>

        <label className="field">
          <span className="field-label">{words('mats.rules')}</span>
          <select
            className="field-input"
            value={rulesId}
            onChange={(event) => setRulesId(event.target.value)}
            data-testid="add-mat-rules"
          >
            <option value="">{words('robots.noRules')}</option>
            {RULES_PROFILES.map((each) => (
              <option key={each.id} value={each.id}>
                {each.name}
              </option>
            ))}
          </select>
        </label>

        <div className="button-row">
          <button
            type="submit"
            className="button button-primary"
            disabled={mats.busy || !sizeOk || (draft.kind === 'pdf' && !size)}
            data-testid="add-mat-save"
          >
            {mats.busy ? words('mats.drawing') : words('mats.addIt')}
          </button>
        </div>
        {error && (
          <p className="notice notice-error" role="alert" data-testid="add-mat-error">
            {error}
          </p>
        )}
        <p className="field-hint">{words('mats.fileStays')}</p>
      </form>
    </Dialog>
  );
}
