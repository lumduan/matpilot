import { downloadBlob } from './downloadFile';

export type PictureState = 'ready' | 'making' | 'saved' | 'failed';

/**
 * Saves a canvas as a PNG: a phone or tablet shows its own Share sheet, where a person chooses to
 * keep it or whom to send it to; elsewhere it goes to Downloads. MatPilot sends nothing. `ready`:
 * there is nothing to say (the sheet was closed, or a window says that this app saves no file).
 */
export async function savePicture(
  fileName: string,
  canvas: HTMLCanvasElement,
): Promise<Exclude<PictureState, 'making'>> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) return 'failed';
  const file = new File([blob], fileName, { type: 'image/png' });
  // The Share sheet is for a finger: on a computer a file in Downloads is what is expected.
  const shares =
    window.matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] });
  if (shares) {
    try {
      await navigator.share({ files: [file] });
      return 'ready';
    } catch (error) {
      // Closed without choosing: nothing to say. Refused: the file is saved instead.
      if (error instanceof DOMException && error.name === 'AbortError') return 'ready';
    }
  }
  return downloadBlob(fileName, blob) ? 'saved' : 'ready';
}
