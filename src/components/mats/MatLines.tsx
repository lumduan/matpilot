'use client';

import { useState } from 'react';
import { useWords } from '@/hooks/useLocale';
import type { Mat } from '@/lib/mats/mat';
import { chosenLine } from '@/lib/mats/mat';
import {
  LINE_NAME_KEYS,
  lineSetting,
  tooClose,
  MAX_MAT_LINES,
  type MatLine,
  type Rgb,
} from '@/lib/mats/lines';
import { DEFAULT_LINE } from '@/lib/robots/line-program';
import type { RobotProfile } from '@/lib/robots/profile';
import { PanelFold } from './panel-parts';
import { PANEL_COLOURS } from './panel-pictures';

const css = (rgb: Rgb) => `rgb(${rgb.join(', ')})`;

/**
 * "Lines on this mat" on the Mat tab (ADR 0021, section 2): the lines a colour sensor looks for,
 * picked on the mat's picture, with their readings (an estimate from the picture, or measured on
 * the real mat by this robot), and which one the Path tab's moves look for. A row says which line
 * that is; the rest is under it.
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
  const words = useWords();
  const nameOf = (line: MatLine) =>
    LINE_NAME_KEYS[line.name] ? words(LINE_NAME_KEYS[line.name]!) : line.name;
  const chosen = chosenLine(mat);
  const full = mat.lines.length >= MAX_MAT_LINES;
  const [open, setOpen] = useState(false);
  return (
    <section
      className="mats-section mat-lines"
      aria-label={words('lines.title')}
      data-testid="mat-lines"
    >
      <PanelFold
        picture="toLine"
        colour={PANEL_COLOURS.toLine}
        title={words('lines.title')}
        line={chosen ? nameOf(chosen) : words('lines.noneLine')}
        // Open while a line is being picked: what to do, and what went wrong, is said there.
        open={open || picking}
        onToggle={() => {
          if (picking) onPick(false);
          setOpen(!(open || picking));
        }}
        testId="mat-lines-open"
      >
        <p className="field-hint">{words('lines.intro')}</p>
        {mat.lines.length === 0 ? (
          <p className="field-hint" data-testid="mat-lines-none">
            {words('lines.none', { onLine: DEFAULT_LINE.onLine, onMat: DEFAULT_LINE.onMat })}
          </p>
        ) : (
          <ul className="mat-line-list">
            {mat.lines.map((line) => {
              const setting = lineSetting(line, robot?.id ?? null);
              const close = tooClose(setting);
              const isChosen = chosen?.id === line.id;
              return (
                <li
                  key={line.id}
                  className="mat-line"
                  data-chosen={isChosen}
                  data-testid="mat-line"
                >
                  <label className="mat-line-choice">
                    <input
                      type="radio"
                      name="mat-line"
                      checked={isChosen}
                      onChange={() => onChoose(line.id)}
                      aria-label={words('lines.lookFor', { name: nameOf(line) })}
                    />
                    <span className="mat-line-swatches" aria-hidden="true">
                      <span style={{ background: css(line.lineRgb) }} />
                      <span style={{ background: css(line.matRgb) }} />
                    </span>
                    <strong>{nameOf(line)}</strong>
                    <span
                      className={`mat-line-badge mat-line-${setting.source}`}
                      data-testid="mat-line-source"
                    >
                      {setting.source === 'measured'
                        ? words('lines.measured')
                        : words('lines.estimate')}
                    </span>
                  </label>
                  <span className="field-hint mat-line-readings" data-testid="mat-line-readings">
                    {words('lines.readings', { onLine: setting.onLine, onMat: setting.onMat })}
                    {' · '}
                    {setting.reading
                      ? words('lines.reading', {
                          robot: setting.reading.robotName || words('lines.thisRobot'),
                          port: setting.reading.port,
                          date: setting.reading.date,
                        })
                      : words('lines.fromPicture')}
                  </span>
                  {close && (
                    <span
                      className="notice notice-warn mat-line-close"
                      data-testid="mat-line-close"
                    >
                      {words('lines.tooClose', {
                        n: Math.round(Math.abs(setting.onMat - setting.onLine)),
                      })}
                    </span>
                  )}
                  <span className="button-row">
                    <button
                      type="button"
                      className="button button-small"
                      disabled={!robot}
                      title={robot ? undefined : words('lines.placeFirst')}
                      onClick={() => onMeasure(line)}
                      data-testid="mat-line-measure"
                    >
                      {words('lines.measure')}
                    </button>
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => onRemove(line.id)}
                      aria-label={words('lines.remove', { name: nameOf(line) })}
                      data-testid="mat-line-remove"
                    >
                      {words('robots.remove')}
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
            {picking ? words('lines.cancelPick') : words('lines.pick')}
          </button>
        </div>
        {picking && (
          <p className="field-hint" role="status" data-testid="mat-line-picking">
            {words('lines.tapHint')}
          </p>
        )}
        {!canPick && <p className="field-hint">{words('mats.why.picture')}</p>}
        {full && !picking && (
          <p className="field-hint">{words('lines.full', { n: MAX_MAT_LINES })}</p>
        )}
        {pickMessage && (
          <p className="notice notice-warn" role="alert" data-testid="mat-line-message">
            {pickMessage}
          </p>
        )}
      </PanelFold>
    </section>
  );
}
