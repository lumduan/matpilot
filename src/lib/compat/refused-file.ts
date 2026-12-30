/**
 * A file the page would not hand over, because the page is open inside another app (./in-app.ts).
 * There a download of a file made on the page never arrives, in any of the apps tested
 * (https://github.com/shalanah/inapp-debugger/blob/3ba5e29b2b16ff8d6520ffbf202b980a6bccfefa/README.md,
 * "Blob Url download"): Android's WebView gives the app only an address that means nothing outside
 * the page, and an iPhone app that does not ask for downloads opens the file over the page instead.
 * So src/hooks/downloadFile.ts does not try, and one window says so in words
 * (src/components/RefusedFile.tsx).
 */
export interface RefusedFile {
  readonly fileName: string;
  readonly blob: Blob;
}

class RefusedFiles {
  #now: RefusedFile | null = null;
  readonly #listeners = new Set<() => void>();

  /** The file the window is about, or null while it is closed. */
  get now(): RefusedFile | null {
    return this.#now;
  }

  refuse(file: RefusedFile): void {
    this.#set(file);
  }

  /** The person read it. */
  close(): void {
    if (this.#now) this.#set(null);
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #set(file: RefusedFile | null): void {
    this.#now = file;
    for (const listener of [...this.#listeners]) listener();
  }
}

/** One for the page. */
export const refusedFiles = new RefusedFiles();

/** The parts of `navigator` that open the device's own share sheet. */
export interface SharingNavigator {
  readonly canShare?: (data: { files: File[] }) => boolean;
  readonly share?: (data: { files: File[] }) => Promise<void>;
}

const asFile = ({ fileName, blob }: RefusedFile): File =>
  new File([blob], fileName, { type: blob.type });

/**
 * Whether this app's web view can hand the file to the device's share sheet, which can keep it.
 * WebKit turns that on for every app on an iPhone
 * (https://github.com/WebKit/WebKit/blob/bddb3b4b8f3cf9f685b8a6b75f9dafec04941853/Source/WTF/Scripts/Preferences/UnifiedWebPreferences.yaml#L8241-L8266);
 * Android's WebView has no `navigator.share`
 * (https://github.com/mdn/browser-compat-data/blob/ce49519efbe89cd13594acc5bef59bec2e48a550/api/Navigator.json).
 */
export function canShareFile(file: RefusedFile, nav: SharingNavigator): boolean {
  try {
    return typeof nav.share === 'function' && nav.canShare?.({ files: [asFile(file)] }) === true;
  } catch {
    return false;
  }
}

/** Opens the share sheet with the file. False when it could not; closing it is no failure. */
export async function shareFile(file: RefusedFile, nav: SharingNavigator): Promise<boolean> {
  try {
    await nav.share?.({ files: [asFile(file)] });
    return true;
  } catch (error) {
    return error instanceof Error && error.name === 'AbortError';
  }
}
