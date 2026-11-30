'use client';

import type { Mat } from '@/lib/mats/mat';
import { chosenLine } from '@/lib/mats/mat';
import { lineSetting, tooClose, MAX_MAT_LINES, type MatLine, type Rgb } from '@/lib/mats/lines';
import { DEFAULT_LINE } from '@/lib/robots/line-program';
import type { RobotProfile } from '@/lib/robots/profile';

const css = (rgb: Rgb) => `rgb(${rgb.join(', ')})`;

/**
 * "Lines on this mat" on the Mat tab (ADR 0021, section 2): the lines a colour sensor looks for,
 * picked on the mat's picture, with their readings (an estimate from the picture, or measured on
 * the real mat by this robot), and which one the Path tab's moves look for.
 */
export function MatLines({
  mat,
  robot,
  picking,
  pickMessage,
  canPick,
  onPick,
  onChoose,
  onRemove,
  onMeasure,
}: {
  mat: Mat;
  robot: RobotProfile | null;
  /** The next tap on the mat picks a line. */
  picking: boolean;
  pickMessage: string | null;
  /** The mat's picture is drawn. */
  canPick: boolean;
  onPick: (picking: boolean) => void;
  onChoose: (id: string) => void;
  onRemove: (id: string) => void;
  onMeasure: (line: MatLine) => void;
}) {
  const chosen = chosenLine(mat);
  const full = mat.lines.length >= MAX_MAT_LINES;
  return (
    <section
      className="mats-section mat-lines"
      aria-label="Lines on this mat"
      data-testid="mat-lines"
    >
      <h2 className="mats-heading">Lines on this mat</h2>
      <p className="field-hint">
        The colour sensor looks for the line chosen here when the robot drives “to a line” on the
        Path tab. Its two readings go into the block “set the line”.
      </p>
      {mat.lines.length === 0 ? (
        <p className="field-hint" data-testid="mat-lines-none">
          No line picked yet: the moves look for a black line on a white mat ({DEFAULT_LINE.onLine}{' '}
          % on the line, {DEFAULT_LINE.onMat} % on the mat, a guess).
        </p>
      ) : (
        <ul className="mat-line-list">
          {mat.lines.map((line) => {
            const setting = lineSetting(line, robot?.id ?? null);
            const close = tooClose(setting);
            const isChosen = chosen?.id === line.id;
            return (
              <li key={line.id} className="mat-line" data-chosen={isChosen} data-testid="mat-line">
                <label className="mat-line-choice">
                  <input
                    type="radio"
                    name="mat-line"
                    checked={isChosen}
                    onChange={() => onChoose(line.id)}
                    aria-label={`The moves look for ${line.name}`}
                  />
                  <span className="mat-line-swatches" aria-hidden="true">
                    <span style={{ background: css(line.lineRgb) }} />
                    <span style={{ background: css(line.matRgb) }} />
                  </span>
                  <strong>{line.name}</strong>
                  <span
                    className={`mat-line-badge mat-line-${setting.source}`}
                    data-testid="mat-line-source"
                  >
                    {setting.source === 'measured' ? 'measured' : 'estimate'}
                  </span>
                </label>
                <span className="field-hint mat-line-readings" data-testid="mat-line-readings">
                  on the line {setting.onLine} % · on the mat {setting.onMat} %
                  {setting.reading
                    ? ` · ${setting.reading.robotName || 'this robot'}, sensor ${setting.reading.port}, ${setting.reading.date}`
                    : ' · from the picture'}
                </span>
                {close && (
                  <span className="notice notice-warn mat-line-close" data-testid="mat-line-close">
                    The sensor may not tell this line from the mat: the readings are only{' '}
                    {Math.round(Math.abs(setting.onMat - setting.onLine))} points apart. Try a
                    darker line, or measure on the real mat.
                  </span>
                )}
                <span className="button-row">
                  <button
                    type="button"
                    className="button button-small"
                    disabled={!robot}
                    title={robot ? undefined : 'Place a robot on the mat first'}
                    onClick={() => onMeasure(line)}
                    data-testid="mat-line-measure"
                  >
                    Measure on the real mat
                  </button>
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => onRemove(line.id)}
                    aria-label={`Remove ${line.name}`}
                    data-testid="mat-line-remove"
                  >
                    Remove
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="button-row">
        <button
          type="button"
          className="button button-small"
          aria-pressed={picking}
          disabled={!canPick || (full && !picking)}
          onClick={() => onPick(!picking)}
          data-testid="mat-line-pick"
        >
          {picking ? 'Cancel picking' : '+ Pick a line'}
        </button>
      </div>
      {picking && (
        <p className="field-hint" role="status" data-testid="mat-line-picking">
          Tap the line on the mat, near where it meets the mat around it.
        </p>
      )}
      {!canPick && <p className="field-hint">The mat’s picture is still being drawn.</p>}
      {full && !picking && <p className="field-hint">A mat holds at most {MAX_MAT_LINES} lines.</p>}
      {pickMessage && (
        <p className="notice notice-warn" role="alert" data-testid="mat-line-message">
          {pickMessage}
        </p>
      )}
    </section>
  );
}
