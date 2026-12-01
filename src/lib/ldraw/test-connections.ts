/**
 * The connection check (./connections.ts) for the tests, reading the LDraw library's files from
 * the repository (third_party/ldraw/library/, the files the site serves).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { connectionReader, type FileSource, type Hole } from './connections';
import type { LdrawModel } from './model';

export { GEAR_TEETH, gearSpacing, type Through } from './connections';

const LIBRARY = join(process.cwd(), 'third_party', 'ldraw', 'library');

/** A library file by the name a file places it with (`s\…`, `48\…`, or a part or primitive). */
export const libraryFiles: FileSource = (name) => {
  const path = name.trim().toLowerCase().replaceAll('\\', '/');
  const tries = /^48\//.test(path) ? [`p/${path}`] : [`parts/${path}`, `p/${path}`];
  for (const each of tries) {
    const file = join(LIBRARY, each);
    if (existsSync(file)) return readFileSync(file, 'latin1').split(/\r?\n/);
  }
  return null;
};

const reader = connectionReader(libraryFiles);

/** A part's holes in its own frame (none when the library lacks it). */
export const partHoles = (part: string): readonly Hole[] => reader.holes(part) ?? [];

/** Every axle and pin of the model, with the parts it passes through. */
export const shaftConnections = (model: LdrawModel) => reader.shafts(model);
