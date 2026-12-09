/**
 * Which small sound a change to the blocks makes, from what the block editor saw
 * (`../blocks/editor.ts` reads Blockly's events into these facts):
 * - a block put down: a click as it snaps onto another, a softer knock on its own;
 * - a block dropped in the bin: a short crumple;
 * - a number of a turn, a time or a distance, or a dial: one click per change, like a knob's;
 * - a speed: a short rev, higher for faster;
 * - a choice from a list: a tap.
 *
 * Only what the child did makes a sound: Blockly marks the events of Undo and Redo, and of
 * programs being opened, as not to be undone (`recordUndo` false), and those stay silent.
 */

export type BlockCue =
  | { readonly kind: 'snap' }
  | { readonly kind: 'place' }
  | { readonly kind: 'remove' }
  | { readonly kind: 'tick' }
  /** A speed, 0 (still) to 1 (top speed). */
  | { readonly kind: 'rev'; readonly share: number }
  | { readonly kind: 'select' };

/** The kind of field that changed. */
export type CueField = 'number' | 'angle' | 'steering' | 'throttle' | 'choice' | 'other';

/** What the editor saw. */
export type BlockFacts =
  | {
      readonly type: 'move';
      readonly recordUndo: boolean;
      /** Blockly's reasons for the move: "drag" when a person dropped it. */
      readonly reason: readonly string[];
      /** Whether it ended joined to another block (it, or a block it was dropped onto). */
      readonly connected: boolean;
    }
  | { readonly type: 'delete'; readonly recordUndo: boolean }
  | {
      /** "change" when a value is set; "typing" while a number is typed, before it is set. */
      readonly type: 'change' | 'typing';
      readonly recordUndo: boolean;
      readonly field: CueField;
      /** For a number: the input it sits in (SPEED, ANGLE …) and that input's block. */
      readonly input: string | null;
      readonly block: string | null;
      readonly value: unknown;
    };

/** Simple blocks whose SPEED is a share of top speed, in % (ADR 0010). */
const PERCENT_SPEED = new Set(['mp_move_speed', 'mp_motor_set_speed']);
/** Other speeds are in mm/s or °/s: this is about a SPIKE motor's top speed either way. */
const TOP_SPEED = 1000;

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export function blockCue(facts: BlockFacts): BlockCue | null {
  switch (facts.type) {
    case 'move':
      if (!facts.recordUndo || !facts.reason.includes('drag')) return null;
      return { kind: facts.connected ? 'snap' : 'place' };
    case 'delete':
      return facts.recordUndo ? { kind: 'remove' } : null;
    case 'change':
    case 'typing': {
      // Typing is never undone on its own, so its events never record undo.
      if (facts.type === 'change' && !facts.recordUndo) return null;
      const value = Number(facts.value);
      switch (facts.field) {
        case 'choice':
          return facts.type === 'change' ? { kind: 'select' } : null;
        case 'angle':
        case 'steering':
          return { kind: 'tick' };
        case 'throttle':
          return { kind: 'rev', share: clamp01(Math.abs(value) / 100) };
        case 'number':
          if (facts.input !== null && /SPEED/.test(facts.input)) {
            if (!Number.isFinite(value)) return { kind: 'tick' };
            const top = facts.block !== null && PERCENT_SPEED.has(facts.block) ? 100 : TOP_SPEED;
            return { kind: 'rev', share: clamp01(Math.abs(value) / top) };
          }
          return { kind: 'tick' };
        default:
          return null;
      }
    }
  }
}
