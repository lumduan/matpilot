/**
 * The names of the LEGO® parts MatPilot knows (./parts.ts, by their English label) as phrases, for
 * the page's language (ADR 0029).
 */
import type { Phrase } from '../i18n/phrase';
import type { WordKey } from '../i18n/words';

export const PART_NAMES: Readonly<Record<string, WordKey>> = {
  'SPIKE Prime hub': 'model.part.hub',
  'Robot Inventor hub': 'model.part.inventorHub',
  'Large motor': 'model.part.large',
  'Medium motor': 'model.part.medium',
  'Small motor': 'model.part.small',
  'Colour sensor': 'model.part.colour',
  'Distance sensor': 'model.part.distance',
  'Force sensor': 'model.part.force',
  Wheel: 'model.part.wheel',
  'Wheel 56 mm': 'model.part.wheel56',
  'Wheel 88 mm': 'model.part.wheel88',
};

/** A known part's name inside a sentence ("the large motor"); a label with no key as it is. */
export const partInSentence = (label: string): Phrase | string =>
  PART_NAMES[label] ? { key: PART_NAMES[label]!, small: true } : label.toLowerCase();
