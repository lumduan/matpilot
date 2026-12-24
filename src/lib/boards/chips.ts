/**
 * The ESP32 chips this page knows: which pins a program may not touch, which can only be read, and
 * where some boards have a light. A chip that is not here gets no pins at all: guessing one
 * wrong can hang the board (its program is read from flash through some of them).
 *
 * `IDF` stands for https://github.com/espressif/esp-idf/blob/90072eb93770b5edeea9fe97456a240fc71645fd
 * (v5.5.7) and `VAR` for
 * https://github.com/espressif/arduino-esp32/blob/ceefc481fd875500ee9b05f1ab0aeb4618b9ac5d/variants
 */

export type ChipId = 'esp32' | 'esp32s2' | 'esp32s3' | 'esp32c3' | 'esp32c6';

export interface Chip {
  readonly id: ChipId;
  readonly name: string;
  /** The highest pin number. */
  readonly last: number;
  /** Pins no program of this page may use: the flash's, and the cable's. */
  readonly refused: readonly number[];
  /** Numbers in the range that are no pin at all. */
  readonly missing: readonly number[];
  /** Pins that can be read and never switched. */
  readonly inputOnly: readonly number[];
  /** The pin of the BOOT button: switching it on and pressing the button would short it. */
  readonly boot: number;
  /**
   * A pin to try a light on: some boards have one there, many do not. `colour` when it is a colour
   * light.
   */
  readonly light: { readonly pin: number; readonly colour: boolean };
}

const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

export const CHIPS: readonly Chip[] = [
  {
    // Flash 6-11, input only 34-39: IDF/docs/en/api-reference/peripherals/gpio/esp32.inc#L198;
    // the cable's chip is on 1 and 3: IDF/components/soc/esp32/include/soc/uart_pins.h. A light:
    // VAR/doitESP32devkitV1/pins_arduino.h#L6 for one board; the board tried on 2026-12-24 has none
    // that a program can switch (./programs.ts).
    id: 'esp32',
    name: 'ESP32',
    last: 39,
    refused: [1, 3, ...range(6, 11)],
    missing: [20, 24, ...range(28, 31)],
    inputOnly: range(34, 39),
    boot: 0,
    light: { pin: 2, colour: false },
  },
  {
    // Flash 26-32, USB 19 and 20, input only 46: IDF/…/gpio/esp32s2.inc#L243-L245. A light:
    // VAR/esp32s2/pins_arduino.h#L8.
    id: 'esp32s2',
    name: 'ESP32-S2',
    last: 46,
    refused: [19, 20, ...range(26, 32), 43, 44],
    missing: range(22, 25),
    inputOnly: [46],
    boot: 0,
    light: { pin: 18, colour: true },
  },
  {
    // Flash 26-32, and 33-37 on modules with eight-line flash or RAM, USB 19 and 20:
    // IDF/…/gpio/esp32s3.inc#L253-L254. A light: VAR/esp32s3/pins_arduino.h#L13.
    id: 'esp32s3',
    name: 'ESP32-S3',
    last: 48,
    refused: [19, 20, ...range(26, 37), 43, 44],
    missing: range(22, 25),
    inputOnly: [],
    boot: 0,
    light: { pin: 48, colour: true },
  },
  {
    // Flash 12-17, USB 18 and 19: IDF/…/gpio/esp32c3.inc#L115-L116. A light:
    // VAR/esp32c3/pins_arduino.h#L7.
    id: 'esp32c3',
    name: 'ESP32-C3',
    last: 21,
    refused: [...range(12, 21)],
    missing: [],
    inputOnly: [],
    boot: 9,
    light: { pin: 8, colour: true },
  },
  {
    // Flash 24-30, USB 12 and 13: IDF/…/gpio/esp32c6.inc#L183-L184. A light:
    // VAR/esp32c6/pins_arduino.h#L7.
    id: 'esp32c6',
    name: 'ESP32-C6',
    last: 30,
    refused: [12, 13, 16, 17, ...range(24, 30)],
    missing: [],
    inputOnly: [],
    boot: 9,
    light: { pin: 8, colour: true },
  },
];

/**
 * The chip named in MicroPython's machine text, such as "Generic ESP32S3 module with ESP32S3" (the
 * board's name, then `with` and the chip's), or null:
 * https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/ports/esp32/boards/ESP32_GENERIC/mpconfigboard.h
 */
export function chipOf(machine: string): Chip | null {
  const named = /\bwith\s+(ESP32[-\w]*)/i.exec(machine)?.[1] ?? machine;
  const plain = named.toLowerCase().replaceAll(/[^a-z0-9]/g, '');
  // The whole family's name, so that a chip this page does not know is not taken for an ESP32.
  const family = /^esp32(?:[schp]\d+)?/.exec(plain)?.[0];
  return CHIPS.find(({ id }) => id === family) ?? null;
}

/** The pins that can be read, in order. */
export const readablePins = (chip: Chip): number[] =>
  range(0, chip.last).filter((pin) => !chip.refused.includes(pin) && !chip.missing.includes(pin));

/** The pins a light can be on: the readable ones less the input-only ones and the BOOT button's. */
export const lightPins = (chip: Chip): number[] =>
  readablePins(chip).filter((pin) => !chip.inputOnly.includes(pin) && pin !== chip.boot);
