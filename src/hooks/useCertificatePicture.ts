'use client';

import { useCallback, useState, type RefObject } from 'react';
import {
  CERTIFICATE_WIDTH,
  certificateHeight,
  drawCertificate,
  type CertificateWords,
} from '@/lib/learn/certificate-picture';
import { keepPicture } from './keepPicture';

/** A picture of this site, ready to draw; `null` when it does not come: the rest is drawn still. */
async function pictureFrom(src: string): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.src = src;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

/** A drawing on the page as a picture: a canvas takes no `<svg>` element itself. */
function svgSource(svg: SVGSVGElement): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  // Firefox draws an SVG without a size of its own as nothing.
  copy.setAttribute('width', '500');
  copy.setAttribute('height', '500');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
}

export type PictureState = 'ready' | 'making' | 'saved' | 'failed';

/** Saves the certificate as a PNG, or hands it to a phone's Share sheet (./keepPicture.ts). */
export function useCertificatePicture(face: RefObject<HTMLElement | null>) {
  const [state, setState] = useState<PictureState>('ready');
  const save = useCallback(
    async (
      fileName: string,
      words: CertificateWords,
      levels: readonly { readonly id: string; readonly label: string }[],
    ) => {
      setState('making');
      try {
        const svg = face.current?.querySelector<SVGSVGElement>('svg.learner-face');
        const [drawnFace, ...pictures] = await Promise.all([
          svg ? pictureFrom(svgSource(svg)) : null,
          ...levels.map(({ id }) => pictureFrom(`/learn-thumbs/${id}.webp`)),
        ]);
        const canvas = document.createElement('canvas');
        canvas.width = CERTIFICATE_WIDTH;
        canvas.height = Math.round(certificateHeight(levels.length, words.name !== ''));
        const pen = canvas.getContext('2d');
        if (!pen) throw new Error('no canvas');
        drawCertificate(
          pen,
          words,
          drawnFace ?? null,
          levels.map(({ label }, index) => ({ label, picture: pictures[index] ?? null })),
        );
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
        if (!blob) throw new Error('no picture');
        setState((await keepPicture(fileName, blob)) === 'saved' ? 'saved' : 'ready');
      } catch {
        setState('failed');
      }
    },
    [face],
  );
  return { state, save };
}
