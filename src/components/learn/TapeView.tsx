import { CONTROLLER_LINE_PREFIX } from '@/lib/controller/xbox';
import { momentAt, type ControllerTape } from '@/lib/controller/tape';
import type { SimResult } from '@/lib/sim/runner';

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/**
 * A unit 8 level's recorded controller (ADR 0022): what the driver does and when, counted from
 * when the program connects the controller. While a run plays back, the moment the program is
 * reading is marked.
 */
export function TapeView({
  tape,
  result,
  time,
}: {
  tape: ControllerTape;
  result: SimResult | null;
  time: number;
}) {
  const connected = result?.events.find(
    (event) => event.kind === 'print' && event.text === `${CONTROLLER_LINE_PREFIX} connected`,
  );
  const now = connected && result && result.timeMs > 0 ? momentAt(tape, time - connected.t) : null;
  return (
    <section className="learn-tape" aria-labelledby="learn-tape-title" data-testid="learn-tape">
      <h3 id="learn-tape-title">🎮 The driver’s recording</h3>
      <ol>
        {tape.map((moment) => (
          <li
            key={moment.atMs}
            className={moment === now ? 'learn-tape-now' : undefined}
            aria-current={moment === now ? 'step' : undefined}
          >
            <span className="learn-tape-time">{seconds(moment.atMs)}</span> {moment.words}
          </li>
        ))}
      </ol>
    </section>
  );
}
