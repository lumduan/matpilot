/**
 * The blocks a Learn level gives the child, as block types: what its Python may become when the
 * child edits it (ADR 0022, "The level page: editing its Python", 2026-12-08). Python that needs
 * any other block is refused, as Python with no block at all is (ADR 0014), so the Python view
 * is never a way round the level's toolbox.
 */
import { startWorkspace, type Level } from './level';
import { typesIn } from './own-blocks';
import { PROGRAM_BLOCK, programWorkspace, type BlockState } from './program';

/**
 * The toolbox's blocks with everything they hold (their number and angle shadows too), the
 * blocks its programs start with (robot B's as well, and the blocks of your own a level starts
 * with), and "when the program starts".
 */
export function levelOffered(level: Level): Set<string> {
  const types = new Set<string>([PROGRAM_BLOCK]);
  for (const item of level.blocks) {
    if (item.kind === 'block') typesIn(item as unknown as BlockState, types);
  }
  const starts = [
    startWorkspace(level),
    ...(level.partner
      ? [programWorkspace(level.partner.program, level.defines ?? [], level.variables ?? [])]
      : []),
  ];
  for (const start of starts) {
    for (const top of start.blocks?.blocks ?? []) typesIn(top, types);
  }
  return types;
}
