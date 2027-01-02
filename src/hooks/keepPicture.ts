import { downloadBlob } from './downloadFile';

/**
 * - `saved`: in Downloads, and the page may say so;
 * - `handed`: the sheet was shown, whatever was chosen there: nothing to say;
 * - `not-here`: this browser saves no file, and a window says why (./downloadFile.ts).
 */
export type Kept = 'saved' | 'handed' | 'not-here';

/**
 * Hands a picture or a film to the person: a phone or tablet shows its own Share sheet, where they
 * choose to keep it or whom to send it to; elsewhere it goes to Downloads. MatPilot sends nothing.
 * Called from a press, or the browser shows no sheet.
 */
export async function keepFile(fileName: string, blob: Blob): Promise<Kept> {
  const file = new File([blob], fileName, { type: blob.type });
  // The Share sheet is for a finger: on a computer a file in Downloads is what is expected.
  const shares =
    window.matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] });
  if (shares) {
    try {
      await navigator.share({ files: [file] });
      return 'handed';
    } catch (error) {
      // Closed without choosing: nothing to say. Refused: the file is saved instead.
      if (error instanceof DOMException && error.name === 'AbortError') return 'handed';
    }
  }
  return downloadBlob(fileName, blob) ? 'saved' : 'not-here';
}

/** A picture (a PNG). */
export const keepPicture = (fileName: string, blob: Blob): Promise<Kept> =>
  keepFile(fileName, new Blob([blob], { type: 'image/png' }));
