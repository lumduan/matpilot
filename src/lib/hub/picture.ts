/**
 * The picture of the SPIKE Prime hub, and where its lights, its button and its ports are in it, so
 * that whatever shows the hub (the port pickers, the light window, the blocks' help pictures, a
 * run's view) shows the same true one (the maintainer's ask of 2026-12-30).
 *
 * The picture is drawn from the hub's LDraw part (scripts/part-pictures/, NOTICE), seen from in
 * front of its button and above. scripts/part-pictures/shoot.py prints the places below, from the
 * part's own measures, whenever it takes the picture; they are shares of its width and its height.
 */
export const HUB_PICTURE = '/parts/hub.webp';
/** The picture's width by its height. */
export const HUB_ASPECT = 434 / 720;

/** The first light's middle, and from one light's middle to the next. */
const LIGHTS = { x: 0.2, y: 0.2855, across: 0.15, down: 0.0824 } as const;
/** A light is 16 by 15 LDraw units, 21 by 20 apart (45601p01.dat). */
const LIGHT = { width: (0.15 * 16) / 21, height: (0.0824 * 15) / 20 } as const;
const BUTTON = { x: 0.5, y: 0.78, r: 0.1357 } as const;
/** The arrows beside the button, and the Bluetooth button above the lights. */
const LEFT = { x: 0.217, y: 0.78 } as const;
const RIGHT = { x: 0.783, y: 0.78 } as const;
const BLUETOOTH = { x: 0.786, y: 0.1206, r: 0.085 } as const;

/** A hub drawn with its top left corner at `left`, `top`, `height` high. */
export interface HubPlaces {
  readonly width: number;
  readonly lightWidth: number;
  readonly lightHeight: number;
  /** From one light's middle to the next one's, across and down. */
  readonly across: number;
  readonly down: number;
  /** A light's middle: row and column from 0, from the top left. */
  readonly light: (row: number, column: number) => { readonly x: number; readonly y: number };
  readonly button: { readonly x: number; readonly y: number; readonly r: number };
  readonly left: { readonly x: number; readonly y: number };
  readonly right: { readonly x: number; readonly y: number };
  readonly bluetooth: { readonly x: number; readonly y: number; readonly r: number };
  /** The middle of a row of ports: 0 for A and B, 1 for C and D, 2 for E and F. */
  readonly portY: (row: number) => number;
}

export function hubPlaces(left: number, top: number, height: number): HubPlaces {
  const width = height * HUB_ASPECT;
  const across = LIGHTS.across * width;
  const down = LIGHTS.down * height;
  const light = (row: number, column: number) => ({
    x: left + LIGHTS.x * width + column * across,
    y: top + LIGHTS.y * height + row * down,
  });
  const at = (place: { readonly x: number; readonly y: number }) => ({
    x: left + place.x * width,
    y: top + place.y * height,
  });
  return {
    width,
    lightWidth: LIGHT.width * width,
    lightHeight: LIGHT.height * height,
    across,
    down,
    light,
    button: { ...at(BUTTON), r: BUTTON.r * width },
    left: at(LEFT),
    right: at(RIGHT),
    bluetooth: { ...at(BLUETOOTH), r: BLUETOOTH.r * width },
    // On the real hub each port is beside a row of lights: the first, the third and the last.
    portY: (row) => light(row * 2, 0).y,
  };
}
