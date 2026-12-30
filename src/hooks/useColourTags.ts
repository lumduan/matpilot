'use client';

import { useMemo } from 'react';
import type { ViewTag } from '@/lib/ldraw/tag-places';
import { colourTags } from '@/lib/learn/colour-tags';
import type { Scene } from '@/lib/learn/scene';
import { useColourNames } from './useColourNames';
import { useWords } from './useLocale';

const NO_TAGS: readonly ViewTag[] = [];

/** The colours' names over a Learn level's mat, in the language shown; none while they are off. */
export function useColourTags(scene: Scene): readonly ViewTag[] {
  const [on] = useColourNames();
  const words = useWords();
  return useMemo(
    () => (on ? colourTags(scene, (colour) => words(`make.colour.${colour}`)) : NO_TAGS),
    [on, scene, words],
  );
}
