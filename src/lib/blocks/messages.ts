/**
 * The Messages blocks (ADR 0026, D3): robots that tell each other things over Pybricks' radio.
 * - "send message [go]": a word or a number; the robot keeps sending it until it sends another.
 * - "wait until message [go]": waits until the other robot's last message is that one.
 * - "last message": what the other robot sends now, or None when nothing has come for 1 s.
 *
 * Each robot sends on a channel of its own and hears the other's: robot A sends on 1 and hears 2,
 * robot B the other way round. The channels are constants in Config; the child never chooses one.
 * A Learn level with two robots gives each its channels (`GenerateOptions.radio`); every other
 * program is robot A. The Python:
 *
 *     RADIO_SEND_CHANNEL = 1  # this robot sends its messages on this channel
 *     RADIO_HEAR_CHANNEL = 2  # and hears the other robot on this one
 *     radio = BLERadio(broadcast_channel=RADIO_SEND_CHANNEL, observe_channels=[RADIO_HEAR_CHANNEL])
 *
 *     radio.broadcast('go')
 *     while not radio.observe(RADIO_HEAR_CHANNEL) == 'go':
 *         wait(10)
 *     print(radio.observe(RADIO_HEAR_CHANNEL))
 *
 * In a program that runs with run_task (every robot's in a team, ADR 0026 D4), `broadcast` is
 * awaited (./async-python.ts). The Pybricks names are cited in ./pybricks.ts.
 * ./from-python/reader.ts reads the Python back into the blocks.
 */
import type * as Blockly from 'blockly/core';
import { Order, pythonGenerator } from 'blockly/python';
import { icon } from './fields/images';
import { INDENT, RADIO, arg, blockProblem, need, radioName } from './generator-context';
import { sentenceText } from './language';
import { MESSAGE_BLOCKS } from './names';

/** The blocks' types, named in ./names.ts, which needs no Blockly. */
export { MESSAGE_BLOCKS };

export const MESSAGE_STYLE = 'mp_message_blocks';

/** The channels one robot sends and hears its messages on (Pybricks allows 0 to 255). */
export interface RadioChannels {
  readonly broadcast: number;
  readonly observe: number;
}

/** Robot A's channels: every program's, unless a level with two robots says otherwise. */
export const ROBOT_A_CHANNELS: RadioChannels = { broadcast: 1, observe: 2 };
/** Robot B's: the other way round, so each hears the other. */
export const ROBOT_B_CHANNELS: RadioChannels = { broadcast: 2, observe: 1 };

/**
 * The longest word a message may be, in bytes (a letter of the English alphabet is one): the
 * radio carries at most 26 bytes, one of which says it is one value and one its type and size
 * (./pybricks.ts).
 */
export const MESSAGE_MAX_BYTES = 24;

const TEXT = { type: 'input_value', name: 'MESSAGE', check: ['String', 'Number'] };

export const MESSAGE_BLOCK_DEFINITIONS = [
  {
    type: MESSAGE_BLOCKS.send,
    message0: '%1 send message %2',
    args0: [icon('radio'), TEXT],
    previousStatement: null,
    nextStatement: null,
    inputsInline: true,
    style: MESSAGE_STYLE,
    tooltip:
      'Sends a word or a number to the other robot. The robot keeps sending it until it sends another message.',
  },
  {
    type: MESSAGE_BLOCKS.wait,
    message0: '%1 wait until message %2',
    args0: [icon('radio'), TEXT],
    previousStatement: null,
    nextStatement: null,
    inputsInline: true,
    style: MESSAGE_STYLE,
    tooltip: 'Waits until the other robot sends this message, then the next block runs.',
  },
  {
    type: MESSAGE_BLOCKS.last,
    message0: '%1 last message',
    args0: [icon('radio')],
    output: null,
    inputsInline: true,
    style: MESSAGE_STYLE,
    tooltip:
      'What the other robot is sending now: a word or a number, or None when nothing has come for a second.',
  },
];

/** The Config lines when the program uses the radio: this robot's channels. */
export function radioConfig(channels: RadioChannels): string[] {
  return [
    `${RADIO.send} = ${channels.broadcast}  # this robot sends its messages on this channel`,
    `${RADIO.hear} = ${channels.observe}  # and hears the other robot on this one`,
  ];
}

/** The Setup line: the radio, made before anything runs (devices are made before run_task). */
export function radioSetup(): string {
  return `${RADIO.radio} = BLERadio(broadcast_channel=${RADIO.send}, observe_channels=[${RADIO.hear}])`;
}

/** A word typed into the block that is too long for the radio, as a problem to fix. */
function tooLong(block: Blockly.Block): void {
  const target = block.getInputTargetBlock('MESSAGE');
  if (target?.type !== 'text') return;
  const text = String(target.getFieldValue('TEXT') ?? '');
  if (new TextEncoder().encode(text).length > MESSAGE_MAX_BYTES) {
    blockProblem(
      block,
      sentenceText(
        'A message is at most {n} letters: the radio carries only a little. Use a shorter word.',
        { n: MESSAGE_MAX_BYTES },
      ),
    );
  }
}

let registered = false;

export function registerMessageGenerators(): void {
  if (registered) return;
  registered = true;
  const forBlock = pythonGenerator.forBlock;
  forBlock[MESSAGE_BLOCKS.send] = (block) => {
    tooLong(block);
    return `${radioName()}.broadcast(${arg(block, 'MESSAGE', "''")})\n`;
  };
  forBlock[MESSAGE_BLOCKS.wait] = (block) => {
    tooLong(block);
    need('pybricks.tools', 'wait');
    const message = arg(block, 'MESSAGE', "''", Order.RELATIONAL);
    return `while not ${radioName()}.observe(${RADIO.hear}) == ${message}:\n${INDENT}wait(10)\n`;
  };
  forBlock[MESSAGE_BLOCKS.last] = () => [
    `${radioName()}.observe(${RADIO.hear})`,
    Order.FUNCTION_CALL,
  ];
}
