/**
 * The groups of the blocks' help pictures beyond the first ones (./scene.ts's own): each file
 * pictures its blocks, reading them into its own scenes and drawing them. ../scene.ts asks each
 * group in turn for a block's scene, and ../draw.ts has the scene's group draw it.
 */
import type { SceneGroup } from '../types';
import { DATA } from './data';
import { HUB } from './hub';
import { LISTS } from './lists';
import { MOTORS } from './motors';
import { MOVEMENT } from './movement';
import { SENSORS } from './sensors';

export const SCENE_GROUPS: readonly SceneGroup[] = [MOVEMENT, MOTORS, SENSORS, HUB, DATA, LISTS];
