'use client';

import { useCallback, useSyncExternalStore } from 'react';
import {
  newRobotId,
  parseRobotFile,
  readRobot,
  robotRecord,
  robotFileName,
  sameRobot,
  serializeRobotFile,
  type RobotProfile,
} from '@/lib/robots/profile';
import type { Said } from '@/lib/learn/said';
import { EXAMPLE_ROBOT_URL, exampleRobot } from '@/lib/robots/example';
import { putBackAt } from '@/lib/put-back';
import { keepText } from '@/lib/storage/keep';
import { downloadTextFile } from './downloadFile';
import { loadBoxTable } from './useLdrawBoxes';

/**
 * The robots made on the Robots page (ADR 0016), kept in this browser. A block program keeps its
 * own copy of the robot it uses (program meta), so changing or deleting a robot here never
 * changes a program until it is chosen again.
 */

const STORAGE_KEY = 'matpilot.robots.v1';

interface Stored {
  readonly robots: readonly RobotProfile[];
  /** The robot open on the Robots page. */
  readonly openId: string | null;
}

const EMPTY: Stored = { robots: [], openId: null };

const listeners = new Set<() => void>();
/** What could not be stored (storage blocked), kept in this page's memory instead. */
let memory: string | null = null;
let cache: { raw: string | null; value: Stored } | null = null;

function readRaw(): string | null {
  if (memory !== null) return memory;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function parse(raw: string | null): Stored {
  if (raw === null) return EMPTY;
  try {
    const data = JSON.parse(raw) as { robots?: unknown; openId?: unknown };
    const robots: RobotProfile[] = [];
    for (const item of Array.isArray(data.robots) ? (data.robots as unknown[]) : []) {
      const robot = readRobot(item);
      if (robot && !robots.some((each) => each.id === robot.id)) robots.push(robot);
    }
    const openId =
      typeof data.openId === 'string' && robots.some((robot) => robot.id === data.openId)
        ? data.openId
        : (robots[0]?.id ?? null);
    return { robots, openId };
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): Stored {
  const raw = readRaw();
  if (cache?.raw !== raw) cache = { raw, value: parse(raw) };
  return cache.value;
}

function write(next: Stored): void {
  const raw = JSON.stringify({ robots: next.robots.map(robotRecord), openId: next.openId });
  // Not kept: the page's notice says so (src/lib/storage/keep.ts, ADR 0031), and the robots stay
  // in this page's memory.
  memory = keepText(STORAGE_KEY, raw, 'robots') ? null : raw;
  for (const listener of [...listeners]) listener();
}

/**
 * Where a robot from a file goes: the same robot here (with the same model) is the one here; a
 * different robot with its id here gets its own id; otherwise it is added.
 */
function place(
  now: Stored,
  loaded: RobotProfile,
): { robots: Stored['robots']; robot: RobotProfile; same: boolean } {
  const same = now.robots.find(
    (each) => sameRobot(each, loaded) && each.model?.text === loaded.model?.text,
  );
  if (same) return { robots: now.robots, robot: same, same: true };
  // Another robot with this id (an older or newer copy) stays; this one gets its own id.
  const robot = now.robots.some((each) => each.id === loaded.id)
    ? { ...loaded, id: newRobotId() }
    : loaded;
  return { robots: [...now.robots, robot], robot, same: false };
}

/** The robots kept in this browser (for a backup, ADR 0031 D5). */
export const storedRobots = (): readonly RobotProfile[] => getSnapshot().robots;

/**
 * The robots kept in this browser and the one open on the Robots page, for the robot a new block
 * program starts with (src/lib/blocks/program-robot.ts, `newProgramRobot`).
 */
export const storedRobotLibrary = (): {
  readonly robots: readonly RobotProfile[];
  readonly openId: string | null;
} => getSnapshot();

/**
 * A backup's robots brought back (ADR 0031 D5), as a robot file is loaded, without changing the
 * robot open on the Robots page (unless none was). Gives how many were added.
 */
export function restoreRobots(loaded: readonly RobotProfile[]): number {
  let now = getSnapshot();
  let added = 0;
  for (const robot of loaded) {
    const placed = place(now, robot);
    if (placed.same) continue;
    now = { robots: placed.robots, openId: now.openId ?? placed.robot.id };
    added += 1;
  }
  if (added > 0) write(now);
  return added;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export interface RobotLibrary {
  readonly robots: readonly RobotProfile[];
  readonly openId: string | null;
  readonly open: RobotProfile | null;
  readonly setOpen: (id: string) => void;
  /** Adds the robot, or replaces the one with its id. */
  readonly save: (robot: RobotProfile) => void;
  /** Deletes the robot; gives what puts it back. */
  readonly remove: (id: string) => () => void;
  /** Saves the robot as a `.matpilot-robot.json` file; gives the file's name. */
  readonly exportFile: (robot: RobotProfile) => string | null;
  /** Adds the robot in a file and opens it; a robot already here is opened, not added twice. */
  readonly importFile: (
    text: string,
  ) => { ok: true; robot: RobotProfile } | { ok: false; message: string; said: Said };
  /**
   * Adds MatPilot's example robot (the Learn course's claw robot, src/lib/robots/example.ts) and
   * opens it: its LEGO model and the parts' sizes are fetched from this site.
   */
  readonly addExample: () => Promise<RobotProfile>;
}

/** The example robot, from its model and the LEGO parts' sizes. */
async function loadExampleRobot(): Promise<RobotProfile> {
  const [table, text] = await Promise.all([
    loadBoxTable(),
    fetch(EXAMPLE_ROBOT_URL).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.text();
    }),
  ]);
  const robot = exampleRobot(text, table);
  if (!robot) throw new Error('its LEGO® model could not be read');
  return robot;
}

export function useRobots(): RobotLibrary {
  const stored = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  const setOpen = useCallback((id: string) => {
    write({ ...getSnapshot(), openId: id });
  }, []);
  const save = useCallback((robot: RobotProfile) => {
    const now = getSnapshot();
    const exists = now.robots.some((each) => each.id === robot.id);
    write({
      robots: exists
        ? now.robots.map((each) => (each.id === robot.id ? robot : each))
        : [...now.robots, robot],
      openId: robot.id,
    });
  }, []);
  const remove = useCallback((id: string) => {
    const now = getSnapshot();
    const index = now.robots.findIndex((each) => each.id === id);
    const robots = now.robots.filter((each) => each.id !== id);
    write({
      robots,
      openId:
        now.openId === id ? (robots[Math.min(index, robots.length - 1)]?.id ?? null) : now.openId,
    });
    const robot = now.robots[index];
    return () => {
      if (robot) write({ robots: putBackAt(getSnapshot().robots, robot, index), openId: id });
    };
  }, []);
  const exportFile = useCallback((robot: RobotProfile) => {
    const fileName = robotFileName(robot.name);
    return downloadTextFile(fileName, serializeRobotFile(robot)) ? fileName : null;
  }, []);
  const importFile = useCallback((text: string) => {
    const parsed = parseRobotFile(text);
    if (!parsed.ok) return parsed;
    const placed = place(getSnapshot(), parsed.robot);
    write({ robots: placed.robots, openId: placed.robot.id });
    return { ok: true as const, robot: placed.robot };
  }, []);
  const addExample = useCallback(async () => {
    const robot = await loadExampleRobot();
    const now = getSnapshot();
    write({ robots: [...now.robots, robot], openId: robot.id });
    return robot;
  }, []);
  return {
    robots: stored.robots,
    openId: stored.openId,
    open: stored.robots.find((robot) => robot.id === stored.openId) ?? null,
    setOpen,
    save,
    remove,
    exportFile,
    importFile,
    addExample,
  };
}
