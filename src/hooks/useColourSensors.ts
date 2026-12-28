'use client';

import { useSyncExternalStore } from 'react';
import {
  colourSensors,
  setColourSensors,
  subscribeColourSensors,
  type ColourSensors,
} from '@/lib/learn/real-robot';

/** How many colour sensors the learner's real robot has (src/lib/learn/real-robot.ts). */
export function useColourSensors(): readonly [ColourSensors, (count: ColourSensors) => void] {
  const count = useSyncExternalStore(subscribeColourSensors, colourSensors, () => 2 as const);
  return [count, setColourSensors];
}
