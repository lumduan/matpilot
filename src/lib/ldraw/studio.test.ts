import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readLdraw } from './model';
import { packModel, readShapeLibrary } from './pack';
import { robotFromModel } from './robot-from-model';
import { STUDIO_NAMES, drawnColour, isStudioExport, libraryName } from './studio';
import { DRIVING_BASE, STUDIO_BASE, realBoxTable } from './test-models';
import { modelWeight } from './weights';

const LDRAW = join(process.cwd(), 'third_party', 'ldraw');
const table = realBoxTable();
const shapes = readShapeLibrary(JSON.parse(readFileSync(join(LDRAW, 'shapes.json'), 'utf8')))!;
const library = (name: string) =>
  readFileSync(join(LDRAW, 'library', 'parts', `${name}.dat`), 'latin1');
const claw = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures/claw-bot.ldr'), 'utf8');

const robotOf = (text: string) => {
  const read = readLdraw(text, 'robot.ldr');
  if (!read.ok) throw new Error(read.message);
  const found = robotFromModel(read.model, table);
  if (!found.ok) throw new Error(found.message);
  return { model: read.model, robot: found.robot };
};

describe('BrickLink Studio’s names for LDraw parts', () => {
  it('tells a Studio export by the lines Studio writes after the name and author', () => {
    expect(isStudioExport(STUDIO_BASE)).toBe(true);
    expect(isStudioExport(DRIVING_BASE)).toBe(false);
    // The example robot is written in the form Studio exports.
    expect(isStudioExport(claw)).toBe(true);
    expect(
      isStudioExport('0 Model\n0 NumOfBricks:  3\n1 16 0 0 0 1 0 0 0 1 0 0 0 1 3001.dat'),
    ).toBe(true);
  });

  it('maps each name to a part MatPilot has the size and the shape of', () => {
    for (const [name, studio] of STUDIO_NAMES) {
      expect(table.parts.has(studio.ldraw), name).toBe(true);
      expect(shapes.files.has(studio.ldraw), name).toBe(true);
      // A name is a clash exactly when the LDraw library has it too.
      expect(table.parts.has(name), name).toBe(studio.clash);
    }
  });

  it('has each name LDraw’s own keywords give, but the hub’s', () => {
    for (const [name, studio] of STUDIO_NAMES) {
      if (name === 'bb1142c01') continue;
      expect(library(studio.ldraw), name).toMatch(
        new RegExp(`^0 !KEYWORDS .*\\bBrickLink ${name}\\b`, 'm'),
      );
    }
    // BrickLink has renamed the hub since: LDraw gives its new number.
    expect(library('45601')).toMatch(/^0 !KEYWORDS BrickLink 53444c01\b/m);
  });

  it('reads the sensors’ clashing names as Studio means them only in a Studio export', () => {
    expect(libraryName('bb1142c01', false)).toBe('45601');
    expect(libraryName('37308c01', true)).toBe('37308');
    // LDraw's 37308c01 is the sensor with its cable drawn, 49 LDU further on.
    expect(libraryName('37308c01', false)).toBe('37308c01');
    expect(libraryName('3001', true)).toBe('3001');
  });

  it('makes the same robot from a Studio export as from the LDraw model', () => {
    const studio = robotOf(STUDIO_BASE);
    const ldraw = robotOf(DRIVING_BASE);
    expect(studio.robot.hub).toBe('SPIKE Prime hub');
    expect(studio.robot.unknown).toEqual([]);
    for (const field of ['body', 'wheels', 'drive', 'motors', 'sensors', 'front'] as const) {
      expect(studio.robot[field], field).toEqual(ldraw.robot[field]);
    }
    expect(studio.robot.notes).toEqual(ldraw.robot.notes);
    expect(modelWeight(studio.model, table)).toEqual(modelWeight(ldraw.model, table));
  });

  it('would put the sensors 20 to 24 mm too far on without Studio’s lines', () => {
    const studio = robotOf(STUDIO_BASE).robot;
    const plain = robotOf(STUDIO_BASE.replace(/^0 (CustomBrick|NumOfBricks:.*)\r\n/gm, '')).robot;
    // LDraw's cable variants move the colour sensor 49 LDU and the distance sensor 60 LDU the
    // way they look: the colour sensor (looking down) into the floor, the distance sensor ahead.
    const moved = plain.sensors.map((sensor, k) => {
      const was = studio.sensors[k]!;
      const d = Math.hypot(sensor.xMm - was.xMm, sensor.yMm - was.yMm, sensor.zMm - was.zMm);
      return Math.round(d * 10) / 10;
    });
    expect(moved).toEqual([19.6, 24]);
  });

  it('draws Studio’s parts from the library’s files, under Studio’s names', async () => {
    const fetched: string[] = [];
    const packed = await packModel(STUDIO_BASE, 'base.ldr', shapes, table, (path) => {
      fetched.push(path);
      return Promise.resolve(readFileSync(join(LDRAW, 'library', path), 'latin1'));
    });
    expect(packed.missing).toEqual([]);
    expect(packed.boxes).toEqual([]);
    expect(packed.text).toContain('\n0 FILE bb1142c01.dat\n');
    expect(packed.text).toContain('\n0 FILE 39367pb01.dat\n');
    expect(fetched).toContain('parts/45601.dat');
    expect(fetched).toContain('parts/37308.dat');
    // The cable variant is not drawn: Studio's 37308c01 is the sensor alone.
    expect(fetched).not.toContain('parts/37308c01.dat');
  });

  it('opens the example robot in Studio with every part Studio has', () => {
    const read = readLdraw(claw, 'claw-bot.ldr');
    if (!read.ok) throw new Error(read.message);
    const names = new Set(read.model.parts.map((part) => part.name));
    // The library names it reads them as: the colour sensors are the sensors alone.
    for (const name of ['45601', '39367p01', '54696', '39370', '52629', '37308']) {
      expect(names.has(name), name).toBe(true);
    }
    // The names Studio did not find on 2026-12-01: "?" for the first four in the first try, and
    // the colour sensor drawn as "?" boxes inside in the second.
    for (const name of ['45601', '39367p01', '39370c01', '54696p01', '37308']) {
      expect(claw.includes(` ${name}.dat`), name).toBe(false);
    }
    // No part is left in colour 16 or in white where Studio marked it with "!".
    const placed = claw.split('\n').filter((line) => /^1 /.test(line) && /\.dat$/.test(line));
    const colourOf = (name: string) =>
      placed.filter((line) => line.endsWith(` ${name}.dat`)).map((line) => line.split(' ')[1]);
    expect(colourOf('bb1142c01')).toEqual(['14']);
    for (const name of ['39790', '54675', '54696', '39370']) {
      expect(new Set(colourOf(name)), name).toEqual(new Set(['322']));
    }
    expect(placed.some((line) => line.startsWith('1 16 '))).toBe(false);
  });

  it('draws the hub and motors white in Studio’s colours, as Studio draws them', async () => {
    expect(drawnColour('bb1142c01', 14, true)).toBe(15);
    expect(drawnColour('54675', 322, true)).toBe(15);
    expect(drawnColour('54696', 322, true)).toBe(15);
    // Only in a Studio export, only those colours, only the hub and motors.
    expect(drawnColour('54675', 322, false)).toBe(322);
    expect(drawnColour('54675', 4, true)).toBe(4);
    expect(drawnColour('39370', 322, true)).toBe(322);
    const packed = await packModel(claw, 'claw-bot.ldr', shapes, table, (path) =>
      Promise.resolve(readFileSync(join(LDRAW, 'library', path), 'latin1')),
    );
    const first = packed.text.split('\n0 FILE ')[0]!;
    expect(first).toContain('\n1 15 0 -160 40 1 0 0 0 1 0 0 0 1 bb1142c01.dat');
    expect(first).toContain('\n1 15 -80 -70 -80 0 1 0 -1 0 0 0 0 1 54675.dat');
    expect(first).toContain('\n1 322 0 -130 0 1 0 0 0 1 0 0 0 1 39790.dat');
  });
});
