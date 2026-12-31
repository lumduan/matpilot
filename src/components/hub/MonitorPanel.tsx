'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { downloadTextFile } from '@/hooks/downloadFile';
import { useWords } from '@/hooks/useLocale';
import {
  formatClock,
  groupLines,
  sameGroup,
  type LineGroup,
  type LogLine,
} from '@/lib/monitor/log';

/**
 * A hundred lines of the log, drawn again only when they changed: with all 5,000 drawn for each new
 * line, a program that prints in a loop slowed the page until it fell behind the robot.
 */
const LogLines = memo(
  function LogLines({
    group,
    showTimes,
  }: {
    readonly group: LineGroup;
    readonly showTimes: boolean;
  }) {
    return (
      <div>
        {group.lines.map((line) => (
          <div key={line.id} className={`monitor-line monitor-${line.kind}`}>
            {showTimes && <span className="monitor-time">{formatClock(line.time)}</span>}
            {line.kind === 'in' && '> '}
            {line.text}
          </div>
        ))}
      </div>
    );
  },
  (was, now) => was.showTimes === now.showTimes && sameGroup(was.group, now.group),
);

/** The text monitor: program output, notes, Copy / Save / Clear, and a stdin line. */
export function MonitorPanel({
  lines,
  partial,
  dropped,
  canSend,
  onSend,
  onClear,
  exportText,
  variant = 'card',
}: {
  lines: readonly LogLine[];
  partial: string;
  dropped: number;
  canSend: boolean;
  onSend: (text: string) => void;
  onClear: () => void;
  exportText: (withTimes: boolean) => string;
  /** `pane`: inside the Blocks page's output drawer, filling its height. */
  variant?: 'card' | 'pane';
}) {
  const words = useWords();
  const [autoScroll, setAutoScroll] = useState(true);
  const [showTimes, setShowTimes] = useState(true);
  const [input, setInput] = useState('');
  const [copied, setCopied] = useState<'idle' | 'ok' | 'failed'>('idle');
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = outputRef.current;
    if (autoScroll && element) element.scrollTop = element.scrollHeight;
  }, [lines, partial, autoScroll]);

  const copy = () => {
    const text = exportText(showTimes);
    void (navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('no clipboard'))).then(
      () => setCopied('ok'),
      () => setCopied('failed'),
    );
  };

  return (
    <section className={variant === 'pane' ? 'pane' : 'card'} aria-labelledby="monitor-heading">
      <div className="card-header">
        <h2 id="monitor-heading">{words('hub.monitor')}</h2>
        <div className="button-row">
          <label className="check-label">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
            />{' '}
            {words('hub.autoScroll')}
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={showTimes}
              onChange={(e) => setShowTimes(e.target.checked)}
            />{' '}
            {words('hub.timestamps')}
          </label>
          <button type="button" className="button" onClick={copy}>
            {words('hub.copy')}
          </button>
          <button
            type="button"
            className="button"
            onClick={() =>
              downloadTextFile(
                'matpilot-monitor.txt',
                exportText(showTimes),
                'text/plain;charset=utf-8',
              )
            }
          >
            {words('hub.saveTxt')}
          </button>
          <button type="button" className="button" onClick={onClear}>
            {words('hub.clear')}
          </button>
        </div>
      </div>
      {copied === 'failed' && (
        <p className="notice notice-warn" role="status">
          {words('hub.copyFailed')}
        </p>
      )}
      <div
        className="monitor-output"
        ref={outputRef}
        role="log"
        aria-label={words('hub.output')}
        data-testid="monitor"
      >
        {dropped > 0 && (
          <div className="monitor-line monitor-info">{words('hub.dropped', { n: dropped })}</div>
        )}
        {lines.length === 0 && partial === '' ? (
          <div className="monitor-line monitor-info">{words('hub.outputHere')}</div>
        ) : null}
        {groupLines(lines).map((group) => (
          <LogLines key={group.key} group={group} showTimes={showTimes} />
        ))}
        {partial !== '' && (
          <div className="monitor-line monitor-out monitor-partial">{partial}</div>
        )}
      </div>
      <form
        className="monitor-input"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSend || input === '') return;
          onSend(input);
          setInput('');
        }}
      >
        <input
          type="text"
          className="text-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={canSend ? words('hub.stdin') : words('hub.stdinIdle')}
          disabled={!canSend}
          aria-label={words('hub.stdinLabel')}
        />
        <button type="submit" className="button" disabled={!canSend || input === ''}>
          {words('hub.send')}
        </button>
      </form>
    </section>
  );
}
