import { keepPicture } from './keepPicture';

export type PictureState = 'ready' | 'making' | 'saved' | 'failed';

/**
 * Saves a canvas as a PNG (./keepPicture.ts). `ready`: there is nothing to say (the Share sheet was
 * shown, or a window says that this app saves no file).
 */
export async function savePicture(
  fileName: string,
  canvas: HTMLCanvasElement,
): Promise<Exclude<PictureState, 'making'>> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) return 'failed';
  return (await keepPicture(fileName, blob)) === 'saved' ? 'saved' : 'ready';
}
