'use client';

import { useWords } from '@/hooks/useLocale';
import type { LiveDevices } from '@/hooks/useLiveDevices';
import { LIVE_PORTS, type LiveDevice, type LivePort, type LiveReading } from '@/lib/devices/live';
import { isWordKey, sayPhrase } from '@/lib/i18n/phrase';
import type { Words } from '@/lib/i18n/words';

/** A device's name by its type id (the names of src/lib/devices/live.ts, in any language). */
function deviceWord(words: Words, typeId: number): string {
  const key = `hub.device.${typeId}`;
  return isWordKey(key) ? words(key) : words('hub.device.unknown', { id: typeId });
}

/** A colour the colour sensor sees (src/lib/devices/hub-source.ts's LIVE_COLORS). */
function colorWord(words: Words, color: string | null): string {
  const key = `hub.color.${color ?? 'unknown'}`;
  return isWordKey(key) ? words(key) : words('hub.color.unknown');
}

function statusMessage(live: LiveDevices, words: Words): string | null {
  switch (live.status) {
    case 'connect':
      return words('hub.live.connect');
    case 'unsupported':
      return words('hub.live.unsupported');
    case 'off':
      return words('hub.live.off');
    case 'paused':
      return words('hub.live.paused');
    case 'starting':
      return live.snapshot.reading ? null : words('hub.live.starting');
    case 'live':
      return null;
    case 'stopped':
      return words('hub.live.stopped');
    case 'error':
      return live.error
        ? `${words('hub.live.error')} ${sayPhrase(words, live.error)}`
        : words('hub.live.error');
  }
}

/**
 * What is plugged into ports A to F, with live values, like the port view of the LEGO apps
 * (docs/adr/0009-live-device-values.md). Values show while the hub is idle; they pause while the
 * user's program runs, and the last values stay greyed out.
 */
export function DeviceBar({ live }: { live: LiveDevices }) {
  const words = useWords();
  const reading = live.snapshot.reading;
  const fresh = live.status === 'live';
  const message = statusMessage(live, words);
  const canSwitch = live.status !== 'connect' && live.status !== 'unsupported';
  return (
    <section
      className="device-bar"
      aria-label={words('hub.live.label')}
      data-testid="device-bar"
      data-status={live.status}
    >
      {canSwitch && (
        <label className="device-switch">
          <input
            type="checkbox"
            role="switch"
            checked={live.enabled}
            onChange={(event) => live.setEnabled(event.target.checked)}
          />
          <span>{words('hub.live.switch')}</span>
        </label>
      )}
      {reading && live.status !== 'connect' && live.status !== 'off' && (
        <ul className={fresh ? 'device-chips' : 'device-chips device-chips-stale'}>
          {LIVE_PORTS.map((port) => (
            <DeviceChip key={port} port={port} device={reading.ports[port]} />
          ))}
          <HubChip tilt={reading.tilt} />
        </ul>
      )}
      {message && (
        <p className="device-bar-message" role="status">
          {message}
          {(live.status === 'stopped' || live.status === 'error') && (
            <button type="button" className="button button-small" onClick={live.resume}>
              {live.status === 'stopped' ? words('hub.resume') : words('level.tryAgain')}
            </button>
          )}
        </p>
      )}
    </section>
  );
}

function describe(
  device: LiveDevice,
  words: Words,
): { value: string; detail: string; label: string } {
  const name = deviceWord(words, device.typeId);
  switch (device.kind) {
    case 'motor':
      return {
        value: `${device.angle}°`,
        detail: `${name} · ${device.speed}°/s`,
        label: words('hub.device.motor', { name, angle: device.angle, speed: device.speed }),
      };
    case 'color': {
      const color = colorWord(words, device.color);
      return {
        value: color,
        detail: `${name} · ${device.reflection} %`,
        label: words('hub.device.color', { name, color, reflection: device.reflection }),
      };
    }
    case 'distance':
      return device.distance === null
        ? {
            value: words('hub.device.nothing'),
            detail: name,
            label: words('hub.device.nothingNear', { name }),
          }
        : {
            value: words('check.mm', { n: device.distance }),
            detail: name,
            label: words('hub.device.distance', { name, n: device.distance }),
          };
    case 'force': {
      const force = device.force.toFixed(1);
      return {
        value: `${force} N`,
        detail: device.pressed ? words('hub.device.pressed', { name }) : name,
        label: words(device.pressed ? 'hub.device.forcePressed' : 'hub.device.force', {
          name,
          force,
        }),
      };
    }
    case 'other':
      return { value: '—', detail: name, label: words('hub.device.notRead', { name }) };
  }
}

function DeviceChip({ port, device }: { port: LivePort; device: LiveDevice | null }) {
  const words = useWords();
  if (!device) {
    const empty = words('hub.device.empty');
    return (
      <li
        className="device-chip device-chip-empty"
        aria-label={words('hub.device.port', { port, device: empty })}
      >
        <span className="device-port">{port}</span>
        <span className="device-text">
          <span className="device-value">{empty}</span>
        </span>
      </li>
    );
  }
  const { value, detail, label } = describe(device, words);
  return (
    <li
      className={`device-chip device-chip-${device.kind}`}
      aria-label={words('hub.device.port', { port, device: label })}
      data-port={port}
    >
      <span className="device-port">{port}</span>
      {device.kind === 'color' ? (
        <span
          className={`device-swatch swatch-${(device.color ?? 'unknown').toLowerCase()}`}
          aria-hidden="true"
        />
      ) : (
        <DeviceIcon kind={device.kind} pressed={device.kind === 'force' && device.pressed} />
      )}
      <span className="device-text">
        <span className="device-value">{value}</span>
        <span className="device-detail">{detail}</span>
      </span>
    </li>
  );
}

function HubChip({ tilt }: { tilt: LiveReading['tilt'] }) {
  const words = useWords();
  return (
    <li
      className="device-chip device-chip-hub"
      aria-label={words('hub.device.tilt', { pitch: tilt.pitch, roll: tilt.roll })}
    >
      <span className="device-port">{words('hub.hub')}</span>
      <span className="device-text">
        <span className="device-value">
          {tilt.pitch}° / {tilt.roll}°
        </span>
        <span className="device-detail">{words('hub.device.tiltDetail')}</span>
      </span>
    </li>
  );
}

function DeviceIcon({ kind, pressed }: { kind: LiveDevice['kind']; pressed: boolean }) {
  const common = {
    className: 'device-icon',
    viewBox: '0 0 20 20',
    width: 20,
    height: 20,
    'aria-hidden': true,
    focusable: false,
  } as const;
  const stroke = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  switch (kind) {
    case 'motor':
      // A hub with a turning arrow.
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="2.2" {...stroke} />
          <path d="M16 10a6 6 0 1 1-2.2-4.6" {...stroke} />
          <path d="M14.4 2.8l-.6 2.6 2.6.5" {...stroke} />
        </svg>
      );
    case 'distance':
      // The sensor's two "eyes".
      return (
        <svg {...common}>
          <circle cx="6.5" cy="10" r="3" {...stroke} />
          <circle cx="13.5" cy="10" r="3" {...stroke} />
        </svg>
      );
    case 'force':
      // A button that fills when pressed.
      return (
        <svg {...common}>
          <rect x="4" y="9" width="12" height="7" rx="1.5" {...stroke} />
          <rect
            x="7"
            y={pressed ? '6.5' : '4'}
            width="6"
            height={pressed ? '2.5' : '5'}
            rx="1"
            fill={pressed ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="4" y="4" width="12" height="12" rx="2" {...stroke} />
        </svg>
      );
  }
}
