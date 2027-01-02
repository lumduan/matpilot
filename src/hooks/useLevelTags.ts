'use client';

import { useMemo } from 'react';
import type { ViewTag } from '@/lib/ldraw/tag-places';
import { answerTags, colourTags } from '@/lib/learn/colour-tags';
import type { Scene } from '@/lib/learn/scene';
import { useColourNames } from './useColourNames';
import { useWords } from './useLocale';

const NO_TAGS: readonly ViewTag[] = [];

/**
 * The words over a Learn level's mat: the colours' names in the language shown, none while they are
 * off, and the letters of a predict level's answers (`choices`) where the mat's own are too small.
 */
export function useLevelTags(
  scene: Scene,
  choices: readonly string[] | undefined,
): readonly ViewTag[] {
  const [on] = useColourNames();
  const words = useWords();
  return useMemo(() => {
    const answers = choices ? answerTags(scene, choices) : NO_TAGS;
    const colours = on ? colourTags(scene, (colour) => words(`make.colour.${colour}`)) : NO_TAGS;
    return answers.length + colours.length > 0 ? [...answers, ...colours] : NO_TAGS;
  }, [on, scene, choices, words]);
}
