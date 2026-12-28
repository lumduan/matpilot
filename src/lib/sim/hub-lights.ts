/**
 * What the hub's 5 × 5 lights and its round button show during a run: kept while the program runs
 * (`HubLightsRecorder`), and read for any moment of it (`hubAt`), never added up while it plays, so
 * stepping, looping and going back all show the lights of that moment, as
 * ./wheels.ts does for the wheels.
 *
 * Which lights a picture, a number or a letter lights is in ../hub/lights.ts. Here is what a
 * command changes and when, as Pybricks v4.1.3 (pybricks-micropython commit
 * c860b6a00301fb7c6ecd429da11dcb5a6c557c7a) does it:
 * - `text()` shows each letter for `on` ms, then nothing for `off` ms, and nothing after the last;
 *   a newer text takes the older one's place, and a text cut short leaves the lights as they are:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_lightmatrix.c#L285-L342
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_type_async.c#L104-L142
 *   A letter the hub has no picture of ends the program with an error there, in the simulation too
 *   (./pybricks.ts, `text`): only the letters before it come here.
 * - `pixel()` changes one light and leaves the others; outside the 5 × 5 it changes nothing:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/light/light_matrix.c#L62-L98
 * - `orientation()` turns what is lit after it, not what is lit already: #L100-L112 there.
 * - The button: `on()`, `off()`; `blink()` is on for the first time, off for the second and so on,
 *   then from the first again; `animate()` shows each colour as long, again and again:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/light/color_light.c#L55-L183
 * - When a program ends, the hub shows its own picture (`IDLE_LIGHTS`), and the button's light is
 *   the hub's again, which is off when it has no warning to give:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/main.c#L112-L138
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/light.c#L388-L397
 *
 * Until a program first uses the lights, a real hub plays a small spinning picture of its own in
 * them (lib/pbio/sys/hmi_pup.c#L92-L120 at that commit). That is the hub's, not the program's, and
 * is not drawn here: the lights are dark.
 */
import {
  charLights,
  DARK_LIGHTS,
  iconLights,
  IDLE_LIGHTS,
  lightIndex,
  LIGHTS_COUNT,
  numberLights,
  turnedLights,
  type HubSide,
  type Lights,
} from '../hub/lights';
import { MAX_PRINTED } from './output';

/** From this moment, these 25 lights: 0 to 100 %, row by row from the top left as the hub lies. */
export interface LightsChange {
  /** Virtual time, ms. */
  readonly t: number;
  readonly lights: Lights;
}

/** One colour of the button (a `pybricks.parameters.Color` name, `null` for dark) and for how long. */
export interface ButtonTurn {
  readonly colour: string | null;
  readonly ms: number;
}

/** From this moment, the button: one colour, or several in turn, again and again. */
export interface ButtonChange {
  readonly t: number;
  readonly turns: readonly ButtonTurn[];
}

/** What a run's program showed on its hub, oldest first; before the first change, dark. */
export interface HubLights {
  readonly lights: readonly LightsChange[];
  readonly button: readonly ButtonChange[];
  /** When the program ended by itself, ms: from then the hub shows its own picture. */
  readonly endedAt: number | null;
}

/** The most colours a button's blinking or animation goes through before it starts again. */
const MAX_TURNS = 1_000;

const SIDES: ReadonlySet<string> = new Set<HubSide>([
  'TOP',
  'BOTTOM',
  'FRONT',
  'BACK',
  'LEFT',
  'RIGHT',
]);

/** A brightness as the hub takes it: a whole number, 0 to 100. */
const percent = (value: unknown) => Math.min(100, Math.max(0, Math.trunc(Number(value)) || 0));
const milliseconds = (value: unknown) => Math.max(0, Math.trunc(Number(value)) || 0);
const sameLights = (a: Lights, b: Lights) => a.every((value, i) => value === b[i]);
const colourName = (value: unknown) => {
  const name = String(value);
  return name === 'NONE' || name === 'BLACK' || !/^[A-Z]{1,20}$/.test(name) ? null : name;
};

/** A text on its way over the lights. */
interface RunningText {
  readonly characters: readonly string[];
  readonly start: number;
  readonly on: number;
  readonly off: number;
  /** The next change: letter k/2 comes on (even), or goes off (odd). */
  next: number;
}

export class HubLightsRecorder {
  /** Some of what the hub showed was left out: more changes than a run keeps. */
  cut = false;

  private readonly lights: LightsChange[] = [];
  private readonly button: ButtonChange[] = [];
  private shown: Lights = DARK_LIGHTS;
  private up: HubSide = 'TOP';
  private text: RunningText | null = null;

  /** `now`: the run's virtual time, ms. */
  constructor(private readonly now: () => number) {}

  /**
   * One command of the program's to its hub (./pybricks.ts, `_Light` and `_Display`), its values as
   * texts: a command that says nothing sensible changes nothing, and none ever throws (that would
   * end the run: ./pybricks.ts).
   */
  readonly show = (kind: unknown, a?: unknown, b?: unknown, c?: unknown): void => {
    const now = this.now();
    this.showText(now);
    switch (kind) {
      case 'icon':
        this.picture(now, iconLights(String(a)));
        break;
      case 'picture': {
        // 25 brightnesses, row by row, with commas between.
        const values = String(a).split(',', LIGHTS_COUNT + 1);
        if (values.length === LIGHTS_COUNT) this.picture(now, values.map(percent));
        break;
      }
      case 'number': {
        const value = a === '' ? NaN : Number(a);
        if (!Number.isNaN(value)) this.picture(now, numberLights(value));
        break;
      }
      case 'char':
        this.picture(now, charLights(String(a)));
        break;
      case 'text':
        this.text = {
          characters: [...String(a)],
          start: now,
          on: milliseconds(b),
          off: milliseconds(c),
          next: 0,
        };
        this.showText(now);
        break;
      case 'text-cut':
        this.text = null;
        break;
      case 'pixel': {
        const index = lightIndex(Number(a), Number(b), this.up);
        if (index === null) break;
        const lights = [...this.shown];
        lights[index] = percent(c);
        this.change(now, lights);
        break;
      }
      case 'off':
        this.change(now, DARK_LIGHTS);
        break;
      case 'up':
        if (SIDES.has(String(a))) this.up = String(a) as HubSide;
        break;
      case 'button':
        this.turns(now, [{ colour: colourName(a), ms: 0 }]);
        break;
      case 'button-blink': {
        const colour = colourName(a);
        const times = String(b).split(',', MAX_TURNS).map(milliseconds);
        this.turns(
          now,
          times.map((ms, i) => ({ colour: i % 2 === 0 ? colour : null, ms })),
        );
        break;
      }
      case 'button-animate': {
        const ms = milliseconds(b);
        const colours = String(a).split(',', MAX_TURNS).map(colourName);
        this.turns(
          now,
          colours.map((colour) => ({ colour, ms })),
        );
        break;
      }
      default:
    }
  };

  private picture(t: number, lights: Lights | null): void {
    if (lights) this.change(t, turnedLights(lights, this.up));
  }

  /** The running text's changes up to and at this time. */
  private showText(until: number): void {
    const text = this.text;
    if (!text) return;
    const each = text.on + text.off;
    for (; text.next < text.characters.length * 2; text.next += 1) {
      const letter = text.next >> 1;
      const goesOff = text.next % 2 === 1;
      const t = text.start + letter * each + (goesOff ? text.on : 0);
      if (t > until) return;
      // With no time off between them, one letter takes the last one's place.
      if (goesOff && text.off === 0 && letter < text.characters.length - 1) continue;
      this.picture(
        t,
        goesOff ? DARK_LIGHTS : (charLights(text.characters[letter]!) ?? DARK_LIGHTS),
      );
    }
    this.text = null;
  }

  private change(t: number, lights: Lights): void {
    this.shown = lights;
    const last = this.lights.at(-1);
    // Two changes at one moment: nobody sees the first.
    if (last?.t === t) this.lights.pop();
    // The first is kept even when it is dark: the program has used its hub's lights.
    const before = this.lights.at(-1);
    if (before && sameLights(before.lights, lights)) return;
    if (this.lights.length >= MAX_PRINTED) this.cut = true;
    else this.lights.push({ t, lights });
  }

  private turns(t: number, turns: readonly ButtonTurn[]): void {
    if (this.button.at(-1)?.t === t) this.button.pop();
    if (this.button.length >= MAX_PRINTED) this.cut = true;
    else this.button.push({ t, turns });
  }

  /**
   * What the hub showed until the run's end, or `null` when its program used neither: a run without
   * them is then exactly as before. `endedAt`: when the program ended by itself; `null` when the
   * simulation stopped it, or its time ran out.
   */
  result(endedAt: number | null): HubLights | null {
    this.showText(endedAt ?? this.now());
    if (this.lights.length === 0 && this.button.length === 0) return null;
    return { lights: this.lights, button: this.button, endedAt };
  }
}

/** The last change by time `t`, by halving. */
function lastBy<Change extends { readonly t: number }>(
  changes: readonly Change[],
  t: number,
): Change | null {
  let low = 0;
  let high = changes.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (changes[middle]!.t <= t) low = middle + 1;
    else high = middle;
  }
  return changes[low - 1] ?? null;
}

/** What the hub shows at one moment. */
export interface HubMoment {
  readonly lights: Lights;
  /** The button's colour, a `Color` name, or `null` when it is dark. */
  readonly button: string | null;
}

const buttonAt = (changes: readonly ButtonChange[], t: number): string | null => {
  const change = lastBy(changes, t);
  if (!change) return null;
  const round = change.turns.reduce((sum, turn) => sum + turn.ms, 0);
  if (round <= 0) return change.turns[0]?.colour ?? null;
  let into = (t - change.t) % round;
  for (const turn of change.turns) {
    if (into < turn.ms) return turn.colour;
    into -= turn.ms;
  }
  return null;
};

/**
 * The hub at time `t`, ms. `running`: as it was with the program still at work, for going through a
 * run step by step (ADR 0028), where the last steps and the end can be at the same moment.
 */
export function hubAt(hub: HubLights, t: number, running = false): HubMoment {
  if (!running && hub.endedAt !== null && t >= hub.endedAt) {
    return { lights: IDLE_LIGHTS, button: null };
  }
  return { lights: lastBy(hub.lights, t)?.lights ?? DARK_LIGHTS, button: buttonAt(hub.button, t) };
}

/**
 * Whether the event at this place is the last one of its moment to change the lights: only that one
 * is what the lights then show ("off", then one light, at once: the picture is the light's).
 */
export function isLastDisplay(
  events: readonly { readonly t: number; readonly kind: string }[],
  index: number,
): boolean {
  const event = events[index];
  if (event?.kind !== 'display') return false;
  for (let i = index + 1; i < events.length && events[i]!.t === event.t; i += 1) {
    if (events[i]!.kind === 'display') return false;
  }
  return true;
}
