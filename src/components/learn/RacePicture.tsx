import { PICTURES, SIGNS, type PictureName } from '@/lib/learn/race/pictures';

/**
 * A race's small pictures (ADR 0040), as SVG written in src/lib/learn/race/pictures.ts and
 * scenes.ts. They are our own text and numbers, never anything a person typed, so they are put in
 * the page as they are.
 */
export function RacePicture({
  name,
  height = 36,
  className = '',
}: {
  readonly name: PictureName;
  readonly height?: number;
  readonly className?: string;
}) {
  return (
    <svg
      className={`race-picture ${className}`}
      viewBox="0 0 48 40"
      width={Math.round(height * 1.2)}
      height={height}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: PICTURES[name] }}
    />
  );
}

/** What a job needs, at its box's corner. */
export function RaceSign({ need }: { readonly need: keyof typeof SIGNS }) {
  const { box, width, height, svg } = SIGNS[need];
  return (
    <svg
      className="race-sign"
      viewBox={box}
      width={width}
      height={height}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/** The place above a plan, at a moment of its run. */
export function RaceScene({ svg, label }: { readonly svg: string; readonly label: string }) {
  return (
    <svg
      className="race-scene"
      viewBox="0 0 360 160"
      role="img"
      aria-label={label}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
