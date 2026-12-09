/**
 * Reads a workspace's Blockly events into the facts that choose a small sound
 * (`../sound/block-cues.ts`), and hands each sound to `onCue`: a block snapped or put down, one
 * dropped in the bin, a dial or a number changed, a speed set, a choice made. Blockly marks the
 * events of Undo and Redo as not to be undone, and loading a program fires none (the editor turns
 * events off), so only what the person did makes a sound.
 */
import * as Blockly from 'blockly/core';
import { blockCue, type BlockCue, type BlockFacts, type CueField } from '../sound/block-cues';
import { FieldMatrix } from './fields/matrix';
import { FieldThrottle } from './fields/throttle';
import { FieldSteering, FieldTurnAngle } from './fields/turn';

function fieldKind(field: Blockly.Field | null): CueField {
  if (!field) return 'other';
  if (field instanceof FieldTurnAngle) return 'angle';
  if (field instanceof FieldSteering) return 'steering';
  if (field instanceof FieldThrottle) return 'throttle';
  if (
    field instanceof Blockly.FieldDropdown ||
    field instanceof Blockly.FieldCheckbox ||
    field instanceof FieldMatrix
  ) {
    return 'choice';
  }
  if (field instanceof Blockly.FieldNumber) return 'number';
  return 'other';
}

/** The facts of a change to a field: its kind, and the input and block a number sits in. */
function fieldFacts(
  workspace: Blockly.Workspace,
  type: 'change' | 'typing',
  recordUndo: boolean,
  blockId: string | undefined,
  name: string | undefined,
  value: unknown,
): BlockFacts | null {
  const block = blockId ? workspace.getBlockById(blockId) : null;
  if (!block || !name) return null;
  const holder = block.outputConnection?.targetConnection;
  return {
    type,
    recordUndo,
    field: fieldKind(block.getField(name)),
    // A number's shadow block: the input it is dropped in says what the number is (SPEED …).
    input: holder?.getParentInput()?.name ?? null,
    block: holder ? (block.getParent()?.type ?? null) : block.type,
    value,
  };
}

/** Starts listening; gives the function that stops. */
export function watchBlockSounds(
  workspace: Blockly.Workspace,
  onCue: (cue: BlockCue) => void,
): () => void {
  /** The drops of this batch of events, by group: whether each ended joined to a block. */
  const drops = new Map<string, { recordUndo: boolean; connected: boolean }>();
  const joined = new Set<string>();
  let flushing = false;
  const flush = () => {
    flushing = false;
    for (const [group, drop] of drops) {
      const cue = blockCue({
        type: 'move',
        recordUndo: drop.recordUndo,
        reason: ['drag'],
        connected: drop.connected || joined.has(group),
      });
      if (cue) onCue(cue);
    }
    drops.clear();
    joined.clear();
  };

  const listener = (event: Blockly.Events.Abstract) => {
    if (event.isUiEvent) return;
    switch (event.type) {
      case Blockly.Events.BLOCK_MOVE: {
        const move = event as Blockly.Events.BlockMove;
        const reasons = move.reason ?? [];
        const group = move.group || `lone-${move.blockId ?? ''}`;
        // A drop joins blocks either way round: the dropped block under another, or another
        // block under the dropped stack (that one's event says "connect").
        if (reasons.includes('connect') && move.recordUndo) joined.add(group);
        if (!reasons.includes('drag')) break;
        const was = drops.get(group);
        drops.set(group, {
          recordUndo: move.recordUndo || (was?.recordUndo ?? false),
          connected: Boolean(move.newParentId) || (was?.connected ?? false),
        });
        if (!flushing) {
          flushing = true;
          // The rest of this batch of events comes first.
          queueMicrotask(flush);
        }
        break;
      }
      case Blockly.Events.BLOCK_DELETE: {
        const cue = blockCue({ type: 'delete', recordUndo: event.recordUndo });
        if (cue) onCue(cue);
        break;
      }
      case Blockly.Events.BLOCK_CHANGE: {
        const change = event as Blockly.Events.BlockChange;
        if (change.element !== 'field') break;
        const facts = fieldFacts(
          workspace,
          'change',
          change.recordUndo,
          change.blockId,
          change.name,
          change.newValue,
        );
        const cue = facts && blockCue(facts);
        if (cue) onCue(cue);
        break;
      }
      case Blockly.Events.BLOCK_FIELD_INTERMEDIATE_CHANGE: {
        const typing = event as Blockly.Events.BlockFieldIntermediateChange;
        const facts = fieldFacts(
          workspace,
          'typing',
          false,
          typing.blockId,
          typing.name,
          typing.newValue,
        );
        const cue = facts && blockCue(facts);
        if (cue) onCue(cue);
        break;
      }
    }
  };
  workspace.addChangeListener(listener);
  return () => workspace.removeChangeListener(listener);
}
