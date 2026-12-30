import { inAppHere } from '@/lib/compat/in-app';
import { refusedFiles } from '@/lib/compat/refused-file';

/**
 * Saves `text` as a file through the browser's download, usually into Downloads. False when the
 * page is open inside another app, where no file can be saved: a window then says so
 * (src/components/RefusedFile.tsx), and the page must not say it was saved.
 */
export function downloadTextFile(
  fileName: string,
  text: string,
  type = 'application/json',
): boolean {
  return downloadBlob(fileName, new Blob([text], { type }));
}

/** Saves a file of bytes (a picture) the same way. */
export function downloadBlob(fileName: string, blob: Blob): boolean {
  if (inAppHere()) {
    refusedFiles.refuse({ fileName, blob });
    return false;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers read the URL after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
