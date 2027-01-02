/**
 * What a page's address decides (ADR 0057, a copy for a school). MatPilot can come from a computer
 * in the same room, over plain http://. Browsers call such a page "not a secure context" and take
 * Bluetooth, USB, the copy on this device and the clipboard away from it, in every browser alike, so
 * the page must say that it is the address, never that the browser is too old. The computer that
 * gives MatPilot away has all of them at http://localhost: "Is origin potentially trustworthy?",
 * https://www.w3.org/TR/secure-contexts/#is-origin-trustworthy.
 */

/** Who can open an address: anybody, the devices of this network, or this computer alone. */
export type AddressReach = 'everywhere' | 'room' | 'computer';

/** Who can open this address, from its own words: a link made on the page starts with it. */
export function addressReach(address: string): AddressReach {
  const { protocol, hostname } = new URL(address);
  if (protocol !== 'http:') return 'everywhere';
  const here =
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname === '[::1]' ||
    /^127(?:\.\d+){3}$/.test(hostname);
  return here ? 'computer' : 'room';
}

/**
 * Whether this page came from a computer in the room or from this one: a copy, which may leave things
 * out (a school's has no lesson clips). What the site's own host does not have there is a fault.
 */
export function servedNearby(address: string | undefined = globalThis.location?.href): boolean {
  return address !== undefined && addressReach(address) !== 'everywhere';
}

/**
 * Whether the browser takes those things away from this page because of its address. Only when it
 * says so itself: `false` where there is no such word (a test, the static export).
 */
export function plainAddress(
  globals: { readonly isSecureContext?: boolean } = globalThis,
): boolean {
  return globals.isSecureContext === false;
}

/**
 * The same site at the computer that gives it away, where browsers allow what they refuse at the
 * room's address, a robot above all (scripts/school/serve.py listens at the same number there).
 */
export function addressAtItsComputer(origin: string): string {
  const { port } = new URL(origin);
  return `http://localhost${port && `:${port}`}`;
}

/** An address as somebody types it, in two parts: what goes in front, then the rest. */
export interface TypedAddress {
  /** `http://`, which a browser may need to be told; nothing where it finds the page without. */
  readonly scheme: string;
  /** The computer's or the site's name, with its number if it has one: `192.168.1.23:8000`. */
  readonly rest: string;
}

/**
 * The shortest way to type this address. `https://` may be left out: a browser that tries `http://`
 * first is sent on by the site's own host. At a plain `http://` address nobody sends it on, so there
 * it is part of what is typed (/room, and scripts/school/copy-readme.txt).
 */
export function typedAddress(origin: string): TypedAddress {
  const { protocol, host } = new URL(origin);
  return { scheme: protocol === 'https:' ? '' : `${protocol}//`, rest: host };
}
