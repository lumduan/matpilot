'use client';

import { useState, type ReactNode } from 'react';
import { Say } from '@/components/Say';
import { Icon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';
import { RunButtons } from './MatRunPanel';
import type { PortName } from '@/lib/blocks/pybricks';
import { phrase, sayPhrase } from '@/lib/i18n/phrase';
import type { WordKey } from '@/lib/i18n/words';
import type { PathSpread } from '@/lib/mats/path-spread';
import type { PathDraft } from '@/lib/mats/path-edit';
import {
  MAX_PATH_ITEMS,
  PATH_LIMITS,
  itemPhrase,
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
import { PanelFold, PanelTile, PanelTool } from './panel-parts';
import {
  MOVE_PICTURES,
  PANEL_COLOURS,
  PanelLines,
  PanelPicture,
  pictureOfMove,
} from './panel-pictures';

/** The moves to add, three to a row: driving, what a line is for, the rest. */
const ADD: readonly { readonly kind: NewItemKind; readonly label: WordKey }[] = [
  { kind: 'forward', label: 'path.bar.forward' },
  { kind: 'backward', label: 'path.bar.backward' },
  { kind: 'turn', label: 'path.bar.turn' },
  { kind: 'follow', label: 'path.bar.follow' },
  { kind: 'toLine', label: 'path.bar.toLine' },
  { kind: 'lineUp', label: 'path.bar.lineUp' },
  { kind: 'wall', label: 'path.bar.wall' },
  { kind: 'speed', label: 'path.bar.speed' },
  { kind: 'wait', label: 'path.bar.wait' },
];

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

/** What can be changed about a move, in a sentence with menus and boxes. */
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
  const words = useWords();
  const ways = [words('path.forward'), words('path.backward')] as const;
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
                    <option value="mm">{words('path.row.for')}</option>
                    <option value="cross">{words('path.row.untilBoth')}</option>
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
                      {words('robots.unit.mm')}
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
                      {words(edge === 'LEFT' ? 'path.edge.left' : 'path.edge.right')}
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
                    <option value="mm">{words('path.row.for')}</option>
                    {stopPorts.map((port) => (
                      <option key={port} value={`cross-${port}`}>
                        {words('path.row.untilSees', { port })}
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
                      {words('robots.unit.mm')}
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
                      {words(`path.target.${target}`)}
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
            k="path.row.straight"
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
            k="path.step.turn"
            slots={{
              side: (
                <Direction
                  backward={item.degrees < 0}
                  words={[words('path.edge.right'), words('path.edge.left')]}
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
 * The Mats page's Path tab (ADR 0016; its own tab and more moves since 2026-11-10; pictures since
 * 2026-12-30): how a tap on the mat drives, the moves to add, the list of moves, and what to do with
 * them: run them on the mat, or send them to the Blocks page as blocks. A row says its move in a few
 * words; pressing it opens the exact numbers to type, what it becomes in blocks and how sure it is.
 * The bar over the mat (./PathBar.tsx) changes the same moves with pictures.
 */
export function PathPanel({
  plan,
  draft,
  clickBackward,
  canUndo,
  sendFailed,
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
  robotCard,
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
  /** Clicks on the mat add points the robot drives to backward. */
  clickBackward: boolean;
  canUndo: boolean;
  /** The browser would not keep the path for the Blocks page. */
  sendFailed: boolean;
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
  /** To choose a robot here, while none stands on the mat. */
  robotCard: ReactNode;
  /** The run's result, when the path was run. */
  children?: ReactNode;
}) {
  const words = useWords();
  const steps = plan?.steps ?? [];
  const items = draft.items;
  const selectedIndex = items.findIndex((each) => each.id === draft.selected);
  const full = items.length >= MAX_PATH_ITEMS;
  /** The move whose row is open; one just added is only highlighted. */
  const [openId, setOpenId] = useState<string | null>(null);
  const [showSure, setShowSure] = useState(false);
  const whyOff = (kind: NewItemKind) =>
    kind === 'wall'
      ? wallWhy
      : kind === 'lineUp'
        ? lineUpWhy
        : kind === 'toLine' || kind === 'follow'
          ? toLineWhy
          : null;
  return (
    <section
      className="mats-section path-panel panel-stack"
      aria-label={words('mats.tab.path')}
      data-testid="path-panel"
    >
      {robotCard}
      <div role="group" aria-label={words('path.clickHow')}>
        <h2 className="mats-heading">{words('path.clickDrives')}</h2>
        <div className="panel-tiles panel-pair">
          {[false, true].map((backward) => (
            <PanelTile
              key={String(backward)}
              picture={backward ? 'backward' : 'forward'}
              colour={backward ? PANEL_COLOURS.backward : PANEL_COLOURS.forward}
              word={backward ? words('path.bar.backward') : words('path.bar.forward')}
              pressed={clickBackward === backward}
              onPress={() => onClickBackward(backward)}
              testId={backward ? 'path-click-backward' : 'path-click-forward'}
            />
          ))}
        </div>
      </div>

      <div role="group" aria-label={words('path.addMove')}>
        <h2 className="mats-heading">
          {words('path.addMove')}{' '}
          <span className="panel-line">
            {selectedIndex === -1 || selectedIndex === items.length - 1
              ? words('path.atEnd')
              : words('path.afterMove', { n: selectedIndex + 1 })}
          </span>
        </h2>
        <div className="panel-tiles">
          {ADD.map((each) => (
            <PanelTile
              key={each.kind}
              picture={MOVE_PICTURES[each.kind].name}
              colour={MOVE_PICTURES[each.kind].colour}
              word={words(each.label)}
              disabled={full || whyOff(each.kind) !== null}
              title={whyOff(each.kind) ?? undefined}
              onPress={() => onAdd(each.kind)}
              testId={`path-add-${each.kind}`}
            />
          ))}
        </div>
        {full && <p className="field-hint">{words('path.full', { n: MAX_PATH_ITEMS })}</p>}
      </div>

      {items.length === 0 ? (
        <p className="panel-line">{words('path.none')}</p>
      ) : (
        <ol className="path-items" data-testid="path-items">
          {items.map((each, index) => {
            const selected = each.id === draft.selected;
            const open = selected && each.id === openId;
            const planned = plan?.items[index];
            const blocks = plan
              ? (planned?.steps ?? []).map((step) => sayPhrase(words, stepPhrase(step)))
              : null;
            const unreliable = spread?.unreliable.get(index);
            const resets =
              planned?.resets && !unreliable
                ? sayPhrase(words, phrase('path.resets', { what: planned.resets }))
                : null;
            const picture = pictureOfMove(each.item);
            return (
              <li
                key={each.id}
                className="path-item"
                data-kind={each.item.kind}
                data-selected={selected}
                data-testid="path-item"
              >
                <button
                  type="button"
                  className="path-item-open"
                  aria-expanded={open}
                  onClick={() => {
                    setOpenId(open ? null : each.id);
                    onSelect(open ? null : each.id);
                  }}
                  data-testid="path-item-number"
                >
                  <span className="path-item-number">{index + 1}</span>
                  <span className="path-item-picture">
                    <PanelPicture name={picture.name} colour={picture.colour} size={34} />
                    {/* The robot finds its place again here (ADR 0021); the row says how. */}
                    {resets && (
                      <span className="path-item-found" title={resets} aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </span>
                  <strong>{sayPhrase(words, itemPhrase(each.item, index + 1))}</strong>
                </button>
                <PanelTool
                  picture="bin"
                  label={words('path.remove', { n: index + 1 })}
                  onPress={() => onRemove(each.id)}
                  testId="path-item-remove"
                />
                {(unreliable ||
                  (planned && (planned.problems.length > 0 || planned.notes.length > 0))) && (
                  <div className="path-item-wide">
                    {unreliable && (
                      <span className="path-item-problem" data-testid="path-item-problem">
                        {sayPhrase(words, unreliable)}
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
                  </div>
                )}
                <div className="path-item-wide path-item-body" hidden={!open}>
                  <MoveRow
                    item={each.item}
                    number={index + 1}
                    blocks={blocks}
                    sensorPorts={sensorPorts}
                    onChange={(item) => onChange(each.id, item)}
                  />
                  {resets && (
                    <span className="path-item-resets" data-testid="path-item-resets">
                      {resets}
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
                  <span className="path-item-tools">
                    <button
                      type="button"
                      className="panel-tool"
                      disabled={index === 0}
                      onClick={() => onMove(each.id, -1)}
                      aria-label={words('path.up', { n: index + 1 })}
                      title={words('path.up', { n: index + 1 })}
                      data-testid="path-item-up"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="panel-tool"
                      disabled={index === items.length - 1}
                      onClick={() => onMove(each.id, 1)}
                      aria-label={words('path.down', { n: index + 1 })}
                      title={words('path.down', { n: index + 1 })}
                      data-testid="path-item-down"
                    >
                      ↓
                    </button>
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {items.length > 0 && (
        <div className="path-sure" data-testid="path-sure">
          <PanelFold
            picture="sure"
            colour={PANEL_COLOURS.sure}
            title={words('path.howSure')}
            line={
              <span data-testid="path-length">
                {words(steps.length === 1 ? 'path.lengthOne' : 'path.lengthMany', {
                  n: steps.length,
                  mm: Math.round(plan?.lengthMm ?? 0),
                })}
              </span>
            }
            open={showSure}
            onToggle={() => setShowSure(!showSure)}
            testId="path-sure-open"
          >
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
          </PanelFold>
        </div>
      )}
      <div className="path-foot">
        <div className="panel-go">
          <PanelTool
            picture="undo"
            label={words('path.undo')}
            disabled={!canUndo}
            onPress={onUndo}
            testId="path-undo"
          />
          <PanelTool
            picture="bin"
            label={words('path.clear')}
            disabled={items.length === 0}
            onPress={onClear}
            testId="path-clear"
          />
          <RunButtons
            running={running}
            disabled={steps.length === 0 || settling}
            className="button panel-run"
            label={
              <>
                <Icon name="play" /> {words('path.runOnMat')}
              </>
            }
            onRun={onRun}
            onStop={onStop}
            runTestId="path-run"
            stopTestId="path-stop"
          />
        </div>
        <button
          type="button"
          className="button panel-send"
          disabled={steps.length === 0}
          onClick={onSend}
          data-testid="path-send"
        >
          <PanelLines name="blocks" /> {words('path.send')}
        </button>
      </div>
      {sendFailed && (
        <p className="notice notice-error" role="alert">
          {words('path.sendFailed')}
        </p>
      )}
      {children}
    </section>
  );
}
