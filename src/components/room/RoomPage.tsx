'use client';

import { useMemo, useSyncExternalStore, type CSSProperties } from 'react';
import { LanguageMenu } from '@/components/LanguageMenu';
import { PageLink as Link } from '@/components/PageLink';
import { QrPicture } from '@/components/QrPicture';
import { useWords } from '@/hooks/useLocale';
import {
  addressAtItsComputer,
  addressReach,
  typedAddress,
  type TypedAddress,
} from '@/lib/compat/address';
import { PROJECT_NAME } from '@/lib/project';
import { qrCode } from '@/lib/share/qr';
import { OnlyHerePicture, ScanPicture, TypePicture, WifiPicture, WindowPicture } from './pictures';

/** `http://` is smaller than the rest: this much of a letter's width. */
const SCHEME_SIZE = 0.5;

const never = () => () => {};

/**
 * What a teacher puts on the big screen (/room, ADR 0057): the address MatPilot was opened at, as
 * large as the screen allows, and its QR code. It asks nobody for the address: it is the page's own,
 * so it is right on a school's copy and on matpilot.org alike. Opened as localhost, no other device
 * could use that address, so it says where the right one is: in the window of scripts/school/serve.py.
 */
export function RoomPage() {
  const words = useWords();
  // The built page is made for no address: its place is kept until the browser says it.
  const origin = useSyncExternalStore(
    never,
    () => window.location.origin,
    () => null,
  );
  const reach = origin === null ? null : addressReach(origin);
  return (
    <div className="room-page">
      <header className="room-bar">
        <Link href="/" className="studio-home" title={words('nav.home', { name: PROJECT_NAME })}>
          {PROJECT_NAME}
        </Link>
        <LanguageMenu />
      </header>
      <main className="room" data-testid="room" data-reach={reach ?? undefined}>
        <h1 className="visually-hidden">{words('room.title')}</h1>
        {origin !== null && reach === 'computer' ? (
          <OnlyHere origin={origin} />
        ) : (
          <ForTheRoom origin={origin} sameNetwork={reach === 'room'} />
        )}
      </main>
    </div>
  );
}

function ForTheRoom({
  origin,
  sameNetwork,
}: {
  readonly origin: string | null;
  /** The address is on this room's network, so a device has to be on it too. */
  readonly sameNetwork: boolean;
}) {
  const words = useWords();
  const code = useMemo(() => (origin === null ? null : qrCode(`${origin}/`)), [origin]);
  return (
    <>
      <section className="room-type">
        <p className="room-way">
          <TypePicture />
          {words('room.type')}
        </p>
        <Address address={origin === null ? null : typedAddress(origin)} />
      </section>
      <div className="room-below">
        {sameNetwork && (
          <p className="room-way room-wifi" data-testid="room-wifi">
            <WifiPicture />
            {words('room.wifi')}
          </p>
        )}
        <section className="room-scan">
          <p className="room-way">
            <ScanPicture />
            {words('room.scan')}
          </p>
          <div className="room-code">
            {code && origin !== null && (
              <QrPicture
                code={code}
                label={words('room.qr', { address: origin })}
                testId="room-qr"
              />
            )}
          </div>
        </section>
      </div>
      {sameNetwork && origin !== null && (
        // For the grown-up, and true on every device: the page cannot know which one it is on.
        <p className="room-robot" data-testid="room-robot">
          {words('room.robot', { address: addressAtItsComputer(origin) })}
        </p>
      )}
    </>
  );
}

/**
 * The address on one line, its letters as wide as the screen allows (globals.css, `--letters`). Its
 * dots, its colon and its dashes have a colour of their own: they are what is missed when it is read aloud.
 */
function Address({ address }: { readonly address: TypedAddress | null }) {
  const letters = address ? address.rest.length + address.scheme.length * SCHEME_SIZE : 12;
  return (
    <p
      className="room-address"
      style={{ '--letters': letters } as CSSProperties}
      data-testid="room-address"
    >
      {address ? (
        <>
          {address.scheme && <span className="room-scheme">{address.scheme}</span>}
          {address.rest.split(/([.:-])/).map((part, index) =>
            index % 2 === 1 ? (
              <span key={index} className="room-mark">
                {part}
              </span>
            ) : (
              part
            ),
          )}
        </>
      ) : (
        '\u00a0'
      )}
    </p>
  );
}

function OnlyHere({ origin }: { readonly origin: string }) {
  const words = useWords();
  return (
    <div className="room-here" data-testid="room-only-here">
      <p className="room-here-address">{origin}</p>
      <p className="room-step">
        <OnlyHerePicture />
        <span>{words('room.onlyHere')}</span>
      </p>
      <p className="room-step">
        <WindowPicture />
        <span>{words('room.window')}</span>
      </p>
    </div>
  );
}
