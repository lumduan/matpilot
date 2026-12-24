/**
 * The programs of the bench: switch a light, read a pin, and the examples a person may change. Each
 * is sent inside the guard (./guard.ts), which switches off what it used. The names are
 * MicroPython's: https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/docs/esp32/quickref.rst
 * (Pins and GPIO, PWM, ADC, NeoPixel; `ATTN_11DB`, #L500-L523, reads up to about 2.45 V).
 */
import { marker } from './markers';

export type LightAction = 'on' | 'off' | 'blink';

/**
 * A light on a pin. 'on' keeps it on and 'blink' blinks it once a second, both until they are
 * stopped; 'off' switches it off and ends. After each of them the guard lets the pin go.
 */
export function lightProgram(action: LightAction, pin: number, colour: boolean): string {
  const make = colour
    ? `from machine import Pin
from neopixel import NeoPixel
import time

strip = NeoPixel(Pin(${pin}), 1)

def light(on):
    strip[0] = (0, 0, 40) if on else (0, 0, 0)
    strip.write()
`
    : `from machine import Pin
import time

pin = Pin(${pin}, Pin.OUT)

def light(on):
    pin.value(on)
`;
  const then: Record<LightAction, string> = {
    on: `light(1)
print('on')
while True:
    time.sleep(1)
`,
    off: `light(0)
print('off')
`,
    blink: `count = 0
while True:
    count += 1
    light(1)
    print('on', count)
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
 * voltage as a number from 0 to 65535, on a pin that has a converter.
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

export type ExampleId = 'blink' | 'count' | 'fade' | 'button';

export interface Example {
  readonly id: ExampleId;
  /** The program for a light on `light` and a button on `button`. */
  readonly source: (light: number, button: number) => string;
}

export const EXAMPLES: readonly Example[] = [
  {
    id: 'blink',
    source: (
      light,
    ) => `# Blinks the little light ten times. Change LIGHT if yours is on another pin.
from machine import Pin
import time

LIGHT = ${light}

light = Pin(LIGHT, Pin.OUT)
for count in range(1, 11):
    light.value(1)
    print('on', count)
    time.sleep(0.5)
    light.value(0)
    time.sleep(0.5)
`,
  },
  {
    id: 'count',
    source: () => `# Counts to 10. It uses no pins.
import time

for number in range(1, 11):
    print(number)
    time.sleep(0.5)
print('Done')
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
