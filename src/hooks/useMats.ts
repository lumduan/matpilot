'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MatError,
  matFileName,
  newMatId,
  parseMatFile,
  serializeMatFile,
  validMatSize,
  type Mat,
} from '@/lib/mats/mat';
import { EXAMPLE_MAT_URL, exampleMat } from '@/lib/mats/example';
import type { PageSize } from '@/lib/mats/pdf-box';
import { poseInMiddle } from '@/lib/mats/pose';
import {
  canvasToPng,
  fromBase64,
  openPdf,
  pictureSize,
  toBase64,
  type PdfMat,
} from '@/lib/mats/picture';
import { deleteMat, listMats, matFiles, saveMat } from '@/lib/mats/store';
import type { RobotProfile } from '@/lib/robots/profile';
import { putBackAt } from '@/lib/put-back';
import { keepWatch } from '@/lib/storage/keep';
import { SaveSoon } from '@/lib/storage/save-soon';
import { downloadTextFile } from './downloadFile';
import { useFollowOtherWindow } from './useFollowOtherWindow';

/**
 * The mats kept in this browser (ADR 0016, step 7b): their list, the one open, its picture, and
 * adding one from a PDF or a picture. Mats live in IndexedDB (src/lib/mats/store.ts).
 */

const OPEN_KEY = 'matpilot.mats.open.v1';

/** A file chosen to become a mat, before it is added. */
export type MatDraft =
  | {
      readonly kind: 'pdf';
      readonly file: File;
      readonly pdf: PdfMat;
      readonly pageCount: number;
      /** The first page's real size. */
      readonly size: PageSize;
    }
  | {
      readonly kind: 'image';
      readonly file: File;
      readonly pixelWidth: number;
      readonly pixelHeight: number;
    };

export interface MatChoice {
  readonly name: string;
  readonly page: number;
  /** For a picture: its size, typed in. */
  readonly widthMm?: number;
  readonly heightMm?: number;
  readonly rulesId: string | null;
  /** On a table with walls round it, or flat on the floor (`Mat.walls`). */
  readonly walls: boolean;
  /** The robot that stands on it from the start, in the middle. */
  readonly robot: RobotProfile | null;
}

export interface MatsStore {
  readonly status: 'loading' | 'ready' | 'error';
  readonly error: string | null;
  readonly mats: readonly Mat[];
  readonly open: Mat | null;
  /** The open mat's picture, once drawn. */
  readonly picture: ImageBitmap | null;
  /** Drawing a mat: adding one or loading a mat file. */
  readonly busy: boolean;
  readonly setOpen: (id: string) => void;
  readonly inspect: (file: File) => Promise<MatDraft>;
  readonly create: (draft: MatDraft, choice: MatChoice) => Promise<Mat>;
  /** Saves the mat's description (areas, where the robot stands, its name). */
  readonly update: (mat: Mat) => void;
  /** Deletes the mat; gives what puts it back, its picture and its file too. */
  readonly remove: (id: string) => Promise<() => Promise<void>>;
  readonly exportFile: (mat: Mat) => Promise<string | null>;
  /** The mat file's text (description and source file), for saving to GitHub. */
  readonly fileText: (mat: Mat) => Promise<string>;
  readonly importFile: (text: string) => Promise<Mat>;
  /**
   * Adds MatPilot's example mat, Harbour Town (src/lib/mats/example.ts), from its PDF on this site,
   * and opens it; `robot`, when given, stands in its garage.
   */
  readonly addExample: (robot: RobotProfile | null) => Promise<Mat>;
}

const readOpen = () => {
  try {
    return window.localStorage.getItem(OPEN_KEY);
  } catch {
    return null;
  }
};

const writeOpen = (id: string | null) => {
  try {
    if (id === null) window.localStorage.removeItem(OPEN_KEY);
    else window.localStorage.setItem(OPEN_KEY, id);
  } catch {
    // The choice is only remembered while storage works.
  }
};

const copied = async (blob: Blob) => new Blob([await blob.arrayBuffer()], { type: blob.type });

export const isPdf = (file: Blob, name = '') =>
  file.type === 'application/pdf' || /\.pdf$/i.test(name);

/** Draws a mat's picture from its source file (also for a backup's mats, ADR 0031 D5). */
export async function drawPicture(source: Blob, mat: Mat): Promise<Blob> {
  if (mat.source.kind === 'image') return source;
  const pdf = await openPdf(await source.arrayBuffer());
  try {
    return await canvasToPng(await pdf.draw(mat.source.page));
  } finally {
    pdf.close();
  }
}

export function useMats(): MatsStore {
  const [status, setStatus] = useState<MatsStore['status']>('loading');
  const [error, setError] = useState<string | null>(null);
  const [mats, setMats] = useState<Mat[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [picture, setPicture] = useState<{ id: string; bitmap: ImageBitmap } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    listMats().then(
      (list) => {
        if (!current) return;
        setMats(list);
        const remembered = readOpen();
        setOpenId(list.some((mat) => mat.id === remembered) ? remembered : (list[0]?.id ?? null));
        setStatus('ready');
      },
      (reason: unknown) => {
        if (!current) return;
        setError(reason instanceof Error ? reason.message : String(reason));
        setStatus('error');
      },
    );
    return () => {
      current = false;
    };
  }, []);

  // The open mat's picture.
  useEffect(() => {
    if (!openId) return;
    let current = true;
    matFiles(openId)
      .then((files) => (files ? createImageBitmap(files.picture) : null))
      .then(
        (bitmap) => {
          if (!current) {
            bitmap?.close();
            return;
          }
          setPicture((old) => {
            old?.bitmap.close();
            return bitmap ? { id: openId, bitmap } : null;
          });
        },
        () => undefined,
      );
    return () => {
      current = false;
    };
  }, [openId]);

  // Description saves: at once, and while the robot is dragged only every now and then. What is
  // waiting is saved when the page is left, by a link or by closing or putting away the tab.
  const [soon] = useState(
    () =>
      new SaveSoon<Mat>((mat) => {
        saveMat(mat).then(
          () => keepWatch.kept('mats'),
          (reason: unknown) => {
            keepWatch.notKept('mats');
            setError(reason instanceof Error ? reason.message : String(reason));
          },
        );
      }, 300),
  );
  useEffect(() => {
    const leaving = () => soon.saveNow();
    window.addEventListener('pagehide', leaving);
    document.addEventListener('visibilitychange', leaving);
    return () => {
      window.removeEventListener('pagehide', leaving);
      document.removeEventListener('visibilitychange', leaving);
      leaving();
    };
  }, [soon]);

  // MatPilot open in a second window (ADR 0031, D15): coming back to this one, the mats are as they
  // were left there. A change here keeps the whole mat, so an older one would take back the other
  // window's areas and lines.
  const changes = useRef(0);
  const follow = useCallback(() => {
    soon.saveNow();
    const before = changes.current;
    listMats().then(
      (list) => {
        if (changes.current !== before) return;
        setMats((old) => (JSON.stringify(old) === JSON.stringify(list) ? old : list));
        setOpenId((id) => (list.some((mat) => mat.id === id) ? id : (list[0]?.id ?? null)));
      },
      () => undefined,
    );
  }, [soon]);
  useFollowOtherWindow(follow, status === 'ready' && !busy);

  const setOpen = useCallback((id: string) => {
    setOpenId(id);
    writeOpen(id);
  }, []);

  const inspect = useCallback(async (file: File): Promise<MatDraft> => {
    if (isPdf(file, file.name)) {
      let pdf: PdfMat;
      try {
        pdf = await openPdf(await file.arrayBuffer());
      } catch {
        throw new MatError({ key: 'mats.error.pdf' });
      }
      return { kind: 'pdf', file, pdf, pageCount: pdf.pageCount, size: await pdf.size(1) };
    }
    try {
      const size = await pictureSize(file);
      return { kind: 'image', file, pixelWidth: size.width, pixelHeight: size.height };
    } catch {
      throw new MatError({ key: 'mats.error.notPicture' });
    }
  }, []);

  const store = useCallback(async (mat: Mat, source: Blob, picture: Blob) => {
    changes.current += 1;
    // Not kept: the page says why where the mat was added, and the page's notice what to do.
    await saveMat(mat, { source, picture }).then(
      () => keepWatch.kept('mats'),
      (reason: unknown) => {
        keepWatch.notKept('mats');
        throw reason;
      },
    );
    setMats((list) => [...list.filter((each) => each.id !== mat.id), mat]);
    setOpenId(mat.id);
    writeOpen(mat.id);
  }, []);

  const create = useCallback(
    async (draft: MatDraft, choice: MatChoice): Promise<Mat> => {
      setBusy(true);
      try {
        if (draft.kind === 'pdf') {
          const size = await draft.pdf.size(choice.page);
          const mat: Mat = {
            id: newMatId(),
            name: choice.name,
            widthMm: size.widthMm,
            heightMm: size.heightMm,
            source: {
              kind: 'pdf',
              fileName: draft.file.name,
              page: choice.page,
              pageCount: draft.pageCount,
              sizeFrom: size.sizeFrom,
            },
            rulesId: choice.rulesId,
            areas: [],
            placement: choice.robot && poseInMiddle(choice.robot, size),
            lines: [],
            lineId: null,
            walls: choice.walls,
          };
          const picture = await canvasToPng(await draft.pdf.draw(choice.page));
          draft.pdf.close();
          await store(mat, draft.file, picture);
          return mat;
        }
        const width = choice.widthMm ?? 0;
        const height = choice.heightMm ?? 0;
        if (!validMatSize(width) || !validMatSize(height)) {
          throw new MatError({ key: 'mats.error.size' });
        }
        const mat: Mat = {
          id: newMatId(),
          name: choice.name,
          widthMm: width,
          heightMm: height,
          source: {
            kind: 'image',
            fileName: draft.file.name,
            page: 1,
            pageCount: 1,
            sizeFrom: 'typed',
          },
          rulesId: choice.rulesId,
          areas: [],
          placement:
            choice.robot && poseInMiddle(choice.robot, { widthMm: width, heightMm: height }),
          lines: [],
          lineId: null,
          walls: choice.walls,
        };
        await store(mat, draft.file, draft.file);
        return mat;
      } finally {
        setBusy(false);
      }
    },
    [store],
  );

  const update = useCallback(
    (mat: Mat) => {
      changes.current += 1;
      setMats((list) => list.map((each) => (each.id === mat.id ? mat : each)));
      soon.change(mat.id, mat);
    },
    [soon],
  );

  const remove = useCallback(
    async (id: string) => {
      changes.current += 1;
      soon.forget(id);
      // Their bytes, not the database's own blobs: those need not outlive their record.
      const files = await matFiles(id)
        .then(async (kept) =>
          kept ? { source: await copied(kept.source), picture: await copied(kept.picture) } : null,
        )
        .catch(() => null);
      await deleteMat(id);
      const index = mats.findIndex((mat) => mat.id === id);
      const next = mats.filter((mat) => mat.id !== id);
      const nextId = next[Math.min(index, next.length - 1)]?.id ?? null;
      setMats(next);
      setOpenId(nextId);
      writeOpen(nextId);
      return async () => {
        const mat = mats[index];
        if (!mat) return;
        if (!files) throw new MatError({ key: 'mats.error.missing' });
        await store(mat, files.source, files.picture);
        setMats((list) =>
          putBackAt(
            list.filter((each) => each.id !== id),
            mat,
            index,
          ).slice(),
        );
      };
    },
    [mats, soon, store],
  );

  const fileText = useCallback(async (mat: Mat) => {
    const files = await matFiles(mat.id);
    if (!files) throw new MatError({ key: 'mats.error.missing' });
    const mediaType =
      files.source.type || (mat.source.kind === 'pdf' ? 'application/pdf' : 'image/png');
    return serializeMatFile(mat, await toBase64(files.source), mediaType);
  }, []);

  const exportFile = useCallback(
    async (mat: Mat) => {
      const fileName = matFileName(mat.name);
      return downloadTextFile(fileName, await fileText(mat)) ? fileName : null;
    },
    [fileText],
  );

  const importFile = useCallback(
    async (text: string): Promise<Mat> => {
      const parsed = parseMatFile(text);
      if (!parsed.ok) throw new MatError(parsed.said);
      setBusy(true);
      try {
        const source = fromBase64(parsed.base64, parsed.mediaType);
        if (parsed.mat.source.kind === 'pdf' && !isPdf(source)) {
          throw new MatError({ key: 'mats.file.damaged' });
        }
        // Another mat with this id stays; this one gets its own.
        const mat = mats.some((each) => each.id === parsed.mat.id)
          ? { ...parsed.mat, id: newMatId() }
          : parsed.mat;
        await store(mat, source, await drawPicture(source, mat));
        return mat;
      } finally {
        setBusy(false);
      }
    },
    [mats, store],
  );

  const addExample = useCallback(
    async (robot: RobotProfile | null): Promise<Mat> => {
      setBusy(true);
      try {
        const response = await fetch(EXAMPLE_MAT_URL);
        if (!response.ok)
          throw new MatError({ key: 'mats.error.example', values: { status: response.status } });
        const bytes = await response.arrayBuffer();
        const source = new Blob([bytes], { type: 'application/pdf' });
        const pdf = await openPdf(bytes);
        try {
          const mat = exampleMat(await pdf.size(1), pdf.pageCount, robot);
          const picture = await canvasToPng(await pdf.draw(1));
          await store(mat, source, picture);
          return mat;
        } finally {
          pdf.close();
        }
      } finally {
        setBusy(false);
      }
    },
    [store],
  );

  const open = mats.find((mat) => mat.id === openId) ?? null;
  return {
    status,
    error,
    mats,
    open,
    picture: picture && picture.id === openId ? picture.bitmap : null,
    busy,
    setOpen,
    inspect,
    create,
    update,
    remove,
    exportFile,
    fileText,
    importFile,
    addExample,
  };
}
