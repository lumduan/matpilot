/**
 * The ruler's marks on a Learn level's mat (ADR 0022), as a map's measuring tool draws them: a
 * short tick every 100 mm along the line and a longer one every 500 mm, "0" at its start, the
 * long ticks' distances, and at its end the length with its angle. Measured from the robot's
 * middle, the end says how far the robot turns to face it instead. MAT frame, mm.
 */

export interface RulerEnd {
  readonly xMm: number;
  readonly yMm: number;
}

export interface RulerTick extends RulerEnd {
  /** Every 500 mm: a longer tick, with its distance. */
  readonly major: boolean;
}

export interface RulerLabel extends RulerEnd {
  readonly text: string;
  readonly kind: 'start' | 'tick' | 'end';
}

export const TICK_MM = 100;
export const MAJOR_TICK_MM = 500;
/** A long tick's distance is not written this close to the end, where the length is. */
const CLEAR_OF_END_MM = 150;

/** A number as the page writes it, with a real minus sign. */
const signed = (value: number) => (value < 0 ? `−${Math.abs(value)}` : String(value));

/** The turn to face the end, in words: "turn left 12°", or "straight ahead". */
export function turnWords(turnDeg: number): string {
  if (Math.abs(turnDeg) < 1) return 'straight ahead';
  return `turn ${turnDeg > 0 ? 'left' : 'right'} ${Math.abs(turnDeg)}°`;
}

/**
 * The marks for a ruler from `from` to `to`. `angleDeg` is the line's direction on the mat
 * (counter-clockwise from +x); `turnDeg`, when the ruler starts at the robot's middle, the turn to
 * face its end (counter-clockwise, left, positive).
 */
export function rulerMarks(
  from: RulerEnd,
  to: RulerEnd,
  angleDeg: number,
  turnDeg: number | null,
): { readonly ticks: RulerTick[]; readonly labels: RulerLabel[] } {
  const length = Math.hypot(to.xMm - from.xMm, to.yMm - from.yMm);
  const mm = Math.round(length);
  const at = (distance: number): RulerEnd => {
    const t = length === 0 ? 0 : distance / length;
    return {
      xMm: from.xMm + (to.xMm - from.xMm) * t,
      yMm: from.yMm + (to.yMm - from.yMm) * t,
    };
  };
  const ticks: RulerTick[] = [];
  const labels: RulerLabel[] = [{ ...from, text: '0', kind: 'start' }];
  for (let distance = TICK_MM; distance < length; distance += TICK_MM) {
    const major = distance % MAJOR_TICK_MM === 0;
    ticks.push({ ...at(distance), major });
    if (major && length - distance >= CLEAR_OF_END_MM) {
      labels.push({ ...at(distance), text: `${distance} mm`, kind: 'tick' });
    }
  }
  const way = turnDeg === null ? `${signed(angleDeg)}°` : turnWords(turnDeg);
  labels.push({ ...to, text: `${mm} mm · ${way}`, kind: 'end' });
  return { ticks, labels };
}
