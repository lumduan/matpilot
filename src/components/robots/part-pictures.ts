import type { MotorType, SensorType } from '@/lib/robots/profile';

/**
 * The robot's parts as they are, drawn from their 3D models by scripts/part-pictures/ (the
 * maintainer's ask of 2027-01-01: the Robots page shows a motor or a sensor as the Blocks page does,
 * "easy to understand, as the real thing looks"). PanelPicture (../mats/panel-pictures.tsx) puts
 * them on a square of their group's colour, on which the sensors' white shows.
 */
export const ROBOT_PARTS = {
  robotCorner: '/parts/robot-corner.webp',
  hub: '/parts/hub-smile.webp',
  wheel: '/parts/wheel.webp',
  motorLarge: '/parts/motor.webp',
  motorMedium: '/parts/motor-medium.webp',
  motorSmall: '/parts/motor-small.webp',
  colour: '/parts/colour.webp',
  distance: '/parts/distance.webp',
  touch: '/parts/touch.webp',
} as const satisfies Record<string, `/parts/${string}.webp`>;

export type PartName = keyof typeof ROBOT_PARTS;

export const isPart = (name: string): name is PartName => Object.hasOwn(ROBOT_PARTS, name);

/** The wheel under the caliper: from its side, and its tyre from the front. */
export const WHEEL_PICTURES = {
  front: '/parts/wheel-front.webp',
  edge: '/parts/wheel-edge.webp',
} as const;

export const MOTOR_PICTURES: Readonly<Record<MotorType, PartName>> = {
  'spike-large': 'motorLarge',
  'spike-medium': 'motorMedium',
  'spike-small': 'motorSmall',
};

export const SENSOR_PICTURES: Readonly<Record<SensorType, PartName>> = {
  color: 'colour',
  distance: 'distance',
  force: 'touch',
};
