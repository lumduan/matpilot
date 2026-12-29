/**
 * Editing a made level's mat (ADR 0023): the pieces the maker chooses and drags, moving them on
 * the mat in steps of 10 mm, a zone's corner, a line's points and the robot's way, and adding and
 * removing pieces. Pure: the maker's page (src/components/learn/make/) calls these.
 */
import { newObstacle, newParcel, newRoad, newZone, type OwnLevel } from './own-level';

/** A piece of a made level's mat, as the maker selects it. */
export type Piece =
  | { readonly kind: 'zone'; readonly id: string }
  | { readonly kind: 'road'; readonly index: number }
  | { readonly kind: 'parcel'; readonly id: string }
  | { readonly kind: 'obstacle'; readonly id: string }
  | { readonly kind: 'robot' };

/** A handle on the selected piece: a zone's corner, a line's point, the robot's way. */
export type Handle =
  | { readonly kind: 'zone-corner'; readonly id: string }
  | { readonly kind: 'road-point'; readonly index: number; readonly point: number }
  | { readonly kind: 'robot-heading' };

export const samePiece = (a: Piece | null, b: Piece | null): boolean =>
  a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b);

/** Pieces move in steps of 10 mm, as the grid's tenths. */
export const SNAP_MM = 10;
export const snap = (mm: number) => Math.round(mm / SNAP_MM) * SNAP_MM;
const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));
/** The robot's way snaps to 15°. */
const HEADING_STEP = 15;

/** A level moved: each piece by (dx, dy) mm, kept on the mat. */
export function movePiece(level: OwnLevel, piece: Piece, dx: number, dy: number): OwnLevel {
  const { scene } = level;
  const W = scene.widthMm;
  const H = scene.heightMm;
  switch (piece.kind) {
    case 'zone':
      return {
        ...level,
        scene: {
          ...scene,
          zones: scene.zones.map((zone) =>
            zone.id === piece.id
              ? {
                  ...zone,
                  xMm: clamp(zone.xMm + dx, 0, W - zone.widthMm),
                  yMm: clamp(zone.yMm + dy, 0, H - zone.heightMm),
                }
              : zone,
          ),
        },
      };
    case 'road': {
      const road = scene.roads[piece.index];
      if (!road) return level;
      const xs = road.points.map(([x]) => x);
      const ys = road.points.map(([, y]) => y);
      const mx = clamp(dx, -Math.min(...xs), W - Math.max(...xs));
      const my = clamp(dy, -Math.min(...ys), H - Math.max(...ys));
      return {
        ...level,
        scene: {
          ...scene,
          roads: scene.roads.map((each, k) =>
            k === piece.index
              ? { ...each, points: each.points.map(([x, y]) => [x + mx, y + my] as const) }
              : each,
          ),
        },
      };
    }
    case 'parcel':
      return {
        ...level,
        scene: {
          ...scene,
          parcels: scene.parcels.map((parcel) =>
            parcel.id === piece.id
              ? {
                  ...parcel,
                  xMm: clamp(parcel.xMm + dx, parcel.sizeMm / 2, W - parcel.sizeMm / 2),
                  yMm: clamp(parcel.yMm + dy, parcel.sizeMm / 2, H - parcel.sizeMm / 2),
                }
              : parcel,
          ),
        },
      };
    case 'obstacle':
      return {
        ...level,
        scene: {
          ...scene,
          obstacles: scene.obstacles.map((block) =>
            block.id === piece.id
              ? {
                  ...block,
                  xMm: clamp(block.xMm + dx, block.lengthMm / 2, W - block.lengthMm / 2),
                  yMm: clamp(block.yMm + dy, block.widthMm / 2, H - block.widthMm / 2),
                }
              : block,
          ),
        },
      };
    case 'robot':
      return {
        ...level,
        start: {
          ...level.start,
          xMm: clamp(level.start.xMm + dx, 1, W - 1),
          yMm: clamp(level.start.yMm + dy, 1, H - 1),
        },
      };
  }
}

/** A level with a handle dragged to (x, y), mm on the mat. */
export function moveHandle(level: OwnLevel, handle: Handle, x: number, y: number): OwnLevel {
  const { scene } = level;
  const W = scene.widthMm;
  const H = scene.heightMm;
  switch (handle.kind) {
    case 'zone-corner':
      return {
        ...level,
        scene: {
          ...scene,
          zones: scene.zones.map((zone) =>
            zone.id === handle.id
              ? {
                  ...zone,
                  widthMm: clamp(snap(x) - zone.xMm, 20, W - zone.xMm),
                  heightMm: clamp(snap(y) - zone.yMm, 20, H - zone.yMm),
                }
              : zone,
          ),
        },
      };
    case 'road-point':
      return {
        ...level,
        scene: {
          ...scene,
          roads: scene.roads.map((road, k) =>
            k === handle.index
              ? {
                  ...road,
                  points: road.points.map((point, n) =>
                    n === handle.point
                      ? ([clamp(snap(x), 0, W), clamp(snap(y), 0, H)] as const)
                      : point,
                  ),
                }
              : road,
          ),
        },
      };
    case 'robot-heading': {
      const degrees = (Math.atan2(y - level.start.yMm, x - level.start.xMm) * 180) / Math.PI;
      let heading = Math.round(degrees / HEADING_STEP) * HEADING_STEP;
      if (heading <= -180) heading += 360;
      return { ...level, start: { ...level.start, headingDeg: heading } };
    }
  }
}

/** What new pieces are called until the child names them, in the site's language. */
export interface NewPieceNames {
  readonly zone: string;
  readonly parcel: string;
  readonly obstacle: string;
}

/** A new piece of this kind on the mat, chosen; in English when no names are given. */
export function addPiece(
  level: OwnLevel,
  kind: 'zone' | 'road' | 'parcel' | 'obstacle',
  names?: NewPieceNames,
): { readonly level: OwnLevel; readonly piece: Piece } {
  const { scene } = level;
  switch (kind) {
    case 'zone': {
      const made = newZone(scene);
      const zone = { ...made, label: names?.zone ?? made.label };
      return {
        level: { ...level, scene: { ...scene, zones: [...scene.zones, zone] } },
        piece: { kind, id: zone.id },
      };
    }
    case 'road':
      return {
        level: { ...level, scene: { ...scene, roads: [...scene.roads, newRoad(scene)] } },
        piece: { kind, index: scene.roads.length },
      };
    case 'parcel': {
      const made = newParcel(scene);
      const parcel = { ...made, label: names?.parcel ?? made.label };
      return {
        level: { ...level, scene: { ...scene, parcels: [...scene.parcels, parcel] } },
        piece: { kind, id: parcel.id },
      };
    }
    case 'obstacle': {
      const made = newObstacle(scene);
      const block = { ...made, label: names?.obstacle ?? made.label };
      return {
        level: { ...level, scene: { ...scene, obstacles: [...scene.obstacles, block] } },
        piece: { kind, id: block.id },
      };
    }
  }
}

/** The level without a piece, and without the goals (and a question's choice) that name it. */
export function removePiece(level: OwnLevel, piece: Piece): OwnLevel {
  const { scene } = level;
  switch (piece.kind) {
    case 'zone': {
      const asked = level.prediction;
      return {
        ...level,
        scene: { ...scene, zones: scene.zones.filter((zone) => zone.id !== piece.id) },
        goals: level.goals.filter((goal) => !('zone' in goal) || goal.zone !== piece.id),
        prediction: asked && {
          ...asked,
          choices: asked.choices.filter((zone) => zone !== piece.id),
          answer: asked.answer === piece.id ? '' : asked.answer,
        },
      };
    }
    case 'road':
      return {
        ...level,
        scene: { ...scene, roads: scene.roads.filter((_, k) => k !== piece.index) },
      };
    case 'parcel':
      return {
        ...level,
        scene: { ...scene, parcels: scene.parcels.filter((parcel) => parcel.id !== piece.id) },
        goals: level.goals.filter((goal) => !('parcel' in goal) || goal.parcel !== piece.id),
      };
    case 'obstacle':
      return {
        ...level,
        scene: { ...scene, obstacles: scene.obstacles.filter((block) => block.id !== piece.id) },
      };
    case 'robot':
      return level;
  }
}
