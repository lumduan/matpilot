/**
 * The programs of the bench: a count on the screen, a light on a pin, a reading, and the examples a
 * person may change. Each is sent inside the guard (./guard.ts), which switches off what it used.
 * The names are MicroPython's, `MP` for
 * https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2 (v1.29.0):
 * MP/docs/esp32/quickref.rst (Pins and GPIO, PWM, ADC, NeoPixel; `ATTN_11DB`, #L500-L523, reads up
 * to about 2.45 V).
 *
 * THE FIRST PROGRAM SHOWS ITSELF ON THE SCREEN, because many boards have no light that a program can
 * switch: a classic ESP32 board with 38 pins, tried on 2026-12-24 with MicroPython v1.29.0, has one
 * light, and it is always on.
 *
 * A LIGHT IS SWITCHED AND READ BACK. `Pin.OUT` is an output that can be read too
 * (MP/ports/esp32/machine_pin.c#L430: GPIO_MODE_INPUT_OUTPUT), and `value()` without an argument
 * reads the pin itself (#L286-L292). On the same board 20 switches of GPIO 2 were read back right. So
 * the page can say something true with nothing connected.
 *
 * AN LED OF ONE'S OWN needs a resistor: with 220 ohms not more than 3.3 V / 220 = 15 mA can flow, and
 * with 330 ohms 10 mA, whatever the LED takes for itself. That is under the 20 mA of a pin's default
 * strength (MP/docs/esp32/quickref.rst#L336-L339).
 */
import { marker } from './markers';

/** Says which board it is on and counts, once a second, until it is stopped. It uses no pins. */
export const COUNT_PROGRAM = `import sys
import time

print('Hello from', getattr(sys.implementation, '_machine', sys.platform))
count = 0
while True:
    count += 1
    print(count)
    time.sleep(1)
`;

export type LightAction = 'on' | 'off' | 'blink';

/**
 * A light on a pin. 'on' keeps it on and 'blink' blinks it once a second, both until they are
 * stopped; 'off' switches it off and ends. After each of them the guard lets the pin go. Each switch
 * gives a marked line, `back <what it was switched to> <what the pin reads>`; a colour light, which
 * is sent its colour as a message, cannot be read back and gives `-`.
 */
export function lightProgram(
  action: LightAction,
  pin: number,
  colour: boolean,
  code: string,
): string {
  const back = `print('\\n@mpb ${marker(code)} back', on, ${colour ? "'-'" : 'pin.value()'})`;
  const make = colour
    ? `from machine import Pin
from neopixel import NeoPixel
import time

strip = NeoPixel(Pin(${pin}), 1)

def light(on):
    strip[0] = (0, 0, 40) if on else (0, 0, 0)
    strip.write()
    ${back}
`
    : `from machine import Pin
import time

pin = Pin(${pin}, Pin.OUT)

def light(on):
    pin.value(on)
    ${back}
`;
  const then: Record<LightAction, string> = {
    on: `light(1)
while True:
    time.sleep(1)
`,
    off: `light(0)
`,
    blink: `while True:
    light(1)
    time.sleep(0.5)
    light(0)
    time.sleep(0.5)
`,
  };
  return `${make}\n${then[action]}`;
}

export type ReadKind = 'digital' | 'pull-up' | 'amount';

/**
 * Reads a pin ten times a second until it is stopped, and prints each reading as a marked line for
 * the page. 'pull-up' is for a button to GND: the pin reads 1 until it is pressed. 'amount' is the
 * voltage as a number from 0 to 65535, on a pin that has a converter: `read_u16`, not `read_uv`,
 * which raised OSError -258 on GPIO 4 of the board above, where `read_u16` worked (that pin only).
 */
export function readProgram(pin: number, kind: ReadKind, code: string): string {
  const make =
    kind === 'amount'
      ? `ADC(Pin(${pin}), atten=ADC.ATTN_11DB)`
      : `Pin(${pin}, Pin.IN${kind === 'pull-up' ? ', Pin.PULL_UP' : ''})`;
  return `from machine import Pin${kind === 'amount' ? ', ADC' : ''}
import time

pin = ${make}
while True:
    print('\\n@mpb ${marker(code)} value', pin.${kind === 'amount' ? 'read_u16()' : 'value()'})
    time.sleep_ms(100)
`;
}

export type ExampleId = 'count' | 'blink' | 'fade' | 'button';

export interface Example {
  readonly id: ExampleId;
  /** The program for a light on `light` and a button on `button`. */
  readonly source: (light: number, button: number) => string;
}

export const EXAMPLES: readonly Example[] = [
  {
    id: 'count',
    source: () => `# Says which board this is and counts to 10. It uses no pins.
import sys
import time

print('Hello from', sys.implementation._machine)
for number in range(1, 11):
    print(number)
    time.sleep(0.5)
print('Done')
`,
  },
  {
    id: 'blink',
    source: (light) => `# Switches a pin on and off ten times, and reads it back.
# To see it, connect an LED and a resistor to the pin.
from machine import Pin
import time

LIGHT = ${light}

light = Pin(LIGHT, Pin.OUT)
for count in range(1, 11):
    light.value(1)
    print(count, 'on, reads', light.value())
    time.sleep(0.5)
    light.value(0)
    print(count, 'off, reads', light.value())
    time.sleep(0.5)
`,
  },
  {
    id: 'fade',
    source: (light) => `# A light gets brighter and darker, three times.
from machine import Pin, PWM
import time

LIGHT = ${light}

light = PWM(Pin(LIGHT), freq=1000)
for turn in range(3):
    print('turn', turn + 1)
    for level in range(0, 101, 5):
        light.duty_u16(level * 65535 // 100)
        time.sleep(0.03)
    for level in range(100, -1, -5):
        light.duty_u16(level * 65535 // 100)
        time.sleep(0.03)
`,
  },
  {
    id: 'button',
    source: (light, button) => `# The board's BOOT button switches a light, for 20 seconds.
from machine import Pin
import time

BUTTON = ${button}
LIGHT = ${light}

button = Pin(BUTTON, Pin.IN, Pin.PULL_UP)
light = Pin(LIGHT, Pin.OUT)
before = 1
for tick in range(400):
    now = button.value()
    light.value(1 - now)
    if now != before:
        print('pressed' if now == 0 else 'let go')
        before = now
    time.sleep_ms(50)
`,
  },
];
