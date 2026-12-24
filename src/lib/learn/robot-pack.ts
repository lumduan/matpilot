/**
 * A course robot in one file (a review of 2026-12-14, P1): its model, the sizes of the parts it
 * uses and its 3D drawing already packed (../ldraw/pack.ts), so opening a level asks the site
 * for one file instead of the model, every part's size (900 kB) and some 260 LDraw part files.
 *
 * scripts/robot-packs.mjs makes one for each of the course's robots before `next dev` and
 * `next build`, with the same code the pages run and from the files the site serves:
 * public/vendor/learn/<robot>.pack.json. The page reads the robot from it exactly as from the
 * model's own file and the full size table (robot-pack.test.ts holds the two equal), and does that
 * when the pack does not load (../../hooks/useLearn.ts). The LDraw parts in it keep their headers,
 * which name their authors and licences (NOTICE).
 */
import { movingGeometry } from '../ldraw/moving';
import { packModel, readShapeLibrary, type ShapeLibrary } from '../ldraw/pack';
import { BOX_TABLE_FORMAT, readBoxTable, type BoxTable, type PartBox } from '../ldraw/parts';
import {
  COURSE_MOVING,
  COURSE_ROBOTS,
  readCourseRobot,
  type CourseRobotKind,
} from './course-robot';

export const ROBOT_PACK_FORMAT = 'matpilot-course-robot';
/** Raised when what the file holds changes: a page then uses only a file of its own version. */
export const ROBOT_PACK_VERSION = 1;

/** A course robot's pack, on this site. */
export const robotPackUrl = (kind: CourseRobotKind): string =>
  COURSE_ROBOTS[kind].url.replace(/\.ldr$/, '.pack.json');

export interface RobotPack {
  /** The model's own file, as ../ldraw/fixtures/ has it. */
  readonly text: string;
  /** The sizes of the parts it uses, and of no others. */
  readonly table: BoxTable;
  /** The model with every LDraw file its 3D drawing needs (../ldraw/pack.ts). */
  readonly packed: string;
}

/** The table with only the sizes that reading the robot asks for. */
function sizesUsed(text: string, table: BoxTable, kind: CourseRobotKind): BoxTable {
  const used = new Map<string, PartBox>();
  const parts = new Map(table.parts);
  parts.get = (name) => {
    const box = table.parts.get(name);
    if (box) used.set(name, box);
    return box;
  };
  const watched: BoxTable = { release: table.release, parts };
  const read = readCourseRobot(text, watched, kind);
  if (!read) throw new Error(`${COURSE_ROBOTS[kind].file} could not be read.`);
  movingGeometry(read.model, read.found.frame, watched, COURSE_MOVING);
  return { release: table.release, parts: used };
}

/** A course robot's pack, as the text of its file. `fetchText` reads a file of the shapes folder. */
async function robotPackText(
  kind: CourseRobotKind,
  text: string,
  table: BoxTable,
  shapes: ShapeLibrary,
  fetchText: (path: string) => Promise<string>,
): Promise<string> {
  const { file } = COURSE_ROBOTS[kind];
  const drawing = await packModel(text, file, shapes, table, fetchText);
  const lacking = [...drawing.boxes, ...drawing.missing];
  if (lacking.length > 0) throw new Error(`${file}: no LDraw shape for ${lacking.join(', ')}.`);
  const sizes = sizesUsed(text, table, kind);
  return JSON.stringify({
    format: ROBOT_PACK_FORMAT,
    version: ROBOT_PACK_VERSION,
    file,
    text,
    sizes: {
      format: BOX_TABLE_FORMAT,
      version: 1,
      release: sizes.release,
      unit: 'LDU',
      parts: Object.fromEntries(
        [...sizes.parts]
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([name, { min, max, wheel }]) => [
            name,
            [...min, ...max, ...(wheel ? ['wheel'] : [])],
          ]),
      ),
    },
    packed: drawing.text,
  });
}

/** Where a pack is made from: the committed files, as texts. */
export interface PackSources {
  /** third_party/ldraw/boxes.json and shapes.json, parsed. */
  readonly boxes: unknown;
  readonly shapes: unknown;
  /** A robot's model, by its name in ../ldraw/fixtures/. */
  readonly model: (file: string) => string;
  /** A file of third_party/ldraw/library/. */
  readonly shape: (path: string) => string;
}

/** Every course robot's pack: its address on the site and the text of its file. */
export async function courseRobotPacks(
  sources: PackSources,
): Promise<{ readonly url: string; readonly text: string }[]> {
  const table = readBoxTable(sources.boxes);
  const shapes = readShapeLibrary(sources.shapes);
  if (!table || !shapes) throw new Error('Not a size table and a list of LDraw shapes.');
  const kinds = Object.keys(COURSE_ROBOTS) as CourseRobotKind[];
  return Promise.all(
    kinds.map(async (kind) => ({
      url: robotPackUrl(kind),
      text: await robotPackText(
        kind,
        sources.model(COURSE_ROBOTS[kind].file),
        table,
        shapes,
        async (path) => sources.shape(path),
      ),
    })),
  );
}

/** A pack from its file; `null` when it is not this robot's, or of another version. */
export function readRobotPack(data: unknown, kind: CourseRobotKind): RobotPack | null {
  if (typeof data !== 'object' || data === null) return null;
  const value = data as Record<string, unknown>;
  if (
    value.format !== ROBOT_PACK_FORMAT ||
    value.version !== ROBOT_PACK_VERSION ||
    value.file !== COURSE_ROBOTS[kind].file ||
    typeof value.text !== 'string' ||
    typeof value.packed !== 'string' ||
    !value.packed.startsWith('0 FILE ')
  ) {
    return null;
  }
  const table = readBoxTable(value.sizes);
  return table ? { text: value.text, table, packed: value.packed } : null;
}
