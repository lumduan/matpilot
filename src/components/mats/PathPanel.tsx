'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Say } from '@/components/Say';
import { useWordsAsBlocks, useWords } from '@/hooks/useLocale';
import { RunButtons } from './MatRunPanel';
import type { PortName } from '@/lib/blocks/pybricks';
import { phrase, sayPhrase } from '@/lib/i18n/phrase';
import type { WordKey } from '@/lib/i18n/words';
import type { PathSpread } from '@/lib/mats/path-spread';
import type { PathDraft } from '@/lib/mats/path-edit';
import {
  MAX_PATH_ITEMS,
  PATH_LIMITS,
  stepPhrase,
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

const ADD: readonly { readonly kind: NewItemKind; readonly label: WordKey }[] = [
  { kind: 'forward', label: 'path.bar.forward' },
  { kind: 'backward', label: 'path.bar.backward' },
  { kind: 'turn', label: 'path.bar.turn' },
  { kind: 'wait', label: 'path.bar.wait' },
  { kind: 'speed', label: 'path.bar.speed' },
  { kind: 'follow', label: 'path.bar.follow' },
  { kind: 'toLine', label: 'path.bar.toLine' },
  { kind: 'lineUp', label: 'path.bar.lineUp' },
  { kind: 'wall', label: 'path.bar.wall' },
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
  // The moves' own words are the blocks' words, in the language the blocks are shown in (ADR
  // 0029, D5 step 3 as amended); what is said about them is in the page's.
  const words = useWords();
  const blockWords = useWordsAsBlocks();
  const ways = [blockWords('path.forward'), blockWords('path.backward')] as const;
  const sensorOn = (side: 'left' | 'right') =>
    words(side === 'left' ? 'path.sensorOnLeft' : 'path.sensorOnRight', { n: number });
  switch (item.kind) {
    case 'followBetween': {
      const port = (value: PortName, side: 'left' | 'right') => (
        <select
          className="field-input path-choice"
          aria-label={sensorOn(side)}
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
          <Say
            words={blockWords}
            k="path.row.between"
            slots={{
              left: port(item.leftPort, 'left'),
              right: port(item.rightPort, 'right'),
              until: (
                <>
                  <select
                    className="field-input path-choice"
                    aria-label={words('path.whenStops', { n: number })}
                    value={item.until}
                    onChange={(event) =>
                      onChange({ ...item, until: event.target.value as 'mm' | 'cross' })
                    }
                    data-testid="path-between-row-until"
                  >
                    <option value="mm">{blockWords('path.row.for')}</option>
                    <option value="cross">{blockWords('path.row.untilBoth')}</option>
                  </select>
                  {item.until === 'mm' && (
                    <>
                      {' '}
                      <MoveNumber
                        value={item.mm}
                        label={words('path.howFarFollow', { n: number })}
                        {...PATH_LIMITS.followMm}
                        step={10}
                        onCommit={(mm) => onChange({ ...item, mm })}
                        testId="path-between-mm"
                      />{' '}
                      mm
                    </>
                  )}
                </>
              ),
            }}
          />
        </span>
      );
    }
    case 'lineUp': {
      const port = (value: PortName, side: 'left' | 'right') => (
        <select
          className="field-input path-choice"
          aria-label={sensorOn(side)}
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
          <Say
            words={blockWords}
            k="path.step.lineUp"
            slots={{
              way: (
                <Direction
                  backward={Boolean(item.backward)}
                  words={ways}
                  label={words('path.forwardOrBackward', { n: number })}
                  onChange={(backward) => onChange({ ...item, backward })}
                  testId="path-lineup-direction"
                />
              ),
              left: port(item.leftPort, 'left'),
              right: port(item.rightPort, 'right'),
            }}
          />
        </span>
      );
    }
    case 'wall':
      return (
        <span className="path-item-words">
          <Say
            words={blockWords}
            k="path.row.wall"
            slots={{
              way: (
                <Direction
                  backward={!item.forward}
                  words={ways}
                  label={words('path.intoWall', { n: number })}
                  onChange={(backward) => onChange({ ...item, forward: !backward })}
                  testId="path-wall-direction"
                />
              ),
              s: (
                <MoveNumber
                  value={item.seconds}
                  label={words('path.howLongPush', { n: number })}
                  {...PATH_LIMITS.wallSeconds}
                  step={0.5}
                  onCommit={(seconds) => onChange({ ...item, seconds })}
                  testId="path-wall-seconds"
                />
              ),
            }}
          />
        </span>
      );
    case 'follow': {
      const ports = sensorPorts.includes(item.port) ? sensorPorts : [item.port, ...sensorPorts];
      const stopPorts = ports.filter((port) => port !== item.port);
      return (
        <span className="path-item-words">
          <Say
            words={blockWords}
            k="path.row.follow"
            slots={{
              port: (
                <select
                  className="field-input path-choice"
                  aria-label={words('path.whichFollows', { n: number })}
                  value={item.port}
                  onChange={(event) => onChange({ ...item, port: event.target.value as PortName })}
                  data-testid="path-follow-row-port"
                >
                  {ports.map((port) => (
                    <option key={port} value={port}>
                      {port}
                    </option>
                  ))}
                </select>
              ),
              edge: (
                <select
                  className="field-input path-choice"
                  aria-label={words('path.whichEdge', { n: number })}
                  value={item.edge}
                  onChange={(event) => onChange({ ...item, edge: event.target.value as LineEdge })}
                  data-testid="path-follow-row-edge"
                >
                  {LINE_EDGES.map((edge) => (
                    <option key={edge} value={edge}>
                      {blockWords(edge === 'LEFT' ? 'path.edge.left' : 'path.edge.right')}
                    </option>
                  ))}
                </select>
              ),
              until: (
                <>
                  <select
                    className="field-input path-choice"
                    aria-label={words('path.whenStops', { n: number })}
                    value={
                      item.until === 'cross' && stopPorts.length > 0
                        ? `cross-${item.stopPort}`
                        : 'mm'
                    }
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
                    <option value="mm">{blockWords('path.row.for')}</option>
                    {stopPorts.map((port) => (
                      <option key={port} value={`cross-${port}`}>
                        {blockWords('path.row.untilSees', { port })}
                      </option>
                    ))}
                  </select>
                  {item.until === 'mm' && (
                    <>
                      {' '}
                      <MoveNumber
                        value={item.mm}
                        label={words('path.howFarFollow', { n: number })}
                        {...PATH_LIMITS.followMm}
                        step={10}
                        onCommit={(mm) => onChange({ ...item, mm })}
                        testId="path-follow-mm"
                      />{' '}
                      mm
                    </>
                  )}
                </>
              ),
            }}
          />
        </span>
      );
    }
    case 'toLine': {
      const ports = sensorPorts.includes(item.port) ? sensorPorts : [item.port, ...sensorPorts];
      return (
        <span className="path-item-words">
          <Say
            words={blockWords}
            k="path.step.toLine"
            slots={{
              way: (
                <Direction
                  backward={Boolean(item.backward)}
                  words={ways}
                  label={words('path.forwardOrBackward', { n: number })}
                  onChange={(backward) => onChange({ ...item, backward })}
                  testId="path-toline-direction"
                />
              ),
              port: (
                <select
                  className="field-input path-choice"
                  aria-label={words('path.whichLooks', { n: number })}
                  value={item.port}
                  onChange={(event) => onChange({ ...item, port: event.target.value as PortName })}
                  data-testid="path-toline-row-port"
                >
                  {ports.map((port) => (
                    <option key={port} value={port}>
                      {port}
                    </option>
                  ))}
                </select>
              ),
              what: (
                <select
                  className="field-input path-choice"
                  aria-label={words('path.looksFor', { n: number })}
                  value={item.target}
                  onChange={(event) =>
                    onChange({ ...item, target: event.target.value as LineTarget })
                  }
                  data-testid="path-toline-row-target"
                >
                  {LINE_TARGETS.map((target) => (
                    <option key={target} value={target}>
                      {blockWords(`path.target.${target}`)}
                    </option>
                  ))}
                </select>
              ),
            }}
          />
        </span>
      );
    }
    case 'point':
      return (
        <>
          <span className="path-item-words">
            <Say
              words={blockWords}
              k="path.row.point"
              slots={{
                n: number,
                way: (
                  <Direction
                    backward={Boolean(item.backward)}
                    words={ways}
                    label={words('path.toPointHow', { n: number })}
                    onChange={(backward) => onChange({ ...item, backward })}
                    testId="path-point-direction"
                  />
                ),
              }}
            />
          </span>
          <span className="path-item-blocks" data-testid="path-point-blocks">
            {blocks === null
              ? words('path.pointAt', { x: Math.round(item.xMm), y: Math.round(item.yMm) })
              : blocks.length === 0
                ? words('path.thereAlready')
                : blocks.join(' · ')}
          </span>
        </>
      );
    case 'straight':
      return (
        <span className="path-item-words">
          <Say
            words={blockWords}
            k="path.step.straight"
            slots={{
              way: (
                <Direction
                  backward={item.mm < 0}
                  words={ways}
                  label={words('path.forwardOrBackward', { n: number })}
                  onChange={(backward) =>
                    onChange({ kind: 'straight', mm: Math.abs(item.mm) * (backward ? -1 : 1) })
                  }
                  testId="path-straight-direction"
                />
              ),
              mm: (
                <MoveNumber
                  value={Math.abs(item.mm)}
                  label={words('path.howFar', { n: number })}
                  {...PATH_LIMITS.straightMm}
                  step={10}
                  onCommit={(mm) => onChange({ kind: 'straight', mm: item.mm < 0 ? -mm : mm })}
                  testId="path-straight-mm"
                />
              ),
            }}
          />
        </span>
      );
    case 'turn':
      return (
        <span className="path-item-words">
          <Say
            words={blockWords}
            k="path.step.turn"
            slots={{
              side: (
                <Direction
                  backward={item.degrees < 0}
                  words={[blockWords('path.edge.right'), blockWords('path.edge.left')]}
                  label={words('path.rightOrLeft', { n: number })}
                  onChange={(left) =>
                    onChange({ kind: 'turn', degrees: Math.abs(item.degrees) * (left ? -1 : 1) })
                  }
                  testId="path-turn-direction"
                />
              ),
              deg: (
                <MoveNumber
                  value={Math.abs(item.degrees)}
                  label={words('path.howFarTurn', { n: number })}
                  {...PATH_LIMITS.turnDegrees}
                  step={5}
                  onCommit={(degrees) =>
                    onChange({ kind: 'turn', degrees: item.degrees < 0 ? -degrees : degrees })
                  }
                  testId="path-turn-degrees"
                />
              ),
            }}
          />
        </span>
      );
    case 'wait':
      return (
        <span className="path-item-words">
          <Say
            words={blockWords}
            k="path.step.wait"
            slots={{
              s: (
                <MoveNumber
                  value={item.seconds}
                  label={words('path.howLongWait', { n: number })}
                  {...PATH_LIMITS.waitSeconds}
                  step={0.5}
                  onCommit={(seconds) => onChange({ kind: 'wait', seconds })}
                  testId="path-wait-seconds"
                />
              ),
            }}
          />
        </span>
      );
    case 'speed':
      return (
        <span className="path-item-words">
          <Say
            words={blockWords}
            k="path.step.speed"
            slots={{
              n: (
                <MoveNumber
                  value={item.percent}
                  label={words('path.speedShare', { n: number })}
                  {...PATH_LIMITS.speedPercent}
                  step={5}
                  onCommit={(percent) => onChange({ kind: 'speed', percent })}
                  testId="path-speed-percent"
                />
              ),
            }}
          />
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
  settling,
  onClickBackward,
  onSelect,
  onAdd,
  onChange,
  onMove,
  onRemove,
  onUndo,
  onClear,
  onRun,
  onStop,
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
  /** A run is being worked out: Stop ends it. */
  running: boolean;
  /** A run was stopped, or worked out, a moment ago: Run waits. */
  settling: boolean;
  onClickBackward: (backward: boolean) => void;
  onSelect: (id: string | null) => void;
  onAdd: (kind: NewItemKind) => void;
  onChange: (id: string, item: PathItem) => void;
  onMove: (id: string, by: -1 | 1) => void;
  onRemove: (id: string) => void;
  onUndo: () => void;
  onClear: () => void;
  onRun: () => void;
  onStop: () => void;
  onSend: () => void;
  /** Opens the Mat tab, to choose and place the robot. */
  onShowMat: () => void;
  /** The run's result, when the path was run. */
  children?: ReactNode;
}) {
  const words = useWords();
  const blockWords = useWordsAsBlocks();
  const steps = plan?.steps ?? [];
  const items = draft.items;
  const selectedIndex = items.findIndex((each) => each.id === draft.selected);
  const full = items.length >= MAX_PATH_ITEMS;
  return (
    <section
      className="mats-section path-panel"
      aria-label={words('mats.tab.path')}
      data-testid="path-panel"
    >
      <h2 className="mats-heading">{words('mats.tab.path')}</h2>
      {!ready ? (
        <p className="field-hint" data-testid="path-not-ready">
          <Say
            k="path.notReady"
            slots={{
              mat: (
                <button type="button" className="link-button" onClick={onShowMat}>
                  {words('mats.tab.mat')}
                </button>
              ),
            }}
          />
        </p>
      ) : (
        <p className="field-hint" data-testid="path-hint">
          {words('path.panelHint')}
        </p>
      )}
      <div className="path-click" role="group" aria-label={words('path.clickHow')}>
        <span className="field-label">{words('path.clickDrives')}</span>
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
              {backward ? words('path.bar.backward') : words('path.bar.forward')}
            </button>
          ))}
        </div>
      </div>

      {items.length > 0 && (
        <ol className="path-items" data-testid="path-items">
          {items.map((each, index) => {
            const selected = each.id === draft.selected;
            const planned = plan?.items[index];
            const blocks = plan
              ? (planned?.steps ?? []).map((step) => sayPhrase(blockWords, stepPhrase(step)))
              : null;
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
                  aria-label={words(selected ? 'path.numberSelected' : 'path.numberSelect', {
                    n: index + 1,
                  })}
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
                      {sayPhrase(words, phrase('path.resets', { what: planned.resets }))}
                    </span>
                  )}
                  {spread?.unreliable.has(index) && (
                    <span className="path-item-problem" data-testid="path-item-problem">
                      {sayPhrase(words, spread.unreliable.get(index)!)}
                    </span>
                  )}
                  {spread?.moves[index] && (planned?.steps.length ?? 0) > 0 && (
                    <span className="path-item-sure" data-testid="path-item-sure">
                      {words('path.sure', {
                        mm: Math.round(spread.moves[index]!.radiusMm),
                        deg: spread.moves[index]!.headingDeg.toFixed(1),
                      })}
                    </span>
                  )}
                  {planned?.notes.map((note) => (
                    <span key={note.key} className="path-item-note" data-testid="path-item-note">
                      {sayPhrase(words, note)}
                    </span>
                  ))}
                  {planned?.problems.map((problem, n) => (
                    <span
                      key={`${n}-${problem.key}`}
                      className="path-item-problem"
                      data-testid="path-item-problem"
                    >
                      {sayPhrase(words, problem)}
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
                      aria-label={words('path.up', { n: index + 1 })}
                      data-testid="path-item-up"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      disabled={index === items.length - 1}
                      onClick={() => onMove(each.id, 1)}
                      aria-label={words('path.down', { n: index + 1 })}
                      data-testid="path-item-down"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => onRemove(each.id)}
                      aria-label={words('path.remove', { n: index + 1 })}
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

      <div className="path-add" role="group" aria-label={words('path.addMove')}>
        <span className="field-label">
          {words('path.addMove')}{' '}
          <span className="muted">
            {selectedIndex === -1 || selectedIndex === items.length - 1
              ? words('path.atEnd')
              : words('path.afterMove', { n: selectedIndex + 1 })}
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
              + {words(each.label)}
            </button>
          ))}
        </div>
        {full && <p className="field-hint">{words('path.full', { n: MAX_PATH_ITEMS })}</p>}
      </div>

      {items.length > 0 && (
        <div className="path-sure" data-testid="path-sure">
          <h3 className="field-label">{words('path.howSure')}</h3>
          {!driftKnown ? (
            <p className="field-hint">
              <Say
                k="path.noDrift"
                slots={{ button: <strong>{words('robots.help.floor')}</strong> }}
              />
            </p>
          ) : !spread ? (
            <p className="field-hint">{words('path.workingOut')}</p>
          ) : (
            <>
              <p className="field-hint">{words('path.pretendRuns', { n: spread.runs })}</p>
              <dl className="path-sure-compare">
                <dt>
                  {words(spread.resets === 1 ? 'path.withReset' : 'path.withResets', {
                    n: spread.resets,
                  })}
                </dt>
                <dd data-testid="path-sure-with">
                  {words('check.mm', { n: Math.round(spread.end.withResets) })}
                </dd>
                <dt>{words('path.withoutResets')}</dt>
                <dd data-testid="path-sure-without">
                  {words('check.mm', { n: Math.round(spread.end.withoutResets) })}
                </dd>
              </dl>
              <p className="field-hint">{words('path.withoutHint')}</p>
            </>
          )}
        </div>
      )}
      {items.length > 0 && (
        <p className="field-hint" data-testid="path-length">
          {words(steps.length === 1 ? 'path.lengthOne' : 'path.lengthMany', {
            n: steps.length,
            mm: Math.round(plan?.lengthMm ?? 0),
          })}
        </p>
      )}
      <div className="button-row path-foot">
        <button
          type="button"
          className="button button-small"
          disabled={!canUndo}
          onClick={onUndo}
          data-testid="path-undo"
        >
          {words('path.undo')}
        </button>
        <button
          type="button"
          className="button button-small"
          disabled={items.length === 0}
          onClick={onClear}
          data-testid="path-clear"
        >
          {words('path.clear')}
        </button>
        <RunButtons
          running={running}
          disabled={steps.length === 0 || settling}
          className="button button-small"
          label={words('path.runOnMat')}
          onRun={onRun}
          onStop={onStop}
          runTestId="path-run"
          stopTestId="path-stop"
        />
        <button
          type="button"
          className="button button-small button-primary"
          disabled={steps.length === 0}
          onClick={onSend}
          data-testid="path-send"
        >
          {words('path.send')}
        </button>
      </div>
      {sent === 'ok' && (
        <p className="notice notice-ok" role="status" data-testid="path-sent">
          <Say
            k="path.sent"
            slots={{
              blocks: <Link href="/blocks">{words('nav.blocks')}</Link>,
              add: <strong>{words('path.addAtEnd')}</strong>,
            }}
          />
        </p>
      )}
      {sent === 'failed' && (
        <p className="notice notice-error" role="alert">
          {words('path.sendFailed')}
        </p>
      )}
      {children}
    </section>
  );
}
