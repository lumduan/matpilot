/**
 * The types the blocks' help pictures share (./scene.ts, ./draw.ts, ./scenes/). Pure.
 */

/** What a scene needs of a block: its fields, and the numbers in its inputs. */
export interface SceneSource {
  readonly type: string;
  /** A field's value (a variable's name, for a variable's field), or null when the block has no such field. */
  field(name: string): string | null;
  /** The number in an input (its number block, or a picture number such as a turn's dial). */
  number(name: string): number | null;
  /** The text in an input (its text block), or null. */
  text?(name: string): string | null;
  /** A field's words as the block shows them (a block of your own's name), or null. */
  shown?(name: string): string | null;
}

/** A colour on the mat or a light, by its Pybricks name (`RED`), or `LINE` for a black line. */
export type SceneColour = string;

/** A scene of one of the groups in ./scenes/: the group draws it, by its kind. */
export interface GroupScene {
  /** The group's name (`SceneGroup.name`). */
  readonly group: string;
  readonly kind: string;
}

/**
 * A group of blocks' pictures (./scenes/): the block types it pictures, how it reads one into a
 * scene, and how it draws that scene into the picture's SVG (160 x 96, its stage already drawn).
 */
export interface SceneGroup<S extends GroupScene = GroupScene> {
  readonly name: string;
  /** Every block type `pick` gives a scene for. */
  readonly types: readonly string[];
  /** The scene a block shows, or null when the block is not this group's. */
  pick(source: SceneSource): S | null;
  /** Draws the scene (one `pick` gave) into the picture. */
  draw(svg: SVGSVGElement, scene: S): void;
}

/** A number, or `fallback` when there is none. */
export const numberOr = (value: number | null, fallback: number) =>
  value === null || !Number.isFinite(value) ? fallback : value;
