/**
 * The words on the paper cards are the words on the blocks (ADR 0053), in English and in Thai, so
 * that a child who has played on paper knows the blocks on the screen. The one difference is
 * "squares": the paper robot does not count millimetres.
 */
import { describe, expect, it } from 'vitest';
import TH_BLOCKS from '../blocks/texts/th.json';
import { SIMPLE_BLOCK_DEFINITIONS } from '../blocks/simple-definitions';
import { EN, type WordKey } from '../i18n/en';
import { TH } from '../i18n/th';
import { GAMES, GAME_IDS } from './games';

const words = TH_BLOCKS.words as Readonly<Record<string, string>>;
const msg = TH_BLOCKS.blockly as Readonly<Record<string, string>>;
const message = (type: string) =>
  String(SIMPLE_BLOCK_DEFINITIONS.find((block) => block.type === type)!.message0);
/** The words of a block's message, without its places. */
const bare = (text: string) =>
  text
    .replace(/%\d+%?/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const has = (text: string, part: string) => expect(` ${bare(text)} `).toContain(` ${part} `);

describe('the words on the paper cards', () => {
  it.each([
    ['mp_move', ['paper.card.move']],
    ['mp_move_turn', ['paper.card.turn']],
    ['mp_wait_seconds', ['paper.card.wait', 'paper.card.seconds']],
    ['mp_sound_beep', ['paper.card.beep']],
    ['mp_sensor_color_is', ['paper.card.sees']],
  ] as const)('are those of the block %s', (type, keys) => {
    for (const key of keys) {
      has(message(type), EN[key]);
      has(words[message(type)]!, TH[key]);
    }
  });

  it('are those of the start block, the colours and the turns', () => {
    for (const key of [
      'paper.card.start',
      'paper.card.blue',
      'paper.card.green',
      'paper.robot.left',
      'paper.robot.right',
    ] as const satisfies readonly WordKey[]) {
      expect(words[EN[key]], EN[key]).toBe(TH[key]);
    }
    for (const way of ['left', 'right'] as const) {
      expect(EN[`paper.card.${way}`]).toBe(`${EN[`paper.robot.${way}`]} 90°`);
      expect(TH[`paper.card.${way}`]).toBe(`${TH[`paper.robot.${way}`]} 90°`);
    }
  });

  it('are Blockly’s own for “repeat” and “if”', () => {
    expect(bare(msg.CONTROLS_REPEAT_TITLE!)).toBe(
      `${TH['paper.card.repeat']} ${TH['paper.card.times']}`,
    );
    expect(msg.CONTROLS_REPEAT_INPUT_DO).toBe(TH['paper.card.do']);
    expect(msg.CONTROLS_IF_MSG_IF).toBe(TH['paper.card.if']);
    expect(msg.CONTROLS_IF_MSG_ELSE).toBe(TH['paper.card.else']);
  });

  it('are few: no line of a game is long', () => {
    for (const id of GAME_IDS) {
      for (const step of [1, 2, 3] as const) {
        for (const table of [EN, TH]) {
          const lines = table[`paper.game.${id}.${step}`].split('\n');
          expect(lines.length).toBeLessThanOrEqual(2);
          for (const line of lines) expect(line.length).toBeLessThanOrEqual(30);
        }
      }
    }
    expect(Object.keys(GAMES)).toEqual([...GAME_IDS]);
  });
});
