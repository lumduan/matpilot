import { PageLink as Link } from '@/components/PageLink';
import { useHubProbe } from '@/hooks/useHubProbe';
import { useWords } from '@/hooks/useLocale';
import type { HubInfo, HubProbeState } from '@/lib/ble';
import { sayPhrase } from '@/lib/i18n/phrase';
import type { Words } from '@/lib/i18n/words';
import { assessFirmwareBaseline, TESTED_FIRMWARE_VERSION } from '@/lib/pybricks/baseline';
import { errorWords } from './hub/status';

interface HubPanelProps {
  /** True only when every compatibility check passed. */
  readonly compatible: boolean;
  readonly checking: boolean;
}

export function HubPanel({ compatible, checking }: HubPanelProps) {
  const { state, connect, disconnect } = useHubProbe();
  const words = useWords();
  const showDisconnect = state.status === 'connecting' || state.status === 'connected';
  const canConnect = compatible && state.status !== 'requesting';

  return (
    <section className="card" aria-labelledby="hub-heading">
      <div className="card-header">
        <h2 id="hub-heading">{words('hub.probe.title')}</h2>
        {showDisconnect ? (
          <button type="button" className="button" onClick={disconnect}>
            {words('hub.disconnect')}
          </button>
        ) : (
          <button
            type="button"
            className="button button-primary"
            onClick={connect}
            disabled={!canConnect}
          >
            {words('hub.connectTo')}
          </button>
        )}
      </div>

      <p className="muted">{words('hub.probe.about', { version: TESTED_FIRMWARE_VERSION })}</p>

      {!compatible && (
        <p className="muted" data-testid="connect-disabled-reason">
          {checking ? words('hub.probe.waitChecks') : words('hub.probe.checkFailed')}
        </p>
      )}

      <div aria-live="polite" data-testid="hub-status" data-status={state.status}>
        <ProbeStatus state={state} />
      </div>
    </section>
  );
}

function hubLabel(words: Words, name: string | null): string {
  return name ? words('hub.quoted', { name }) : words('hub.theHub');
}

/** Human-readable hub probe state. Also used by the hardware test page. */
export function ProbeStatus({ state }: { state: HubProbeState }) {
  const words = useWords();
  switch (state.status) {
    case 'idle':
      return <p className="muted">{words('hub.probe.idle')}</p>;
    case 'requesting':
      return <p className="notice">{words('hub.probe.requesting')}</p>;
    case 'no-device-selected':
      return (
        <div className="notice">
          <p>
            <strong>{words('hub.link.noneSelected')}</strong>
          </p>
          <p>{words('hub.probe.noneSelected')}</p>
        </div>
      );
    case 'connecting':
      return (
        <p className="notice">
          {words('hub.probe.connecting', { name: hubLabel(words, state.deviceName) })}
        </p>
      );
    case 'connected':
      return <HubDetails hub={state.hub} />;
    case 'disconnected': {
      const name = hubLabel(words, state.deviceName);
      if (state.reason === 'user') {
        return (
          <div className="notice">
            <p>
              <strong>{words('hub.link.disconnected')}</strong>
            </p>
            <p>{words('hub.probe.disconnectedFrom', { name })}</p>
          </div>
        );
      }
      return (
        <div className="notice notice-warn">
          <p>
            <strong>{words('hub.probe.hubDisconnected')}</strong>
          </p>
          <p>
            {state.reason === 'connection-lost-during-setup'
              ? words('hub.probe.lostEarly', { name })
              : words('hub.probe.lost', { name })}{' '}
            {words('hub.probe.lostHelp')}
          </p>
        </div>
      );
    }
    case 'error': {
      const error = errorWords(state.error, words);
      return (
        <div className="notice notice-error" role="alert">
          <p>
            <strong>{words('hub.error.heading', { title: error.title })}</strong>
          </p>
          <p>{error.message}</p>
          {state.error.detail && (
            <details>
              <summary>{words('hub.error.details')}</summary>
              <code>{state.error.detail}</code>
            </details>
          )}
        </div>
      );
    }
  }
}

function HubDetails({ hub }: { hub: HubInfo }) {
  const words = useWords();
  const baseline = assessFirmwareBaseline(hub.firmwareVersion);
  return (
    <div className="notice notice-ok">
      <p>
        <strong>{words('hub.probe.connectedTo', { name: hubLabel(words, hub.name) })}</strong>
      </p>
      <dl className="hub-info">
        <dt>{words('hub.probe.deviceName')}</dt>
        <dd data-testid="hub-name">{hub.name ?? words('hub.probe.noName')}</dd>
        <dt>{words('hub.probe.firmware')}</dt>
        <dd data-testid="hub-firmware">
          <code>{hub.firmwareRevision || words('hub.probe.empty')}</code>
          <span className="muted"> {sayPhrase(words, baseline.words)}</span>
          {baseline.comparison === 'older' && (
            <>
              {' '}
              <Link href="/docs/get-started#install-pybricks">{words('hub.probe.update')}</Link>
            </>
          )}
        </dd>
        <dt>{words('hub.probe.protocol')}</dt>
        <dd data-testid="hub-protocol">
          <code>{hub.protocolRevision || words('hub.probe.empty')}</code>
          <span className="muted"> {words('hub.probe.protocolNote')}</span>
        </dd>
      </dl>
    </div>
  );
}
