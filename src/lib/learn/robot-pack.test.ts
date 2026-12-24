import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { movingGeometry } from '../ldraw/moving';
import { packModel, readShapeLibrary } from '../ldraw/pack';
import { realBoxTable } from '../ldraw/test-models';
import {
  COURSE_MOVING,
  COURSE_ROBOTS,
  readCourseRobot,
  type CourseRobotKind,
} from './course-robot';
import {
  courseRobotPacks,
  readRobotPack,
  robotPackUrl,
  ROBOT_PACK_VERSION,
  type PackSources,
} from './robot-pack';

/** The committed files, as scripts/robot-packs.mjs and the browser read them: UTF-8. */
const text = (...path: string[]) => readFileSync(join(process.cwd(), ...path), 'utf8');
const LDRAW = ['third_party', 'ldraw'];
const model = (file: string) => text('src', 'lib', 'ldraw', 'fixtures', file);
const shape = (path: string) => text(...LDRAW, 'library', path);
const sources: PackSources = {
  boxes: JSON.parse(text(...LDRAW, 'boxes.json')),
  shapes: JSON.parse(text(...LDRAW, 'shapes.json')),
  model,
  shape,
};
const kinds = Object.keys(COURSE_ROBOTS) as CourseRobotKind[];
const packs = await courseRobotPacks(sources);
const packOf = (kind: CourseRobotKind) =>
  readRobotPack(JSON.parse(packs.find(({ url }) => url === robotPackUrl(kind))!.text), kind)!;

describe('a course robot in one file', () => {
  it('has a file for each of the course’s robots, beside its model', () => {
    expect(packs.map(({ url }) => url)).toEqual(kinds.map(robotPackUrl));
    expect(robotPackUrl('claw')).toBe('/vendor/learn/claw-bot.pack.json');
  });

  it.each(kinds)('gives the %s robot that its model and every part’s size give', (kind) => {
    const table = realBoxTable();
    const pack = packOf(kind);
    expect(pack.text).toBe(model(COURSE_ROBOTS[kind].file));
    const full = readCourseRobot(pack.text, table, kind)!;
    const read = readCourseRobot(pack.text, pack.table, kind)!;
    expect(read).toEqual(full);
    expect(movingGeometry(read.model, read.found.frame, pack.table, COURSE_MOVING)).toEqual(
      movingGeometry(full.model, full.found.frame, table, COURSE_MOVING),
    );
    // Its own parts' sizes only, not the 28,000 of the library.
    expect(pack.table.release).toBe(table.release);
    expect(pack.table.parts.size).toBeGreaterThan(10);
    expect(pack.table.parts.size).toBeLessThan(100);
  });

  it.each(kinds)('draws the %s robot exactly as packing it on the page does', async (kind) => {
    const { file } = COURSE_ROBOTS[kind];
    const shapes = readShapeLibrary(sources.shapes)!;
    const drawn = await packModel(model(file), file, shapes, realBoxTable(), async (path) =>
      shape(path),
    );
    expect(packOf(kind).packed).toBe(drawn.text);
    expect(drawn).toMatchObject({ boxes: [], missing: [] });
  });

  it('keeps each LDraw file’s author and licence in it', () => {
    for (const kind of kinds) {
      const files = packOf(kind)
        .packed.split(/^0 FILE /m)
        .slice(1);
      const library = files.filter((file) => /^0 !LDRAW_ORG /m.test(file));
      expect(library.length).toBeGreaterThan(200);
      for (const file of library) {
        const name = file.slice(0, file.indexOf('\n'));
        expect(file, name).toMatch(/^0 Author: \S/m);
        expect(file, name).toMatch(/^0 !LICENSE \S/m);
      }
    }
  });

  it('is not read as another robot, another version, or something else', () => {
    const data = JSON.parse(packs[0]!.text) as Record<string, unknown>;
    expect(readRobotPack(data, 'claw')).not.toBeNull();
    expect(readRobotPack(data, 'parking')).toBeNull();
    expect(readRobotPack({ ...data, version: ROBOT_PACK_VERSION + 1 }, 'claw')).toBeNull();
    expect(readRobotPack({ ...data, packed: '<!DOCTYPE html>' }, 'claw')).toBeNull();
    expect(readRobotPack({ ...data, sizes: {} }, 'claw')).toBeNull();
    expect(readRobotPack(null, 'claw')).toBeNull();
    expect(readRobotPack('<!DOCTYPE html>', 'claw')).toBeNull();
  });

  it('refuses to make one that lacks a part’s shape', async () => {
    const files = { ...(sources.shapes as { files: Record<string, string> }).files };
    delete files['45601'];
    delete files['45601c01'];
    const shapes = { ...(sources.shapes as object), files };
    await expect(courseRobotPacks({ ...sources, shapes })).rejects.toThrow(/no LDraw shape for/);
  });
});
