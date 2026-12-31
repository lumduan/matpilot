import { downloadBlob } from './downloadFile';

/**
 * Hands a picture (a PNG) to the person: a phone or tablet shows its own Share sheet, where they
 * choose to keep it or whom to send it to; elsewhere it goes to Downloads. MatPilot sends nothing.
 *
 * - `saved`: in Downloads, and the page may say so;
 * - `handed`: the sheet was shown, whatever was chosen there: nothing to say;
 * - `not-here`: this browser saves no file, and a window says why (./downloadFile.ts).
 */
export async function keepPicture(
  fileName: string,
  blob: Blob,
): Promise<'saved' | 'handed' | 'not-here'> {
  const file = new File([blob], fileName, { type: 'image/png' });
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
