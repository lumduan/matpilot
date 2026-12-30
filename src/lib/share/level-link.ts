/**
 * A level someone made (ADR 0023) as a link (ADR 0042, amended 2026-12-29): the whole level stands
 * in the address, after the `#`, which a browser never sends to the site's host.
 *
 *     https://matpilot.org/learn/play#level=1.<the level, packed>.z
 *
 * What is packed is an ordinary level file (../learn/own-file.ts) less what a friend does not need:
 * its id, when it was made, what another kind of level would use, the blocks' ids and places, and
 * everything empty. It does **not** say that it is solved: it brings the maker's solution, and the
 * browser that opens it runs that before the level counts as solved (ADR 0023 D11). The solution is
 * packed with the rest, so nobody reads it by looking at the address; it is not a secret.
 *
 * What a link holds comes from anybody: `unpackLevel` reads it with a level file's own checks, and
 * never runs it.
 */
import { refuse, type Refusal } from '../blocks/program-file';
import { LEVEL_FILE_FORMAT, keptLevel, levelFileVersion, parseLevelFile } from '../learn/own-file';
import {
  fingerprint,
  isProved,
  levelProblems,
  newOwnId,
  type OwnLevel,
  type OwnVersion,
} from '../learn/own-level';
import type { WorkspaceState } from '../learn/program';
import type { Scene } from '../learn/scene';
import { LEVEL_WORDS_1 } from './level-words';
import { leanTabs } from './link';
import { packPart, unpackPart, type PackedPart } from './part';

/** Before the packed level, in the address. */
const KEY = '#level=';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isEmpty = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  value === '' ||
  value === false ||
  (Array.isArray(value) && value.length === 0);

/** An object without its empty parts, each of which the file's check reads as empty anyway. */
const filled = (value: object): Record<string, unknown> =>
  Object.fromEntries(Object.entries(value).filter(([, each]) => !isEmpty(each)));

/**
 * A program without the blocks' ids nothing names (./link.ts leanTabs) and its stacks' places: a
 * level's page lays its blocks out itself.
 */
function leanProgram(state: WorkspaceState | null): Record<string, unknown> | null {
  if (!state) return null;
  const [tab] = leanTabs([{ name: 'main', workspace: state }]);
  const { blocks, ...rest } = tab!.workspace as { blocks?: { blocks?: Record<string, unknown>[] } };
  const tops = (blocks?.blocks ?? []).map((top) =>
    Object.fromEntries(Object.entries(top).filter(([key]) => key !== 'x' && key !== 'y')),
  );
  return { blocks: { blocks: tops }, ...filled(rest) };
}

const leanScene = (scene: Scene) => filled(scene);

const leanVersion = ({ label, scene, start, goals }: OwnVersion) =>
  filled({ label, scene: leanScene(scene), start, goals });

/** The level as a link holds it, in the order the words table knows (./level-words.ts). */
function leanLevel(level: OwnLevel): Record<string, unknown> {
  const kept = keptLevel(level);
  return filled({
    title: kept.title,
    kind: kept.kind,
    story: kept.story,
    goal: kept.goal,
    hints: kept.hints,
    madeBy: kept.madeBy,
    label: kept.label,
    scene: leanScene(kept.scene),
    start: kept.start,
    goals: kept.goals,
    trials: kept.trials.map(leanVersion),
    prediction: kept.kind === 'predict' ? kept.prediction : null,
    steps: kept.kind === 'guide' ? kept.steps.map(filled) : [],
    variables: kept.variables,
    functions: kept.functions,
    blocks: kept.blocks,
    seconds: kept.seconds,
    controller: kept.controller,
    program: leanProgram(kept.program),
    solution: isProved(level) ? leanProgram(kept.solution) : null,
  });
}

/** The level as the text that is packed. */
export const levelText = (level: OwnLevel): string =>
  JSON.stringify({
    format: LEVEL_FILE_FORMAT,
    version: levelFileVersion(level),
    level: leanLevel(level),
  });

/** A made level as the part of a link after `#level=`, or why it makes none. */
export const packLevel = (level: OwnLevel): Promise<PackedPart> =>
  packPart(() => levelText(level), LEVEL_WORDS_1);

/** The link: `page` is the address of the page that plays made levels, without a `#`. */
export const levelLink = (page: string, packed: string): string => `${page}${KEY}${packed}`;

/** What stands in the address's `#…` for a shared level, or `null` when it is something else. */
export const sharedLevelPart = (hash: string): string | null =>
  hash.startsWith(KEY) ? hash.slice(KEY.length) : null;

export type SharedLevel =
  /**
   * `level`: checked as a file's is, with an id of its own. `isProved` says that its solution is to
   * be run (../learn/own-proof.ts), as for a file: until then it proves nothing.
   */
  { readonly ok: true; readonly level: OwnLevel } | Refusal;

/** The level in a link, or why it cannot be read. */
export async function unpackLevel(part: string): Promise<SharedLevel> {
  const unpacked = await unpackPart(part, LEVEL_WORDS_1);
  if (!unpacked.ok) {
    const said = {
      broken: 'share.broken',
      newer: 'own.file.newer',
      'too-big': 'share.level.tooBigOpen',
      'no-streams': 'share.level.oldBrowserOpen',
    } as const;
    return refuse({ key: said[unpacked.why] });
  }
  let file: unknown;
  try {
    file = JSON.parse(unpacked.text);
  } catch {
    return refuse({ key: 'share.broken' });
  }
  if (!isObject(file) || !isObject(file.level)) return refuse({ key: 'share.broken' });
  const read = parseLevelFile(
    JSON.stringify({
      ...file,
      level: { ...file.level, id: newOwnId(), updatedAt: new Date().toISOString() },
    }),
  );
  if (!read.ok) {
    // "Saved by a newer MatPilot" holds for a link too; the rest speaks of a damaged file.
    return refuse({ key: read.said.key === 'own.file.newer' ? 'own.file.newer' : 'share.broken' });
  }
  const { level } = read;
  // Only a finished level can be shared, so this one was made by hand or changed on its way.
  if (levelProblems(level).length > 0) return refuse({ key: 'share.level.unfinished' });
  return {
    ok: true,
    level: level.solution ? { ...level, provedFor: fingerprint(level) } : level,
  };
}
