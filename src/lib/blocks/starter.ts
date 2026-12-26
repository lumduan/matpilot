/**
 * The block program a first visit starts with, in simple blocks (ADR 0010): the motor on port A
 * (the maintainer's bench layout) turns a quarter at a time while its position is plotted.
 */
export const STARTER_WORKSPACE = {
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: 'mp_program',
        id: 'starter-program',
        x: 24,
        y: 24,
        deletable: false,
        next: {
          block: {
            type: 'controls_repeat_ext',
            inputs: {
              TIMES: { shadow: { type: 'math_number', fields: { NUM: 4 } } },
              DO: {
                block: {
                  type: 'mp_motor_run_for',
                  fields: { PORT: 'A', DIRECTION: 'CLOCKWISE', UNIT: 'DEGREES' },
                  inputs: {
                    AMOUNT: { shadow: { type: 'math_number', fields: { NUM: 90 } } },
                  },
                  next: {
                    block: {
                      type: 'mp_plot',
                      fields: { LABEL: 'angle' },
                      inputs: {
                        VALUE: {
                          shadow: { type: 'math_number', fields: { NUM: 0 } },
                          block: { type: 'mp_motor_position', fields: { PORT: 'A' } },
                        },
                      },
                      next: {
                        block: {
                          type: 'mp_wait_seconds',
                          inputs: {
                            SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.5 } } },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
            next: {
              block: {
                type: 'mp_print',
                inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: 'done' } } } },
              },
            },
          },
        },
      },
    ],
  },
} as const;

/** What a program is, for a page that is about to put another in its place, or to share it. */
export type ProgramContents =
  /** Nothing but “when the program starts” (and an empty “set up”). */
  | 'empty'
  /** The starter program, not touched: nobody's work. */
  | 'starter'
  /** Somebody's own. */
  | 'own';

/** Longer than this as JSON, a program is no starter: not looked at further. */
const STARTER_LENGTH_MAX = 5000;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A block's saved state as text, without what a look or a drag changes: ids and places. */
function blockText(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(blockText).join()}]`;
  if (!isObject(value)) return JSON.stringify(value) ?? '';
  return `{${Object.keys(value)
    .filter((key) => !['id', 'x', 'y'].includes(key))
    .sort()
    .map((key) => `${key}:${blockText(value[key])}`)
    .join()}}`;
}

/** Whether a program's tabs (as the editor saves them) are somebody's work. */
export function programContents(tabs: readonly { readonly workspace: object }[]): ProgramContents {
  const tops = tabs.flatMap((tab) => {
    const { blocks } = tab.workspace as { blocks?: { blocks?: unknown } };
    return Array.isArray(blocks?.blocks) ? (blocks.blocks as unknown[]) : [];
  });
  const bare = (block: unknown) =>
    isObject(block) &&
    (block.type === 'mp_program' || block.type === 'mp_setup') &&
    block.next === undefined &&
    block.inputs === undefined;
  if (tops.every(bare)) return 'empty';
  return tabs.length === 1 &&
    tops.length === 1 &&
    JSON.stringify(tops).length <= STARTER_LENGTH_MAX &&
    blockText(tops) === blockText(STARTER_WORKSPACE.blocks.blocks)
    ? 'starter'
    : 'own';
}
