import { TESTED_FIRMWARE_VERSION } from '@/lib/pybricks/baseline';
import { PYBRICKS } from '@/lib/links';
import {
  BlinkIcon,
  CableIcon,
  ComputerIcon,
  HoldButtonIcon,
  ListIcon,
  PowerOffIcon,
} from './icons';
import { ByLocale } from './ByLocale';
import { InstallClip } from './InstallClip';
import { PybricksInstallEs } from './es/PybricksInstallEs';
import { PybricksInstallTh } from './th/PybricksInstallTh';

/** Putting Pybricks on a hub, in the language shown (ADR 0029): Thai in ./th/, Spanish in ./es/. */
export function PybricksInstall({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  return (
    <ByLocale
      th={<PybricksInstallTh headingLevel={headingLevel} />}
      es={<PybricksInstallEs headingLevel={headingLevel} />}
    >
      <PybricksInstallEn headingLevel={headingLevel} />
    </ByLocale>
  );
}

/**
 * Putting Pybricks on a SPIKE Prime hub, in MatPilot's own words, pointing to Pybricks' own
 * installer and guide (their pages and videos are theirs: link, never copy).
 *
 * The installer's screens and words are those https://code.pybricks.com showed on 2026-12-23 (its
 * bundle main.3df8dd72.js), which is newer than the public pybricks-code source: the welcome tour,
 * the menu on the left (Firmware: "Install Pybricks firmware", "Restore LEGO® firmware"; the gear
 * shows and hides it), the hub's picture, licences and name, then "Option 1: Quick update" (turn
 * the hub on, connect the cable, "Check for hubs", Connect, Install) and "Option 2: Manual update"
 * ("Update manually"), which is for a hub last used with an outdated LEGO app or an old Pybricks,
 * or whose light already blinks. Seen up to the browser's list of hubs; what comes after it (what
 * is installed now, what will be, Install) is from the bundle's texts, not from a real hub.
 *
 * The manual way is also in the public source, at pybricks-code commit
 * ea9af98d1fd0a842ed76d3a7f83767f363bc1b17:
 * - the order (hold the button, connect USB, wait for the light, release the button):
 *   https://github.com/pybricks/pybricks-code/blob/ea9af98d1fd0a842ed76d3a7f83767f363bc1b17/src/firmware/bootloaderInstructions/BootloaderInstructions.tsx#L214-L306
 * - the Bluetooth button, the light's "pink-green-blue-off", turning the hub off and unplugging
 *   first, and the device to choose:
 *   https://github.com/pybricks/pybricks-code/blob/ea9af98d1fd0a842ed76d3a7f83767f363bc1b17/src/firmware/bootloaderInstructions/translations/en.json
 *   https://github.com/pybricks/pybricks-code/blob/ea9af98d1fd0a842ed76d3a7f83767f363bc1b17/src/firmware/bootloaderInstructions/BootloaderInstructions.tsx#L58-L62
 *
 * The Bluetooth light once Pybricks is on the hub (two blue blinks and a pause while it waits for
 * a computer), and its button, which turns Bluetooth off and on, a choice the hub keeps:
 * pybricks-micropython at v4.1.3, commit c860b6a00301fb7c6ecd429da11dcb5a6c557c7a:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/light.c#L104-L112
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/hmi_pup.c#L320-L347
 */
function PybricksInstallEn({ headingLevel }: { headingLevel: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section className="doc-section" id="install-pybricks" aria-labelledby="install-pybricks-title">
      <Heading id="install-pybricks-title">Put Pybricks on your hub</Heading>
      <p>
        MatPilot talks to hubs that run <strong>Pybricks</strong>, free firmware made by the
        Pybricks team. You put it on the hub once, with a USB cable; after that MatPilot connects
        over Bluetooth. Pybricks’ own installer does the work:
      </p>
      <InstallClip />
      <ol className="doc-steps">
        <li>
          <ComputerIcon />
          <div>
            <strong>Open the installer.</strong> On a computer with Chrome or Edge, go to{' '}
            <a href={PYBRICKS.app} target="_blank" rel="noopener">
              code.pybricks.com
            </a>{' '}
            and close its welcome tour. In the menu on the left, under Firmware, choose{' '}
            <strong>Install Pybricks firmware</strong>. No menu? Press the gear.
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>Answer its questions.</strong> Choose your hub’s picture (SPIKE Prime is the big
            yellow one with a white top), accept the licences, and give the hub a name.
          </div>
        </li>
        <li>
          <CableIcon />
          <div>
            <strong>Plug in the hub.</strong> Turn it on, and plug the USB cable (micro-USB) into
            the computer and the hub.
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>Install.</strong> Under Quick update, press <strong>Check for hubs</strong>,
            choose your hub in the browser’s list and press Connect, then Install. Keep the cable in
            until the installer says it is done.
          </div>
        </li>
      </ol>
      <p>
        <strong>The installer can’t find your hub?</strong> Press <strong>Update manually</strong>{' '}
        there, and do this instead:
      </p>
      <ol className="doc-steps">
        <li>
          <PowerOffIcon />
          <div>
            <strong>Get the hub ready.</strong> Unplug its USB cable, and turn the hub off: hold the
            big round button until its lights go out.
          </div>
        </li>
        <li>
          <HoldButtonIcon />
          <div>
            <strong>Hold the Bluetooth button</strong>, the small one in the corner, and keep
            holding it.
          </div>
        </li>
        <li>
          <CableIcon />
          <div>
            <strong>Plug in the USB cable</strong> with your other hand.
          </div>
        </li>
        <li>
          <BlinkIcon />
          <div>
            <strong>Wait for the light.</strong> When the Bluetooth light blinks pink, green, blue,
            let go of the button.
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>Choose the hub.</strong> Press Install. In the browser’s list, choose “LEGO
            Technic Large Hub in DFU Mode” and press Connect. Wait until the installer says it is
            done.
          </div>
        </li>
      </ol>
      <p className="doc-actions">
        <a className="button button-primary" href={PYBRICKS.app} target="_blank" rel="noopener">
          Open the Pybricks installer
        </a>
        <a className="button" href={PYBRICKS.installGuide} target="_blank" rel="noopener">
          Pybricks’ guide, with a video
        </a>
      </p>
      <ul className="doc-notes">
        <li>
          Nothing happens when you plug the hub in? Some phone cables only charge: try another
          cable.
        </li>
        <li>
          On Windows, the browser’s list may be empty the first time: the computer needs a USB
          driver. The installer’s <strong>Show instructions</strong> has the steps; do them with a
          grown-up. Linux needs a setting first (
          <a href={PYBRICKS.linux} target="_blank" rel="noopener">
            Pybricks on Linux
          </a>
          ).
        </li>
        <li>
          With Pybricks on it, the hub’s small Bluetooth light blinks blue twice, then pauses, while
          it waits for a computer. No blue at all? Its Bluetooth is off: press the Bluetooth button
          once.
        </li>
        <li>
          Want the LEGO® app back? The installer’s menu has <strong>Restore LEGO® firmware</strong>{' '}
          one line down.
        </li>
        <li>
          MatPilot is tested with Pybricks v{TESTED_FIRMWARE_VERSION}. When you connect, it shows
          the version your hub has, and says so when it is another one.
        </li>
      </ul>
    </section>
  );
}
