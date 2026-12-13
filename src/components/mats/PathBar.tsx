'use client';

import type { ReactNode } from 'react';
import { Icon as NamedIcon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';
import type { PortName } from '@/lib/blocks/pybricks';
import type { WordKey, Words } from '@/lib/i18n/words';
import type { ListedItem } from '@/lib/mats/path-edit';
import { PATH_LIMITS, type NewItemKind, type PathItem } from '@/lib/mats/path';
import { LINE_EDGES, LINE_TARGETS, type LineTarget } from '@/lib/robots/line-program';

/** 24 × 24 line pictures for the bar. */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg className="path-bar-icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      {children}
    </svg>
  );
}

const ICONS = {
  toPoint: (
    <Icon>
      <circle cx="16" cy="7" r="3" />
      <path d="M16 10v3M7 20V9M3.5 12.5 7 9l3.5 3.5" />
    </Icon>
  ),
  backToPoint: (
    <Icon>
      <circle cx="16" cy="17" r="3" />
      <path d="M16 14v-3M7 4v11M3.5 11.5 7 15l3.5-3.5" />
    </Icon>
  ),
  forward: (
    <Icon>
      <path d="M12 20V5M6 10.5 12 4.5l6 6" />
    </Icon>
  ),
  backward: (
    <Icon>
      <path d="M12 4v15M6 13.5l6 6 6-6" />
    </Icon>
  ),
  turn: (
    <Icon>
      <path d="M5 13a7 7 0 1 0 2.3-5.2M7 3.5v4.5h4.5" />
    </Icon>
  ),
  wait: (
    <Icon>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 8.5V13l3 2M9.5 2.5h5" />
    </Icon>
  ),
  speed: (
    <Icon>
      <path d="M3.5 17a8.5 8.5 0 1 1 17 0" />
      <path d="M12 17l4.5-6" />
    </Icon>
  ),
  lineUp: (
    <Icon>
      <path d="M3 4.5h18" strokeWidth="3" />
      <rect x="7" y="9" width="10" height="11" rx="1" />
      <circle cx="9" cy="7.5" r="1.3" />
      <circle cx="15" cy="7.5" r="1.3" />
    </Icon>
  ),
  wall: (
    <Icon>
      <path d="M3 21h18" strokeWidth="3" />
      <rect x="7" y="6" width="10" height="11" rx="1" />
      <path d="M12 2.5v3" />
    </Icon>
  ),
  follow: (
    <Icon>
      <path d="M3 19c4 0 4-13 9-13s5 13 9 13" strokeWidth="3.5" opacity="0.35" />
      <path d="M3 16c4 0 4-11 9-11s5 11 9 11" />
    </Icon>
  ),
  toLine: (
    <Icon>
      <path d="M3 4.5h18" strokeWidth="3" />
      <path d="M12 21V9M7.5 13 12 8.5l4.5 4.5" />
    </Icon>
  ),
  undo: (
    <Icon>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </Icon>
  ),
  clear: (
    <Icon>
      <path d="M4 7h16M9.5 7V4h5v3M6.5 7l1 13h9l1-13" />
    </Icon>
  ),
} as const;

function BarButton({
  icon,
  label,
  pressed,
  disabled,
  onClick,
  testId,
  title,
}: {
  icon: ReactNode;
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  testId: string;
  title: string;
}) {
  return (
    <button
      type="button"
      className="path-bar-button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      title={title}
      data-testid={testId}
    >
      {icon}
      <span>{label}</span>
    </button>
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

/** What the highlighted move is, and the pictures that change it. */
function MoveControls({
  current,
  number,
  sensorPorts,
  onChange,
  onSlide,
}: {
  current: ListedItem | null;
  number: number;
  /** The robot's colour sensors that look down. */
  sensorPorts: readonly PortName[];
  onChange: (item: PathItem) => void;
  /** A change while the speed lever is dragged; `done` when it is let go. */
  onSlide: (item: PathItem, done: boolean) => void;
}) {
  const words = useWords();
  const item = current?.item;
  if (!item) {
    return (
      <p className="path-bar-hint" data-testid="path-bar-hint">
        {words('path.tapHint')}
      </p>
    );
  }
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
            {number}. {item.mm < 0 ? ICONS.backward : ICONS.forward}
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
            {number}. {ICONS.wait}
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
            {number}. {ICONS.speed}
            <strong data-testid="path-speed-readout">{item.percent} %</strong>
          </span>
          <label className="path-speed">
            <span aria-hidden="true" title={words('path.slow')}>
              <NamedIcon name="turtle" />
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
              <NamedIcon name="rabbit" />
            </span>
          </label>
          <span className="path-bar-hint">{words('path.speedHint')}</span>
        </div>
      );
    }
  }
}

/**
 * The bar over the mat on the Path tab (asked for on 2026-11-10: "make everything pictures, so
 * children see what it does"): how a tap on the mat drives, the moves to add, Undo and Clear; and
 * under it, the highlighted move with pictures that change it (a turn's pie and its ready-made
 * turns, a drive's length, a wait's seconds, a speed lever). The list on the Path tab edits the
 * same moves with numbers.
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
  toLineWhy,
  wallWhy,
  lineUpWhy,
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
  /** Why "To a line" cannot be added now, or `null`. */
  toLineWhy: string | null;
  /** Why "Wall" cannot be added now, or `null`. */
  wallWhy: string | null;
  /** Why "Line up" cannot be added now, or `null`. */
  lineUpWhy: string | null;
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
  const after = (what: WordKey) => words('path.addedAfter', { what: words(what) });
  return (
    <div className="path-bar" role="region" aria-label={words('path.tools')} data-testid="path-bar">
      <div className="path-bar-row">
        <div className="path-bar-group" role="group" aria-label={words('path.aTap')}>
          <BarButton
            icon={ICONS.toPoint}
            label={words('path.bar.driveTo')}
            pressed={!clickBackward}
            onClick={() => onClickBackward(false)}
            title={words('path.bar.driveToTitle')}
            testId="path-bar-to-point"
          />
          <BarButton
            icon={ICONS.backToPoint}
            label={words('path.bar.backTo')}
            pressed={clickBackward}
            onClick={() => onClickBackward(true)}
            title={words('path.bar.backToTitle')}
            testId="path-bar-back-to-point"
          />
        </div>
        <div className="path-bar-group" role="group" aria-label={words('path.addMove')}>
          {(
            [
              ['forward', 'path.bar.forward', 'path.bar.forwardTitle'],
              ['backward', 'path.bar.backward', 'path.bar.backwardTitle'],
              ['turn', 'path.bar.turn', 'path.bar.turnTitle'],
              ['wait', 'path.bar.wait', 'path.bar.waitTitle'],
              ['speed', 'path.bar.speed', 'path.bar.speedTitle'],
            ] as const
          ).map(([kind, label, title]) => (
            <BarButton
              key={kind}
              icon={ICONS[kind]}
              label={words(label)}
              disabled={!ready || full}
              onClick={() => onAdd(kind)}
              title={after(title)}
              testId={`path-bar-add-${kind}`}
            />
          ))}
        </div>
        <div
          className="path-bar-group path-bar-find"
          role="group"
          aria-label={words('path.findAgain')}
        >
          <BarButton
            icon={ICONS.follow}
            label={words('path.bar.follow')}
            disabled={!ready || full || toLineWhy !== null}
            onClick={() => onAdd('follow')}
            title={toLineWhy ?? after('path.bar.followTitle')}
            testId="path-bar-add-follow"
          />
          <BarButton
            icon={ICONS.toLine}
            label={words('path.bar.toLine')}
            disabled={!ready || full || toLineWhy !== null}
            onClick={() => onAdd('toLine')}
            title={toLineWhy ?? after('path.bar.toLineTitle')}
            testId="path-bar-add-toLine"
          />
          <BarButton
            icon={ICONS.lineUp}
            label={words('path.bar.lineUp')}
            disabled={!ready || full || lineUpWhy !== null}
            onClick={() => onAdd('lineUp')}
            title={lineUpWhy ?? after('path.bar.lineUpTitle')}
            testId="path-bar-add-lineUp"
          />
          <BarButton
            icon={ICONS.wall}
            label={words('path.bar.wall')}
            disabled={!ready || full || wallWhy !== null}
            onClick={() => onAdd('wall')}
            title={wallWhy ?? after('path.bar.wallTitle')}
            testId="path-bar-add-wall"
          />
        </div>
        <div className="path-bar-group" role="group" aria-label={words('path.changeBack')}>
          <BarButton
            icon={ICONS.undo}
            label={words('path.undo')}
            disabled={!canUndo}
            onClick={onUndo}
            title={words('path.undoTitle')}
            testId="path-bar-undo"
          />
          <BarButton
            icon={ICONS.clear}
            label={words('path.clear')}
            disabled={!canClear}
            onClick={onClear}
            title={words('path.clearTitle')}
            testId="path-bar-clear"
          />
        </div>
      </div>
      {ready && (toLineWhy || wallWhy || lineUpWhy) && (
        <p className="path-bar-hint" data-testid="path-bar-why">
          {[...new Set([toLineWhy, lineUpWhy, wallWhy].filter(Boolean))].join(' ')}
        </p>
      )}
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
