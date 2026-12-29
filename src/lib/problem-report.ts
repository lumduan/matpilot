/**
 * Telling MatPilot's maintainers about something that does not work (proposed 2026-12-30): what
 * they always have to ask first, written down by the page itself, for a grown-up to look over and
 * send. Nothing is sent by MatPilot: the person copies it, or opens GitHub's own page with it
 * filled in, where they read it, change it and press the button themselves.
 *
 * It holds the browser and the device's kind, never a name, a program or an address with anything
 * in it: what is written on GitHub can be read by anyone.
 */

import { describeBrowser, describeOs } from './hwtest/report';
import type { TestEnvironment } from './hwtest/environment';
import { MATPILOT_SOURCE } from './links';

export interface ProblemDetails {
  /** The site's host only: matpilot.org, dev.matpilot.org, or a school's own copy. */
  readonly host: string;
  /** "2026-12-30": the site changes often, so the day says which version it was. */
  readonly day: string;
  readonly environment: TestEnvironment;
  readonly width: number;
  readonly height: number;
  readonly touch: boolean;
  /** The language the site is shown in. */
  readonly language: string;
  /** Opened from the copy kept on this device, which may be older than the site. */
  readonly offlineCopy: boolean;
  readonly bluetooth: boolean;
  readonly usb: boolean;
}

const yes = (value: boolean) => (value ? 'yes' : 'no');

/** The details, in English whatever the site shows: the maintainers and other helpers read them. */
export function problemDetails(details: ProblemDetails): string {
  return [
    `Site: ${details.host} on ${details.day}, shown in ${details.language}`,
    `Offline copy: ${yes(details.offlineCopy)}`,
    `Browser: ${describeBrowser(details.environment, true)}`,
    `System: ${describeOs(details.environment)}`,
    `Window: ${details.width} x ${details.height}${details.touch ? ', touch screen' : ''}`,
    `Bluetooth: ${yes(details.bluetooth)}, USB: ${yes(details.usb)}`,
  ].join('\n');
}

/** What the person fills in: the three things that let someone else see the same problem. */
export function problemText(
  details: string,
  asks: { readonly did: string; readonly wanted: string; readonly happened: string },
): string {
  return `${asks.did}\n\n\n${asks.wanted}\n\n\n${asks.happened}\n\n\n---\n${details}\n`;
}

/** GitHub answers "URI too long" to a much longer address; a Thai letter takes nine characters. */
const LONGEST_ADDRESS = 7000;

/**
 * GitHub's page for a new report, with `text` filled in, or empty when it is too long for an
 * address (the page copies the text too, to paste there):
 * https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-an-issue#creating-an-issue-from-a-url-query
 */
export function problemAddress(text: string): string {
  const empty = `${MATPILOT_SOURCE}/issues/new`;
  const filled = `${empty}?body=${encodeURIComponent(text)}`;
  return filled.length <= LONGEST_ADDRESS ? filled : empty;
}
