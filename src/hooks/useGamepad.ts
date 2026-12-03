'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { stepPose, type DriveStyle, type PreviewPose } from '@/lib/controller/preview';
import {
  MAX_RECORDING_MS,
  handsOf,
  tapeFromSamples,
  type GamepadSample,
  type Hands,
} from '@/lib/controller/recorder';
import type { ControllerTape } from '@/lib/controller/tape';

/** The standard layout's Menu button (src/lib/controller/recorder.ts): it ends a recording. */
const MENU = 9;
const COUNTDOWN_MS = 3000;

export type RecordState =
  | { readonly kind: 'off' }
  | { readonly kind: 'waiting' }
  | { readonly kind: 'countdown'; readonly seconds: number }
  | { readonly kind: 'recording'; readonly ms: number }
  | { readonly kind: 'done'; readonly tape: ControllerTape };

/** The first gamepad the browser shows (a gamepad shows only after one of its buttons is pressed). */
function firstPad(): Gamepad | null {
  const pads =
    typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  return [...pads].find((pad): pad is Gamepad => pad !== null && pad.connected) ?? null;
}

/**
 * Recording a drive of your own with an Xbox controller plugged into the computer (ADR 0022,
 * unit 8), read every frame through the Gamepad API, with a quick preview of where the robot
 * goes (src/lib/controller/preview.ts) from `start`, driven the way `style` says.
 */
export function useGamepadRecorder(style: DriveStyle, start: PreviewPose) {
  const [state, setState] = useState<RecordState>({ kind: 'off' });
  const [hands, setHands] = useState<Hands | null>(null);
  const [pose, setPose] = useState<PreviewPose>(start);
  const frame = useRef(0);
  const samples = useRef<GamepadSample[]>([]);
  const styleRef = useRef(style);
  const startRef = useRef(start);
  useEffect(() => {
    styleRef.current = style;
    startRef.current = start;
  }, [style, start]);

  const finish = useCallback(() => {
    cancelAnimationFrame(frame.current);
    setState({ kind: 'done', tape: tapeFromSamples(samples.current) });
  }, []);

  const begin = useCallback(() => {
    cancelAnimationFrame(frame.current);
    samples.current = [];
    setHands(null);
    setPose(startRef.current);
    setState({ kind: 'waiting' });
    let countFrom: number | null = null;
    let recordFrom: number | null = null;
    let last = 0;
    let at = startRef.current;
    const tick = (now: number) => {
      const pad = firstPad();
      if (recordFrom === null) {
        if (!pad) {
          frame.current = requestAnimationFrame(tick);
          return;
        }
        countFrom ??= now;
        const left = COUNTDOWN_MS - (now - countFrom);
        if (left > 0) {
          setState({ kind: 'countdown', seconds: Math.ceil(left / 1000) });
          frame.current = requestAnimationFrame(tick);
          return;
        }
        recordFrom = now;
        last = now;
      }
      if (pad) {
        const sample: GamepadSample = {
          t: now - recordFrom,
          axes: [...pad.axes],
          buttons: pad.buttons.map((button) => button.value ?? (button.pressed ? 1 : 0)),
        };
        samples.current.push(sample);
        const read = handsOf(sample);
        setHands(read);
        at = stepPose(at, read, styleRef.current, now - last);
        setPose(at);
        if ((pad.buttons[MENU]?.pressed ?? false) || sample.t >= MAX_RECORDING_MS) {
          finish();
          return;
        }
      }
      last = now;
      setState({ kind: 'recording', ms: now - recordFrom });
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [finish]);

  const cancel = useCallback(() => {
    cancelAnimationFrame(frame.current);
    setState({ kind: 'off' });
    setHands(null);
  }, []);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return { state, hands, pose, begin, finish, cancel };
}
