'use client';

import { Icon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';
import type { PortName } from '@/lib/blocks/pybricks';
import type { WordKey, Words } from '@/lib/i18n/words';
import type { ListedItem } from '@/lib/mats/path-edit';
import { PATH_LIMITS, type NewItemKind, type PathItem } from '@/lib/mats/path';
import { LINE_EDGES, LINE_TARGETS, type LineTarget } from '@/lib/robots/line-program';
import { PanelTile, PanelTool } from './panel-parts';
import { MOVE_PICTURES, PANEL_COLOURS, PanelPicture, pictureOfMove } from './panel-pictures';

/**
 * The moves to add, in the panel and in the bar over the mat, three to a row: driving, what a line
 * is for, the rest. `title` says more when the mouse rests on one.
 */
export const MOVES_TO_ADD: readonly {
  readonly kind: NewItemKind;
  readonly label: WordKey;
  readonly title: WordKey;
}[] = [
  { kind: 'forward', label: 'path.bar.forward', title: 'path.bar.forwardTitle' },
  { kind: 'backward', label: 'path.bar.backward', title: 'path.bar.backwardTitle' },
  { kind: 'turn', label: 'path.bar.turn', title: 'path.bar.turnTitle' },
  { kind: 'follow', label: 'path.bar.follow', title: 'path.bar.followTitle' },
  { kind: 'toLine', label: 'path.bar.toLine', title: 'path.bar.toLineTitle' },
  { kind: 'lineUp', label: 'path.bar.lineUp', title: 'path.bar.lineUpTitle' },
  { kind: 'wall', label: 'path.bar.wall', title: 'path.bar.wallTitle' },
  { kind: 'speed', label: 'path.bar.speed', title: 'path.bar.speedTitle' },
  { kind: 'wait', label: 'path.bar.wait', title: 'path.bar.waitTitle' },
];

/** Why some moves cannot be added now, each `null` when it can. */
export interface MovesOff {
  readonly toLineWhy: string | null;
  readonly wallWhy: string | null;
  readonly lineUpWhy: string | null;
}

const whyOff = (kind: NewItemKind, off: MovesOff): string | null =>
  kind === 'wall'
    ? off.wallWhy
    : kind === 'lineUp'
      ? off.lineUpWhy
      : kind === 'toLine' || kind === 'follow'
        ? off.toLineWhy
        : null;

/** The moves to add, a picture each. */
export function MoveTiles({
  off,
  disabled,
  size,
  onAdd,
  testId,
}: {
  off: MovesOff;
  /** None can be added now. */
  disabled: boolean;
  size?: number;
  onAdd: (kind: NewItemKind) => void;
  /** The tiles' test ids, before the move's kind. */
  testId: string;
}) {
  const words = useWords();
  return MOVES_TO_ADD.map(({ kind, label, title }) => (
    <PanelTile
      key={kind}
      picture={MOVE_PICTURES[kind].name}
      colour={MOVE_PICTURES[kind].colour}
      word={words(label)}
      disabled={disabled || whyOff(kind, off) !== null}
      title={whyOff(kind, off) ?? words('path.addedAfter', { what: words(title) })}
      {...(size ? { size } : {})}
      onPress={() => onAdd(kind)}
      testId={`${testId}-${kind}`}
    />
  ));
}

/** Why a picture above is grey, in words: a finger cannot rest on it as a mouse can. */
export function MovesOffWhy({ off, testId }: { off: MovesOff; testId: string }) {
  const why = [...new Set([off.toLineWhy, off.lineUpWhy, off.wallWhy].filter(Boolean))];
  if (why.length === 0) return null;
  return (
    <p className="path-bar-hint" data-testid={testId}>
      {why.join(' ')}
    </p>
  );
}

/** A turn as a picture: a pie of the angle, and its arrow's way round. */
export function TurnPie({ degrees, size = 28 }: { degrees: number; size?: number }) {
  const turn = Math.max(-359.9, Math.min(359.9, degrees));
  const r = 10;
  // Seen from above, 0° is straight up; a right turn (positive) goes clockwise.
  const end = ((turn - 90) * Math.PI) / 180;
  const x = 12 + r * Math.cos(end);
  const y = 12 + r * Math.sin(end);
  const large = Math.abs(turn) > 180 ? 1 : 0;
  const sweep = turn > 0 ? 1 : 0;
  return (
    <svg
      className="turn-pie"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      data-degrees={degrees}
    >
      <circle className="turn-pie-dial" cx="12" cy="12" r={r} />
      <path
        className="turn-pie-slice"
        d={`M12 12 L12 ${12 - r} A${r} ${r} 0 ${large} ${sweep} ${x.toFixed(2)} ${y.toFixed(2)} Z`}
      />
      <path className="turn-pie-was" d={`M12 12 L12 ${12 - r}`} />
      <circle className="turn-pie-now" cx={x.toFixed(2)} cy={y.toFixed(2)} r="2.4" />
    </svg>
  );
}

const TURN_PRESETS: readonly { readonly degrees: number; readonly label: WordKey }[] = [
  { degrees: -90, label: 'path.preset.quarterLeft' },
  { degrees: -45, label: 'path.preset.eighthLeft' },
  { degrees: 45, label: 'path.preset.eighthRight' },
  { degrees: 90, label: 'path.preset.quarterRight' },
  { degrees: 180, label: 'path.preset.around' },
];

/** A turn in words: "90° left". */
const turnWords = (words: Words, degrees: number) =>
  words(degrees < 0 ? 'path.turnLeft' : 'path.turnRight', { deg: Math.abs(degrees) });

/** "Follow line" on an edge, from the two-sensor kind (and back). */
const asEdge = (item: PathItem): PathItem =>
  item.kind === 'followBetween'
    ? {
        kind: 'follow',
        port: item.leftPort,
        edge: 'LEFT',
        until: item.until,
        mm: item.mm,
        stopPort: item.rightPort,
      }
    : item;
const asBetween = (item: PathItem): PathItem =>
  item.kind === 'follow'
    ? {
        kind: 'followBetween',
        leftPort: item.port,
        rightPort: item.stopPort === item.port ? item.port : item.stopPort,
        until: item.until,
        mm: item.mm,
      }
    : item;

/**
 * The highlighted move, and what changes it at a press: its picture, a drive's −10 and +10 mm, a
 * turn's ready-made pies, a lever for the speed. In the panel beside the mat, or in the bar over it
 * on a phone; the row in the list opens the numbers to type.
 */
export function MoveControls(props: {
  current: ListedItem | null;
  number: number;
  /** The robot's colour sensors that look down. */
  sensorPorts: readonly PortName[];
  onChange: (item: PathItem) => void;
  /** A change while the speed lever is dragged; `done` when it is let go. */
  onSlide: (item: PathItem, done: boolean) => void;
}) {
  const words = useWords();
  if (!props.current) {
    return (
      <p className="path-bar-hint" data-testid="path-bar-hint">
        {words('path.tapHint')}
      </p>
    );
  }
  const { name, colour } = pictureOfMove(props.current.item);
  return (
    <div className="path-chosen" data-testid="path-chosen">
      <PanelPicture name={name} colour={colour} size={38} />
      <MoveFields {...props} item={props.current.item} />
    </div>
  );
}

function MoveFields({
  item,
  number,
  sensorPorts,
  onChange,
  onSlide,
}: {
  item: PathItem;
  number: number;
  sensorPorts: readonly PortName[];
  onChange: (item: PathItem) => void;
  onSlide: (item: PathItem, done: boolean) => void;
}) {
  const words = useWords();
  const sensorOn = (side: 'left' | 'right') =>
    words(side === 'left' ? 'path.sensorOnLeft' : 'path.sensorOnRight', { n: number });
  const twoNeeded = words('path.twoNeeded');
  switch (item.kind) {
    case 'followBetween': {
      const { min, max } = PATH_LIMITS.followMm;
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
          data-testid={`path-between-${side}`}
        >
          {(sensorPorts.includes(value) ? sensorPorts : [value, ...sensorPorts]).map((each) => (
            <option key={each} value={each}>
              {each}
            </option>
          ))}
        </select>
      );
      return (
        <div className="path-controls" data-testid="path-controls" data-kind="followBetween">
          <span className="path-controls-what">{words('path.followWhat', { n: number })}</span>
          <div className="segmented" role="group" aria-label={words('path.howFollows')}>
            <button
              type="button"
              className="segmented-option"
              aria-pressed={(item as PathItem).kind === 'follow'}
              onClick={() => onChange(asEdge(item))}
              data-testid="path-follow-mode-edge"
            >
              {words('path.oneSensor')}
            </button>
            <button
              type="button"
              className="segmented-option"
              aria-pressed={(item as PathItem).kind === 'followBetween'}
              disabled={sensorPorts.length < 2}
              title={sensorPorts.length < 2 ? twoNeeded : undefined}
              onClick={() => onChange(asBetween(item))}
              data-testid="path-follow-mode-between"
            >
              {words('path.twoSensors')}
            </button>
          </div>
          <span className="path-controls-what">{words('path.between')}</span>
          {port(item.leftPort, 'left')}
          <span className="path-controls-what">{words('path.and')}</span>
          {port(item.rightPort, 'right')}
          <select
            className="field-input path-choice"
            aria-label={words('path.whenStops', { n: number })}
            value={item.until}
            onChange={(event) => onChange({ ...item, until: event.target.value as 'mm' | 'cross' })}
            data-testid="path-between-until"
          >
            <option value="mm">{words('path.forDistance')}</option>
            <option value="cross">{words('path.untilBoth')}</option>
          </select>
          {item.until === 'mm' && (
            <span className="button-row">
              <button
                type="button"
                className="button button-small"
                onClick={() => onChange({ ...item, mm: Math.max(min, item.mm - 50) })}
                disabled={item.mm <= min}
                data-testid="path-between-less"
              >
                {words('path.lessMm', { n: 50 })}
              </button>
              <strong data-testid="path-between-readout">
                {words('check.mm', { n: item.mm })}
              </strong>
              <button
                type="button"
                className="button button-small"
                onClick={() => onChange({ ...item, mm: Math.min(max, item.mm + 50) })}
                disabled={item.mm >= max}
                data-testid="path-between-more"
              >
                {words('path.moreMm', { n: 50 })}
              </button>
            </span>
          )}
          <span className="path-bar-hint">{words('path.betweenHint')}</span>
        </div>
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
          data-testid={`path-lineup-${side}`}
        >
          {(sensorPorts.includes(value) ? sensorPorts : [value, ...sensorPorts]).map((each) => (
            <option key={each} value={each}>
              {each}
            </option>
          ))}
        </select>
      );
      return (
        <div className="path-controls" data-testid="path-controls" data-kind="lineUp">
          <span className="path-controls-what">{words('path.lineUpWhat', { n: number })}</span>
          <div className="segmented">
            {[false, true].map((backward) => (
              <button
                key={String(backward)}
                type="button"
                className="segmented-option"
                aria-pressed={Boolean(item.backward) === backward}
                onClick={() => onChange({ ...item, backward })}
                data-testid={backward ? 'path-lineup-backward' : 'path-lineup-forward'}
              >
                {backward ? words('path.backward') : words('path.forward')}
              </button>
            ))}
          </div>
          <span className="path-controls-what">{words('path.with')}</span>
          {port(item.leftPort, 'left')}
          <span className="path-controls-what">{words('path.onLeftAnd')}</span>
          {port(item.rightPort, 'right')}
          <span className="path-controls-what">{words('path.onRight')}</span>
          <span className="path-bar-hint">{words('path.lineUpHint')}</span>
        </div>
      );
    }
    case 'wall': {
      const { min, max } = PATH_LIMITS.wallSeconds;
      const set = (seconds: number) =>
        onChange({ ...item, seconds: Math.round(Math.min(max, Math.max(min, seconds)) * 10) / 10 });
      return (
        <div className="path-controls" data-testid="path-controls" data-kind="wall">
          <span className="path-controls-what">{words('path.wallWhat', { n: number })}</span>
          <div className="segmented">
            {[false, true].map((forward) => (
              <button
                key={String(forward)}
                type="button"
                className="segmented-option"
                aria-pressed={Boolean(item.forward) === forward}
                onClick={() => onChange({ ...item, forward })}
                data-testid={forward ? 'path-wall-forward' : 'path-wall-backward'}
              >
                {forward ? words('path.forward') : words('path.backward')}
              </button>
            ))}
          </div>
          <span className="button-row">
            <button
              type="button"
              className="button button-small"
              onClick={() => set(item.seconds - 0.5)}
              disabled={item.seconds <= min}
              data-testid="path-wall-less"
            >
              {words('path.lessS', { n: 0.5 })}
            </button>
            <strong data-testid="path-wall-readout">
              {words('path.pushS', { n: item.seconds })}
            </strong>
            <button
              type="button"
              className="button button-small"
              onClick={() => set(item.seconds + 0.5)}
              disabled={item.seconds >= max}
              data-testid="path-wall-more"
            >
              {words('path.moreS', { n: 0.5 })}
            </button>
          </span>
          <span className="path-bar-hint">{words('path.wallHint')}</span>
        </div>
      );
    }
    case 'follow': {
      const ports = sensorPorts.includes(item.port) ? sensorPorts : [item.port, ...sensorPorts];
      const stopPorts = ports.filter((port) => port !== item.port);
      const { min, max } = PATH_LIMITS.followMm;
      return (
        <div className="path-controls" data-testid="path-controls" data-kind="follow">
          <span className="path-controls-what">{words('path.followWhat', { n: number })}</span>
          <div className="segmented" role="group" aria-label={words('path.howFollows')}>
            <button
              type="button"
              className="segmented-option"
              aria-pressed={(item as PathItem).kind === 'follow'}
              onClick={() => onChange(asEdge(item))}
              data-testid="path-follow-mode-edge"
            >
              {words('path.oneSensor')}
            </button>
            <button
              type="button"
              className="segmented-option"
              aria-pressed={(item as PathItem).kind === 'followBetween'}
              disabled={sensorPorts.length < 2}
              title={sensorPorts.length < 2 ? twoNeeded : undefined}
              onClick={() => onChange(asBetween(item))}
              data-testid="path-follow-mode-between"
            >
              {words('path.twoSensors')}
            </button>
          </div>
          <span className="path-controls-what">{words('path.with')}</span>
          <select
            className="field-input path-choice"
            aria-label={words('path.whichFollows', { n: number })}
            value={item.port}
            onChange={(event) => onChange({ ...item, port: event.target.value as PortName })}
            data-testid="path-follow-port"
          >
            {ports.map((port) => (
              <option key={port} value={port}>
                {port}
              </option>
            ))}
          </select>
          <span className="path-controls-what">{words('path.onIts')}</span>
          <div className="segmented">
            {LINE_EDGES.map((edge) => (
              <button
                key={edge}
                type="button"
                className="segmented-option"
                aria-pressed={item.edge === edge}
                onClick={() => onChange({ ...item, edge })}
                data-testid={`path-follow-${edge.toLowerCase()}`}
              >
                {words(edge === 'LEFT' ? 'path.edge.left' : 'path.edge.right')}
              </button>
            ))}
          </div>
          <span className="path-controls-what">{words('path.edge')}</span>
          <select
            className="field-input path-choice"
            aria-label={words('path.whenStops', { n: number })}
            value={item.until === 'cross' && stopPorts.length > 0 ? `cross-${item.stopPort}` : 'mm'}
            onChange={(event) => {
              const value = event.target.value;
              onChange(
                value === 'mm'
                  ? { ...item, until: 'mm' }
                  : { ...item, until: 'cross', stopPort: value.slice(6) as PortName },
              );
            }}
            data-testid="path-follow-until"
          >
            <option value="mm">{words('path.forDistance')}</option>
            {stopPorts.map((port) => (
              <option key={port} value={`cross-${port}`}>
                {words('path.untilSees', { port })}
              </option>
            ))}
          </select>
          {item.until === 'mm' && (
            <span className="button-row">
              <button
                type="button"
                className="button button-small"
                onClick={() => onChange({ ...item, mm: Math.max(min, item.mm - 50) })}
                disabled={item.mm <= min}
                data-testid="path-follow-less"
              >
                {words('path.lessMm', { n: 50 })}
              </button>
              <strong data-testid="path-follow-readout">{words('check.mm', { n: item.mm })}</strong>
              <button
                type="button"
                className="button button-small"
                onClick={() => onChange({ ...item, mm: Math.min(max, item.mm + 50) })}
                disabled={item.mm >= max}
                data-testid="path-follow-more"
              >
                {words('path.moreMm', { n: 50 })}
              </button>
            </span>
          )}
          <span className="path-bar-hint">{words('path.followHint')}</span>
        </div>
      );
    }
    case 'toLine': {
      const ports = sensorPorts.includes(item.port) ? sensorPorts : [item.port, ...sensorPorts];
      return (
        <div className="path-controls" data-testid="path-controls" data-kind="toLine">
          <span className="path-controls-what">{words('path.driveWhat', { n: number })}</span>
          <div className="segmented">
            {[false, true].map((backward) => (
              <button
                key={String(backward)}
                type="button"
                className="segmented-option"
                aria-pressed={Boolean(item.backward) === backward}
                onClick={() => onChange({ ...item, backward })}
                data-testid={backward ? 'path-toline-backward' : 'path-toline-forward'}
              >
                {backward ? words('path.backingUp') : words('path.forward')}
              </button>
            ))}
          </div>
          <span className="path-controls-what">{words('path.until')}</span>
          <select
            className="field-input path-choice"
            aria-label={words('path.whichLooks', { n: number })}
            value={item.port}
            onChange={(event) => onChange({ ...item, port: event.target.value as PortName })}
            data-testid="path-toline-port"
          >
            {ports.map((port) => (
              <option key={port} value={port}>
                {port}
              </option>
            ))}
          </select>
          <span className="path-controls-what">{words('path.sees')}</span>
          <select
            className="field-input path-choice"
            aria-label={words('path.looksFor', { n: number })}
            value={item.target}
            onChange={(event) => onChange({ ...item, target: event.target.value as LineTarget })}
            data-testid="path-toline-target"
          >
            {LINE_TARGETS.map((target) => (
              <option key={target} value={target}>
                {words(`path.target.${target}`)}
              </option>
            ))}
          </select>
          <span className="path-bar-hint">{words('path.toLineHint')}</span>
        </div>
      );
    }
    case 'point':
      return (
        <div className="path-controls" data-testid="path-controls" data-kind="point">
          <span className="path-controls-what">{words('path.pointWhat', { n: number })}</span>
          <div className="segmented">
            {[false, true].map((backward) => (
              <button
                key={String(backward)}
                type="button"
                className="segmented-option"
                aria-pressed={Boolean(item.backward) === backward}
                onClick={() => onChange({ ...item, backward })}
                data-testid={backward ? 'path-point-backward' : 'path-point-forward'}
              >
                {backward ? words('path.backingUp') : words('path.forward')}
              </button>
            ))}
          </div>
          <span className="path-bar-hint">{words('path.pointHint')}</span>
        </div>
      );
    case 'turn':
      return (
        <div className="path-controls" data-testid="path-controls" data-kind="turn">
          <span className="path-controls-what">
            {words('path.turnWhat', { n: number })} <TurnPie degrees={item.degrees} size={30} />
            <strong data-testid="path-turn-readout">{turnWords(words, item.degrees)}</strong>
          </span>
          <div className="path-presets" role="group" aria-label={words('path.turnBy')}>
            {TURN_PRESETS.map((preset) => (
              <button
                key={preset.degrees}
                type="button"
                className="path-preset"
                aria-pressed={item.degrees === preset.degrees}
                aria-label={`${words(preset.label)}: ${turnWords(words, preset.degrees)}`}
                title={`${words(preset.label)}: ${turnWords(words, preset.degrees)}`}
                onClick={() => onChange({ kind: 'turn', degrees: preset.degrees })}
                data-testid={`path-turn-${preset.degrees}`}
              >
                <TurnPie degrees={preset.degrees} />
                <span>{turnWords(words, preset.degrees)}</span>
              </button>
            ))}
          </div>
          <span className="path-bar-hint">{words('path.turnHint')}</span>
        </div>
      );
    case 'straight': {
      const { min, max } = PATH_LIMITS.straightMm;
      const size = Math.abs(item.mm);
      const sign = item.mm < 0 ? -1 : 1;
      const set = (mm: number) =>
        onChange({ kind: 'straight', mm: sign * Math.min(max, Math.max(min, mm)) });
      return (
        <div className="path-controls" data-testid="path-controls" data-kind="straight">
          <span className="path-controls-what">
            {number}.{' '}
            <strong data-testid="path-straight-readout">
              {words(item.mm < 0 ? 'path.mmBackward' : 'path.mmForward', { n: size })}
            </strong>
          </span>
          <div className="button-row">
            <button
              type="button"
              className="button button-small"
              onClick={() => set(size - 10)}
              disabled={size <= min}
              data-testid="path-straight-less"
            >
              {words('path.lessMm', { n: 10 })}
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => set(size + 10)}
              disabled={size >= max}
              data-testid="path-straight-more"
            >
              {words('path.moreMm', { n: 10 })}
            </button>
          </div>
          <span className="path-bar-hint">{words('path.straightHint')}</span>
        </div>
      );
    }
    case 'wait': {
      const set = (seconds: number) =>
        onChange({ kind: 'wait', seconds: Math.max(0.5, Math.min(60, seconds)) });
      return (
        <div className="path-controls" data-testid="path-controls" data-kind="wait">
          <span className="path-controls-what">
            {number}.{' '}
            <strong data-testid="path-wait-readout">
              {words('path.waitS', { n: item.seconds })}
            </strong>
          </span>
          <div className="button-row">
            <button
              type="button"
              className="button button-small"
              onClick={() => set(item.seconds - 0.5)}
              disabled={item.seconds <= 0.5}
              aria-label={words('path.halfLess')}
              data-testid="path-wait-less"
            >
              {words('path.lessS', { n: '½' })}
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => set(item.seconds + 0.5)}
              disabled={item.seconds >= 60}
              aria-label={words('path.halfMore')}
              data-testid="path-wait-more"
            >
              {words('path.moreS', { n: '½' })}
            </button>
          </div>
        </div>
      );
    }
    case 'speed': {
      const { min, max } = PATH_LIMITS.speedPercent;
      return (
        <div className="path-controls" data-testid="path-controls" data-kind="speed">
          <span className="path-controls-what">
            {number}. <strong data-testid="path-speed-readout">{item.percent} %</strong>
          </span>
          <label className="path-speed">
            <span aria-hidden="true" title={words('path.slow')}>
              <Icon name="turtle" />
            </span>
            <input
              type="range"
              min={min}
              max={max}
              step={5}
              value={item.percent}
              aria-label={words('path.speedLabel')}
              aria-valuetext={`${item.percent} %`}
              onChange={(event) =>
                onSlide({ kind: 'speed', percent: Number(event.target.value) }, false)
              }
              onPointerUp={() => onSlide(item, true)}
              onKeyUp={() => onSlide(item, true)}
              onBlur={() => onSlide(item, true)}
              data-testid="path-speed-lever"
            />
            <span aria-hidden="true" title={words('path.fast')}>
              <Icon name="rabbit" />
            </span>
          </label>
          <span className="path-bar-hint">{words('path.speedHint')}</span>
        </div>
      );
    }
  }
}

/**
 * The bar over the mat on a phone's Path tab (asked for on 2026-11-10: "make everything pictures, so
 * children see what it does"): how a tap on the mat drives, the moves to add, Undo and Clear, and
 * under them the highlighted move. A phone has the panel under the mat, out of sight while the mat
 * is seen; on a computer the panel stands beside the mat with the same, and there is no bar (the
 * maintainer's decision of 2026-12-30).
 */
export function PathBar({
  ready,
  clickBackward,
  canUndo,
  canClear,
  full,
  current,
  number,
  sensorPorts,
  off,
  onClickBackward,
  onAdd,
  onUndo,
  onClear,
  onChange,
  onSlide,
}: {
  /** A robot stands on the mat. */
  ready: boolean;
  /** The robot's colour sensors that look down. */
  sensorPorts: readonly PortName[];
  off: MovesOff;
  clickBackward: boolean;
  canUndo: boolean;
  canClear: boolean;
  /** No more moves fit. */
  full: boolean;
  current: ListedItem | null;
  /** The highlighted move's number in the list. */
  number: number;
  onClickBackward: (backward: boolean) => void;
  onAdd: (kind: NewItemKind) => void;
  onUndo: () => void;
  onClear: () => void;
  onChange: (item: PathItem) => void;
  onSlide: (item: PathItem, done: boolean) => void;
}) {
  const words = useWords();
  return (
    <div className="path-bar" role="region" aria-label={words('path.tools')} data-testid="path-bar">
      <div className="path-bar-row">
        <div className="path-bar-group" role="group" aria-label={words('path.aTap')}>
          <PanelTile
            picture="toPoint"
            colour={PANEL_COLOURS.forward}
            word={words('path.bar.driveTo')}
            pressed={!clickBackward}
            title={words('path.bar.driveToTitle')}
            size={BAR_PICTURE}
            onPress={() => onClickBackward(false)}
            testId="path-bar-to-point"
          />
          <PanelTile
            picture="backToPoint"
            colour={PANEL_COLOURS.backward}
            word={words('path.bar.backTo')}
            pressed={clickBackward}
            title={words('path.bar.backToTitle')}
            size={BAR_PICTURE}
            onPress={() => onClickBackward(true)}
            testId="path-bar-back-to-point"
          />
        </div>
        <div className="path-bar-group" role="group" aria-label={words('path.addMove')}>
          <MoveTiles
            off={off}
            disabled={!ready || full}
            size={BAR_PICTURE}
            onAdd={onAdd}
            testId="path-bar-add"
          />
        </div>
        <div className="path-bar-group" role="group" aria-label={words('path.changeBack')}>
          <PathUndo canUndo={canUndo} canClear={canClear} onUndo={onUndo} onClear={onClear} bar />
        </div>
      </div>
      {ready && <MovesOffWhy off={off} testId="path-bar-why" />}
      {ready ? (
        <MoveControls
          current={current}
          number={number}
          sensorPorts={sensorPorts}
          onChange={onChange}
          onSlide={onSlide}
        />
      ) : (
        <p className="path-bar-hint">{words('path.placeFirst')}</p>
      )}
    </div>
  );
}

/** A picture in the bar, in pixels: eleven of them in a row that a finger moves sideways. */
const BAR_PICTURE = 34;

/** Undo and Clear, in the bar and at the panel's foot. */
export function PathUndo({
  canUndo,
  canClear,
  onUndo,
  onClear,
  bar = false,
}: {
  canUndo: boolean;
  canClear: boolean;
  onUndo: () => void;
  onClear: () => void;
  bar?: boolean;
}) {
  const words = useWords();
  const testId = bar ? 'path-bar' : 'path';
  return (
    <>
      <PanelTool
        picture="undo"
        label={words('path.undo')}
        title={words('path.undoTitle')}
        disabled={!canUndo}
        onPress={onUndo}
        testId={`${testId}-undo`}
      />
      <PanelTool
        picture="bin"
        label={words('path.clear')}
        title={words('path.clearTitle')}
        disabled={!canClear}
        onPress={onClear}
        testId={`${testId}-clear`}
      />
    </>
  );
}
