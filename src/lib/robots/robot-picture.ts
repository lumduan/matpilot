/**
 * The example robot as the Robots page shows it, drawn from its 3D model by
 * scripts/part-pictures/shoot.py --ours (./robot-views.json there), and where each picture's edges
 * are, in mm from the point between its wheels, on the floor. That script prints them: write them
 * here again when the pictures are made again (robot-picture.test.ts compares their shape).
 */
export interface RobotPicture {
  readonly src: string;
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}

/** From straight above, its front up. */
export const ROBOT_ABOVE: RobotPicture = {
  src: '/parts/robot-above.webp',
  left: -63.5,
  right: 63.5,
  bottom: -92.5,
  top: 88,
};

/** From its right side, its front on the right. */
export const ROBOT_SIDE: RobotPicture = {
  src: '/parts/robot-side.webp',
  left: -92.5,
  right: 88,
  bottom: -0.5,
  top: 104.5,
};

/** Its wheels, whose tyres touch the floor right under their axle. */
export const ROBOT_WHEEL = { radiusMm: 28, widthMm: 14 } as const;
