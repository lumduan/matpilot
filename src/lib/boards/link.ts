/**
 * The bytes to and from a board, as the MicroPython client (./raw-repl.ts) sees them: whatever
 * carries them (a USB cable through Web Serial in ./board-port.ts, a pretend board in the tests),
 * the client only sends bytes and hears bytes.
 */
export interface ByteLink {
  /** Sends bytes, in the order asked. Rejects with a `BoardError` when the link is gone. */
  write(bytes: Uint8Array): Promise<void>;
  /** Every piece received from now on. Returns the way to stop listening. */
  onBytes(listener: (bytes: Uint8Array) => void): () => void;
  /** The link went away by itself (the cable was pulled). Returns the way to stop listening. */
  onLost(listener: () => void): () => void;
}

/** What can go wrong between the page and the board, each said in its own words on the page. */
export type BoardErrorCode =
  /** The browser's list was closed without a choice, or had nothing in it. */
  | 'cancelled'
  /** The browser or the computer does not let the page use the port. */
  | 'blocked'
  /** The port would not open: another program has it, or the board was just unplugged. */
  | 'cannot-open'
  /** The cable was pulled, or the board went away. */
  | 'lost'
  /** The board did not answer in time. */
  | 'silent'
  /** The board answered, but not as MicroPython's raw REPL does. */
  | 'garbled'
  /** The program is longer than this page sends. */
  | 'too-long';

export class BoardError extends Error {
  override readonly name = 'BoardError';
  readonly code: BoardErrorCode;
  /** What was received instead of the answer, for the page to show. */
  readonly seen: string;

  constructor(code: BoardErrorCode, message: string, seen = '') {
    super(message);
    this.code = code;
    this.seen = seen;
  }
}
