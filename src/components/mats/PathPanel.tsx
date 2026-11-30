'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import type { PortName } from '@/lib/blocks/pybricks';
import type { PathSpread } from '@/lib/mats/path-spread';
import type { PathDraft } from '@/lib/mats/path-edit';
import {
  MAX_PATH_ITEMS,
  PATH_LIMITS,
  edgeText,
  stepText,
  targetText,
  type NewItemKind,
  type PathItem,
  type PathPlan,
} from '@/lib/mats/path';
import {
  LINE_EDGES,
  LINE_TARGETS,
  type LineEdge,
  type LineTarget,
} from '@/lib/robots/line-program';

const ADD: readonly { readonly kind: NewItemKind; readonly label: string }[] = [
  { kind: 'forward', label: 'Forward' },
  { kind: 'backward', label: 'Backward' },
  { kind: 'turn', label: 'Turn' },
  { kind: 'wait', label: 'Wait' },
  { kind: 'speed', label: 'Speed' },
  { kind: 'follow', label: 'Follow line' },
  { kind: 'toLine', label: 'To a line' },
  { kind: 'lineUp', label: 'Line up' },
  { kind: 'wall', label: 'Wall' },
];

/** A small picture for each kind of move. */
function MoveIcon({ item }: { item: PathItem }) {
  const shape = (() => {
    switch (item.kind) {
      case 'point':
        return (
          <>
            <circle cx="8" cy="7" r="3.2" />
            <path d="M8 10.5v4" />
          </>
        );
      case 'straight':
        return item.mm < 0 ? <path d="M8 2v11M4 9l4 4 4-4" /> : <path d="M8 14V3M4 7l4-4 4 4" />;
      case 'turn':
        return item.degrees < 0 ? (
          <path d="M12.5 12A5 5 0 1 0 4 5M4 1.5V5h3.5" />
        ) : (
          <path d="M3.5 12A5 5 0 1 1 12 5M12 1.5V5H8.5" />
        );
      case 'wait':
        return (
          <>
            <circle cx="8" cy="8" r="6" />
            <path d="M8 4.5V8l2.5 2" />
          </>
        );
      case 'speed':
        return (
          <>
            <path d="M2.5 12a5.5 5.5 0 1 1 11 0" />
            <path d="M8 12l3-4.5" />
          </>
        );
      case 'lineUp':
        return (
          <>
            <path d="M1.5 2.5h13" strokeWidth="2.5" />
            <rect x="4.5" y="6" width="7" height="8" rx="1" />
          </>
        );
      case 'wall':
        return (
          <>
            <path d="M1.5 14.5h13" strokeWidth="2.5" />
            <rect x="4.5" y="4" width="7" height="8" rx="1" />
          </>
        );
      case 'followBetween':
      case 'follow':
        return (
          <>
            <path d="M1.5 12c3 0 3-8 6.5-8s3.5 8 6.5 8" strokeWidth="2.5" opacity="0.35" />
            <path d="M1.5 10c3 0 3-7 6.5-7s3.5 7 6.5 7" />
          </>
        );
      case 'toLine':
        return (
          <>
            <path d="M1.5 3h13" strokeWidth="2.5" />
            <path d="M8 14.5V6.5M5 9.5l3-3 3 3" />
          </>
        );
    }
  })();
  return (
    <svg className="path-item-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      {shape}
    </svg>
  );
}

/** A number typed into a move: kept while typing, used when the box is left or Enter pressed. */
function MoveNumber({
  value,
  label,
  min,
  max,
  step,
  onCommit,
  testId,
}: {
  value: number;
  label: string;
  min: number;
  max: number;
  step: number;
  onCommit: (value: number) => void;
  testId: string;
}) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    if (text === null) return;
    const number = Number(text.replace(',', '.'));
    setText(null);
    if (text.trim() !== '' && Number.isFinite(number) && number !== value) onCommit(number);
  };
  return (
    <input
      className="field-input path-number"
      type="number"
      inputMode="decimal"
      min={min}
      max={max}
      step={step}
      aria-label={label}
      value={text ?? String(value)}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit();
        if (event.key === 'Escape') setText(null);
      }}
      data-testid={testId}
    />
  );
}

function Direction({
  backward,
  words,
  label,
  onChange,
  testId,
}: {
  backward: boolean;
  words: readonly [string, string];
  label: string;
  onChange: (backward: boolean) => void;
  testId: string;
}) {
  return (
    <select
      className="field-input path-choice"
      aria-label={label}
      value={backward ? 'back' : 'on'}
      onChange={(event) => onChange(event.target.value === 'back')}
      data-testid={testId}
    >
      <option value="on">{words[0]}</option>
      <option value="back">{words[1]}</option>
    </select>
  );
}

/** One move in the list, with what can be changed about it. */
function MoveRow({
  item,
  number,
  blocks,
  sensorPorts,
  onChange,
}: {
  item: PathItem;
  number: number;
  /** A point's blocks, worked out from where the robot is; null while no robot stands there. */
  blocks: readonly string[] | null;
  /** The robot's colour sensors that look down. */
  sensorPorts: readonly PortName[];
  onChange: (item: PathItem) => void;
}) {
  switch (item.kind) {
    case 'followBetween': {
      const port = (value: PortName, side: 'left' | 'right') => (
        <select
          className="field-input path-choice"
          aria-label={`Move ${number}: the colour sensor on the ${side}`}
          value={value}
          onChange={(event) =>
            onChange({
              ...item,
              [side === 'left' ? 'leftPort' : 'rightPort']: event.target.value as PortName,
            })
          }
          data-testid={`path-between-row-${side}`}
        >
          {(sensorPorts.includes(value) ? sensorPorts : [value, ...sensorPorts]).map((each) => (
            <option key={each} value={each}>
              {each}
            </option>
          ))}
        </select>
      );
      return (
        <span className="path-item-words">
          follow the line between {port(item.leftPort, 'left')} and {port(item.rightPort, 'right')}{' '}
          <select
            className="field-input path-choice"
            aria-label={`Move ${number}: when it stops`}
            value={item.until}
            onChange={(event) => onChange({ ...item, until: event.target.value as 'mm' | 'cross' })}
            data-testid="path-between-row-until"
          >
            <option value="mm">for</option>
            <option value="cross">until both see a crossing line</option>
          </select>
          {item.until === 'mm' && (
            <>
              {' '}
              <MoveNumber
                value={item.mm}
                label={`Move ${number}: how far to follow, in millimetres`}
                {...PATH_LIMITS.followMm}
                step={10}
                onCommit={(mm) => onChange({ ...item, mm })}
                testId="path-between-mm"
              />{' '}
              mm
            </>
          )}
        </span>
      );
    }
    case 'lineUp': {
      const port = (value: PortName, side: 'left' | 'right') => (
        <select
          className="field-input path-choice"
          aria-label={`Move ${number}: the colour sensor on the ${side}`}
          value={value}
          onChange={(event) =>
            onChange({
              ...item,
              [side === 'left' ? 'leftPort' : 'rightPort']: event.target.value as PortName,
            })
          }
          data-testid={`path-lineup-row-${side}`}
        >
          {(sensorPorts.includes(value) ? sensorPorts : [value, ...sensorPorts]).map((each) => (
            <option key={each} value={each}>
              {each}
            </option>
          ))}
        </select>
      );
      return (
        <span className="path-item-words">
          line up on the line going{' '}
          <Direction
            backward={Boolean(item.backward)}
            words={['forward', 'backward']}
            label={`Move ${number}: forward or backward`}
            onChange={(backward) => onChange({ ...item, backward })}
            testId="path-lineup-direction"
          />{' '}
          with {port(item.leftPort, 'left')} on the left and {port(item.rightPort, 'right')} on the
          right
        </span>
      );
    }
    case 'wall':
      return (
        <span className="path-item-words">
          square up on the wall going{' '}
          <Direction
            backward={!item.forward}
            words={['forward', 'backward']}
            label={`Move ${number}: backward or forward into the wall`}
            onChange={(backward) => onChange({ ...item, forward: !backward })}
            testId="path-wall-direction"
          />{' '}
          for{' '}
          <MoveNumber
            value={item.seconds}
            label={`Move ${number}: how long to push, in seconds`}
            {...PATH_LIMITS.wallSeconds}
            step={0.5}
            onCommit={(seconds) => onChange({ ...item, seconds })}
            testId="path-wall-seconds"
          />{' '}
          s
        </span>
      );
    case 'follow': {
      const ports = sensorPorts.includes(item.port) ? sensorPorts : [item.port, ...sensorPorts];
      const stopPorts = ports.filter((port) => port !== item.port);
      return (
        <span className="path-item-words">
          follow the line with{' '}
          <select
            className="field-input path-choice"
            aria-label={`Move ${number}: which colour sensor follows`}
            value={item.port}
            onChange={(event) => onChange({ ...item, port: event.target.value as PortName })}
            data-testid="path-follow-row-port"
          >
            {ports.map((port) => (
              <option key={port} value={port}>
                {port}
              </option>
            ))}
          </select>{' '}
          on its{' '}
          <select
            className="field-input path-choice"
            aria-label={`Move ${number}: which edge of the line`}
            value={item.edge}
            onChange={(event) => onChange({ ...item, edge: event.target.value as LineEdge })}
            data-testid="path-follow-row-edge"
          >
            {LINE_EDGES.map((edge) => (
              <option key={edge} value={edge}>
                {edgeText(edge)}
              </option>
            ))}
          </select>{' '}
          edge{' '}
          <select
            className="field-input path-choice"
            aria-label={`Move ${number}: when it stops`}
            value={item.until === 'cross' && stopPorts.length > 0 ? `cross-${item.stopPort}` : 'mm'}
            onChange={(event) => {
              const value = event.target.value;
              onChange(
                value === 'mm'
                  ? { ...item, until: 'mm' }
                  : { ...item, until: 'cross', stopPort: value.slice(6) as PortName },
              );
            }}
            data-testid="path-follow-row-until"
          >
            <option value="mm">for</option>
            {stopPorts.map((port) => (
              <option key={port} value={`cross-${port}`}>
                until {port} sees the line
              </option>
            ))}
          </select>
          {item.until === 'mm' && (
            <>
              {' '}
              <MoveNumber
                value={item.mm}
                label={`Move ${number}: how far to follow, in millimetres`}
                {...PATH_LIMITS.followMm}
                step={10}
                onCommit={(mm) => onChange({ ...item, mm })}
                testId="path-follow-mm"
              />{' '}
              mm
            </>
          )}
        </span>
      );
    }
    case 'toLine': {
      const ports = sensorPorts.includes(item.port) ? sensorPorts : [item.port, ...sensorPorts];
      return (
        <span className="path-item-words">
          move{' '}
          <Direction
            backward={Boolean(item.backward)}
            words={['forward', 'backward']}
            label={`Move ${number}: forward or backward`}
            onChange={(backward) => onChange({ ...item, backward })}
            testId="path-toline-direction"
          />{' '}
          until{' '}
          <select
            className="field-input path-choice"
            aria-label={`Move ${number}: which colour sensor looks`}
            value={item.port}
            onChange={(event) => onChange({ ...item, port: event.target.value as PortName })}
            data-testid="path-toline-row-port"
          >
            {ports.map((port) => (
              <option key={port} value={port}>
                {port}
              </option>
            ))}
          </select>{' '}
          sees{' '}
          <select
            className="field-input path-choice"
            aria-label={`Move ${number}: what it looks for`}
            value={item.target}
            onChange={(event) => onChange({ ...item, target: event.target.value as LineTarget })}
            data-testid="path-toline-row-target"
          >
            {LINE_TARGETS.map((target) => (
              <option key={target} value={target}>
                {targetText(target)}
              </option>
            ))}
          </select>
        </span>
      );
    }
    case 'point':
      return (
        <>
          <span className="path-item-words">
            drive{' '}
            <Direction
              backward={Boolean(item.backward)}
              words={['forward', 'backward']}
              label={`Move ${number}: drive to the point forward or backward`}
              onChange={(backward) => onChange({ ...item, backward })}
              testId="path-point-direction"
            />{' '}
            to point {number}
          </span>
          <span className="path-item-blocks" data-testid="path-point-blocks">
            {blocks === null
              ? `x ${Math.round(item.xMm)}, y ${Math.round(item.yMm)} mm`
              : blocks.length === 0
                ? 'it is there already: no blocks'
                : blocks.join(' · ')}
          </span>
        </>
      );
    case 'straight':
      return (
        <span className="path-item-words">
          move{' '}
          <Direction
            backward={item.mm < 0}
            words={['forward', 'backward']}
            label={`Move ${number}: forward or backward`}
            onChange={(backward) =>
              onChange({ kind: 'straight', mm: Math.abs(item.mm) * (backward ? -1 : 1) })
            }
            testId="path-straight-direction"
          />{' '}
          <MoveNumber
            value={Math.abs(item.mm)}
            label={`Move ${number}: how far, in millimetres`}
            {...PATH_LIMITS.straightMm}
            step={10}
            onCommit={(mm) => onChange({ kind: 'straight', mm: item.mm < 0 ? -mm : mm })}
            testId="path-straight-mm"
          />{' '}
          mm
        </span>
      );
    case 'turn':
      return (
        <span className="path-item-words">
          turn{' '}
          <Direction
            backward={item.degrees < 0}
            words={['right', 'left']}
            label={`Move ${number}: turn right or left`}
            onChange={(left) =>
              onChange({ kind: 'turn', degrees: Math.abs(item.degrees) * (left ? -1 : 1) })
            }
            testId="path-turn-direction"
          />{' '}
          <MoveNumber
            value={Math.abs(item.degrees)}
            label={`Move ${number}: how far to turn, in degrees`}
            {...PATH_LIMITS.turnDegrees}
            step={5}
            onCommit={(degrees) =>
              onChange({ kind: 'turn', degrees: item.degrees < 0 ? -degrees : degrees })
            }
            testId="path-turn-degrees"
          />
          °
        </span>
      );
    case 'wait':
      return (
        <span className="path-item-words">
          wait{' '}
          <MoveNumber
            value={item.seconds}
            label={`Move ${number}: how long to wait, in seconds`}
            {...PATH_LIMITS.waitSeconds}
            step={0.5}
            onCommit={(seconds) => onChange({ kind: 'wait', seconds })}
            testId="path-wait-seconds"
          />{' '}
          seconds
        </span>
      );
    case 'speed':
      return (
        <span className="path-item-words">
          set movement speed to{' '}
          <MoveNumber
            value={item.percent}
            label={`Move ${number}: the speed, as a share of the top speed`}
            {...PATH_LIMITS.speedPercent}
            step={5}
            onCommit={(percent) => onChange({ kind: 'speed', percent })}
            testId="path-speed-percent"
          />{' '}
          %
        </span>
      );
  }
}

/**
 * The Mats page's Path tab (ADR 0016; its own tab and more moves since 2026-11-10): the list of
 * moves, made by tapping points on the mat (forward or backward) and by adding moves of its own
 * (forward, backward, turn, wait, speed), with exact numbers to type (the bar over the mat,
 * ./PathBar.tsx, changes the same moves with pictures), and what to do with them: run them on the
 * mat, or send them to the Blocks page as blocks.
 */
export function PathPanel({
  plan,
  draft,
  ready,
  clickBackward,
  canUndo,
  sent,
  running,
  onClickBackward,
  onSelect,
  onAdd,
  onChange,
  onMove,
  onRemove,
  onUndo,
  onClear,
  onRun,
  onSend,
  onShowMat,
  sensorPorts,
  toLineWhy,
  wallWhy,
  lineUpWhy,
  spread,
  driftKnown,
  children,
}: {
  plan: PathPlan | null;
  /** The robot's colour sensors that look down. */
  sensorPorts: readonly PortName[];
  /** Why "To a line" cannot be added now, or `null`. */
  toLineWhy: string | null;
  /** Why "Wall" cannot be added now, or `null`. */
  wallWhy: string | null;
  /** Why "Line up" cannot be added now, or `null`. */
  lineUpWhy: string | null;
  /** How sure: pretend runs of the moves (ADR 0021, 14e); `null` while worked out or unknown. */
  spread: PathSpread | null;
  /** The robot's drift is on the Robots page, so how sure can be worked out. */
  driftKnown: boolean;
  draft: PathDraft;
  /** A robot stands on the mat, so the path has a start. */
  ready: boolean;
  /** Clicks on the mat add points the robot drives to backward. */
  clickBackward: boolean;
  canUndo: boolean;
  /** The path was sent to the Blocks page. */
  sent: 'ok' | 'failed' | null;
  /** A run is going. */
  running: boolean;
  onClickBackward: (backward: boolean) => void;
  onSelect: (id: string | null) => void;
  onAdd: (kind: NewItemKind) => void;
  onChange: (id: string, item: PathItem) => void;
  onMove: (id: string, by: -1 | 1) => void;
  onRemove: (id: string) => void;
  onUndo: () => void;
  onClear: () => void;
  onRun: () => void;
  onSend: () => void;
  /** Opens the Mat tab, to choose and place the robot. */
  onShowMat: () => void;
  /** The run's result, when the path was run. */
  children?: ReactNode;
}) {
  const steps = plan?.steps ?? [];
  const items = draft.items;
  const selectedIndex = items.findIndex((each) => each.id === draft.selected);
  const full = items.length >= MAX_PATH_ITEMS;
  return (
    <section className="mats-section path-panel" aria-label="Path" data-testid="path-panel">
      <h2 className="mats-heading">Path</h2>
      {!ready ? (
        <p className="field-hint" data-testid="path-not-ready">
          The path starts where the robot stands: choose a robot and place it on the{' '}
          <button type="button" className="link-button" onClick={onShowMat}>
            Mat
          </button>{' '}
          tab.
        </p>
      ) : (
        <p className="field-hint" data-testid="path-hint">
          Tap on the mat where the robot should drive, point by point, and add moves with the bar
          over the mat. This list shows every move in order: type exact numbers here.
        </p>
      )}
      <div className="path-click" role="group" aria-label="How a click on the mat drives">
        <span className="field-label">A click on the mat drives</span>
        <div className="segmented">
          {[false, true].map((backward) => (
            <button
              key={String(backward)}
              type="button"
              className="segmented-option"
              aria-pressed={clickBackward === backward}
              onClick={() => onClickBackward(backward)}
              data-testid={backward ? 'path-click-backward' : 'path-click-forward'}
            >
              {backward ? 'Backward' : 'Forward'}
            </button>
          ))}
        </div>
      </div>

      {items.length > 0 && (
        <ol className="path-items" data-testid="path-items">
          {items.map((each, index) => {
            const selected = each.id === draft.selected;
            const planned = plan?.items[index];
            const blocks = plan ? (planned?.steps ?? []).map(stepText) : null;
            return (
              <li
                key={each.id}
                className="path-item"
                data-kind={each.item.kind}
                data-selected={selected}
                onFocus={(event) => {
                  // Changing a move highlights it (the number button toggles it itself).
                  const tag = (event.target as HTMLElement).tagName;
                  if (!selected && (tag === 'INPUT' || tag === 'SELECT')) onSelect(each.id);
                }}
                data-testid="path-item"
              >
                <button
                  type="button"
                  className="path-item-number"
                  aria-pressed={selected}
                  aria-label={`Move ${index + 1}${selected ? ', highlighted: new moves go after it' : ': highlight it'}`}
                  onClick={() => onSelect(selected ? null : each.id)}
                  data-testid="path-item-number"
                >
                  {index + 1}
                </button>
                <MoveIcon item={each.item} />
                <span className="path-item-body">
                  <MoveRow
                    item={each.item}
                    number={index + 1}
                    blocks={blocks}
                    sensorPorts={sensorPorts}
                    onChange={(item) => onChange(each.id, item)}
                  />
                  {(each.item.kind === 'toLine' ||
                    each.item.kind === 'follow' ||
                    each.item.kind === 'lineUp' ||
                    each.item.kind === 'followBetween' ||
                    each.item.kind === 'wall') &&
                    blocks && <span className="path-item-blocks">{blocks.join(' · ')}</span>}
                  {planned?.resets && !spread?.unreliable.has(index) && (
                    <span className="path-item-resets" data-testid="path-item-resets">
                      ✓ resets {planned.resets}
                    </span>
                  )}
                  {spread?.unreliable.has(index) && (
                    <span className="path-item-problem" data-testid="path-item-problem">
                      {spread.unreliable.get(index)}
                    </span>
                  )}
                  {spread?.moves[index] && (planned?.steps.length ?? 0) > 0 && (
                    <span className="path-item-sure" data-testid="path-item-sure">
                      9 in 10 within {Math.round(spread.moves[index]!.radiusMm)} mm, facing within ±
                      {spread.moves[index]!.headingDeg.toFixed(1)}°
                    </span>
                  )}
                  {planned?.notes.map((note) => (
                    <span key={note} className="path-item-note" data-testid="path-item-note">
                      {note}
                    </span>
                  ))}
                  {planned?.problems.map((problem) => (
                    <span
                      key={problem}
                      className="path-item-problem"
                      data-testid="path-item-problem"
                    >
                      {problem}
                    </span>
                  ))}
                </span>
                {selected && (
                  <span className="path-item-tools">
                    <button
                      type="button"
                      className="icon-button"
                      disabled={index === 0}
                      onClick={() => onMove(each.id, -1)}
                      aria-label={`Move ${index + 1} up`}
                      data-testid="path-item-up"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      disabled={index === items.length - 1}
                      onClick={() => onMove(each.id, 1)}
                      aria-label={`Move ${index + 1} down`}
                      data-testid="path-item-down"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => onRemove(each.id)}
                      aria-label={`Remove move ${index + 1}`}
                      data-testid="path-item-remove"
                    >
                      ✕
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <div className="path-add" role="group" aria-label="Add a move">
        <span className="field-label">
          Add a move{' '}
          <span className="muted">
            {selectedIndex === -1 || selectedIndex === items.length - 1
              ? 'at the end'
              : `after move ${selectedIndex + 1}`}
          </span>
        </span>
        <div className="button-row">
          {ADD.map((each) => (
            <button
              key={each.kind}
              type="button"
              className="button button-small"
              disabled={
                full ||
                ((each.kind === 'toLine' || each.kind === 'follow') && toLineWhy !== null) ||
                (each.kind === 'wall' && wallWhy !== null) ||
                (each.kind === 'lineUp' && lineUpWhy !== null)
              }
              title={
                each.kind === 'wall'
                  ? (wallWhy ?? undefined)
                  : each.kind === 'lineUp'
                    ? (lineUpWhy ?? undefined)
                    : each.kind === 'toLine' || each.kind === 'follow'
                      ? (toLineWhy ?? undefined)
                      : undefined
              }
              onClick={() => onAdd(each.kind)}
              data-testid={`path-add-${each.kind}`}
            >
              + {each.label}
            </button>
          ))}
        </div>
        {full && <p className="field-hint">A path holds at most {MAX_PATH_ITEMS} moves.</p>}
      </div>

      {items.length > 0 && (
        <div className="path-sure" data-testid="path-sure">
          <h3 className="field-label">How sure</h3>
          {!driftKnown ? (
            <p className="field-hint">
              Give the robot its drift on the Robots page (<strong>Measure on the floor</strong>{' '}
              finds the drift per metre) to see how far off the real robot may be after each move.
            </p>
          ) : !spread ? (
            <p className="field-hint">Working out how sure…</p>
          ) : (
            <>
              <p className="field-hint">
                {spread.runs} pretend runs, each a slightly different robot from its drift, run the
                moves themselves. At the end, 9 in 10 are within:
              </p>
              <dl className="path-sure-compare">
                <dt>
                  With {spread.resets} reset{spread.resets === 1 ? '' : 's'}
                </dt>
                <dd data-testid="path-sure-with">{Math.round(spread.end.withResets)} mm</dd>
                <dt>Without them</dt>
                <dd data-testid="path-sure-without">{Math.round(spread.end.withoutResets)} mm</dd>
              </dl>
              <p className="field-hint">
                “Without them” drives the same path by distance and angle only. Tap a move’s number
                to see its circle on the mat.
              </p>
            </>
          )}
        </div>
      )}
      {items.length > 0 && (
        <p className="field-hint" data-testid="path-length">
          {steps.length} block{steps.length === 1 ? '' : 's'}, {Math.round(plan?.lengthMm ?? 0)} mm
          of driving.
        </p>
      )}
      <div className="button-row">
        <button
          type="button"
          className="button button-small"
          disabled={!canUndo}
          onClick={onUndo}
          data-testid="path-undo"
        >
          Undo
        </button>
        <button
          type="button"
          className="button button-small"
          disabled={items.length === 0}
          onClick={onClear}
          data-testid="path-clear"
        >
          Clear
        </button>
        <button
          type="button"
          className="button button-small"
          disabled={steps.length === 0 || running}
          onClick={onRun}
          data-testid="path-run"
        >
          {running ? 'Running…' : 'Run it on the mat'}
        </button>
        <button
          type="button"
          className="button button-small button-primary"
          disabled={steps.length === 0}
          onClick={onSend}
          data-testid="path-send"
        >
          Send to Blocks
        </button>
      </div>
      {sent === 'ok' && (
        <p className="notice notice-ok" role="status" data-testid="path-sent">
          Sent. Open <Link href="/blocks">Blocks</Link>, choose the tab they go in, and press{' '}
          <strong>Add at the end of …</strong> there.
        </p>
      )}
      {sent === 'failed' && (
        <p className="notice notice-error" role="alert">
          This browser would not keep the path for the Blocks page (its storage is blocked).
        </p>
      )}
      {children}
    </section>
  );
}
