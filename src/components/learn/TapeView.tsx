'use client';

import { useEffect, useRef } from 'react';
import { ControllerDrawing } from '@/components/blocks/ControllerPanel';
import { Icon } from '@/components/Icon';
import { useLabelTexts } from '@/hooks/useLevelTexts';
import { useWords } from '@/hooks/useLocale';
import { controllerProfile } from '@/lib/controller/layout';
import {
  momentAt,
  stateAt,
  type ControllerMoment,
  type ControllerTape,
} from '@/lib/controller/tape';
import { CONTROLLER_LINE_PREFIX, type ControllerValues } from '@/lib/controller/xbox';
import type { SimResult } from '@/lib/sim/runner';

/**
 * A unit 8 level's recorded controller (ADR 0022): what the driver does and when, counted from
 * when the program connects the controller. While a run plays back, the controller is drawn as
 * the program reads it at that moment, and the moment is marked in the list (which scrolls to
 * keep it in view).
 */
export function TapeView({
  tape,
  own = false,
  result,
  time,
}: {
  tape: ControllerTape;
  /** The child's own recording, not the driver's. */
  own?: boolean;
  result: SimResult | null;
  time: number;
}) {
  const connected = result?.events.find(
    (event) => event.kind === 'print' && event.text === `${CONTROLLER_LINE_PREFIX} connected`,
  );
  const ms = connected && result && result.timeMs > 0 ? time - connected.t : null;
  const now = ms === null ? null : momentAt(tape, ms);
  const state = ms === null ? null : stateAt(tape, ms);
  const values: ControllerValues | null = state && {
    leftX: state.values[0],
    leftY: state.values[1],
    rightX: state.values[2],
    rightY: state.values[3],
    leftTrigger: state.values[4],
    rightTrigger: state.values[5],
    pressed: state.buttons,
  };

  const words = useWords();
  const labelTexts = useLabelTexts();
  // A recording of the child's own, and one in a made level, keep their words.
  const does = (moment: ControllerMoment) => labelTexts?.[moment.words] ?? moment.words;
  const seconds = (ms: number) => words('check.seconds', { n: (ms / 1000).toFixed(1) });
  const list = useRef<HTMLOListElement>(null);
  const index = now ? tape.indexOf(now) : -1;
  useEffect(() => {
    const box = list.current;
    const row = index >= 0 ? (box?.children[index] as HTMLElement | undefined) : undefined;
    if (!box || !row) return;
    // Keep the moment in view inside the list, without scrolling the page.
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
    }
  }, [index]);

  return (
    <section className="learn-tape" aria-labelledby="learn-tape-title" data-testid="learn-tape">
      <h3 id="learn-tape-title">
        <Icon name="controller" /> {words(own ? 'tape.own' : 'tape.driver')}
      </h3>
      <div className="learn-tape-now">
        <ControllerDrawing profile={controllerProfile(null)} values={values} />
        <p role="status" data-testid="learn-tape-now">
          {now ? (
            <>
              <span className="learn-tape-time">{seconds(now.atMs)}</span> {does(now)}
            </>
          ) : (
            words('tape.press')
          )}
        </p>
      </div>
      <ol ref={list} className="learn-tape-list">
        {tape.map((moment) => (
          <li
            key={moment.atMs}
            className={moment === now ? 'learn-tape-current' : undefined}
            aria-current={moment === now ? 'step' : undefined}
          >
            <span className="learn-tape-time">{seconds(moment.atMs)}</span> {does(moment)}
          </li>
        ))}
      </ol>
    </section>
  );
}
