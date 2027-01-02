/**
 * A run on the mat seen from straight above, drawn flat (ADR 0054): what a device that cannot draw
 * in 3D, or takes long to, shows in place of ./view3d.ts. It is the same `RunView`, so everything
 * round it works as it does in 3D: the playback, the steps, the ruler, the view buttons ("Whole mat"
 * and "From above" are the same here), the Success sign's place. A 2D canvas needs no graphics chip.
 *
 * MAT frame (x right, y up the mat, mm) to the canvas: `flatPlace`.
 */
import type { RobotTop, TopPicture } from '../learn/robot-top';
import { measureEnds, snapEnd, type RulerPoint } from './ruler';
import { rulerMarks } from './ruler-marks';
import { placeTags, tagElement, type ViewTag } from './tag-places';
import { GHOST_COLOUR, GHOST_MARK_COLOUR, TEAM_COLOURS } from './run-colours';
import type { CameraView, Measured, Prop, RobotPose, RunView, RunViewSetup } from './view3d';

/** Where the mat lies on a view: `scale` pixels to a millimetre, and its top-left corner. */
export interface FlatPlace {
  readonly scale: number;
  readonly left: number;
  readonly top: number;
}

/** Following the robot, the view shows this much of the mat along its shorter side, mm. */
const FOLLOW_MM = 500;
/** The whole mat leaves this much round it, mm: its walls, and a robot half off it. */
const ROUND_MM = 40;

/** The whole mat in the middle of the view; following, the robot is. */
export function flatPlace(
  view: CameraView,
  mat: { readonly widthMm: number; readonly heightMm: number },
  width: number,
  height: number,
  robot: { readonly xMm: number; readonly yMm: number },
  /** The line of words in the view's top right corner: its left and its bottom edge, pixels. */
  note: { readonly left: number; readonly bottom: number } | null = null,
): FlatPlace {
  const fitIn = (high: number) =>
    Math.min(width / (mat.widthMm + 2 * ROUND_MM), high / (mat.heightMm + 2 * ROUND_MM));
  const fit = fitIn(height);
  // The whole mat keeps out from under the words, below them where it cannot be beside them.
  const covers =
    note !== null &&
    (width + mat.widthMm * fit) / 2 > note.left &&
    (height - mat.heightMm * fit) / 2 < note.bottom;
  if (view !== 'follow' && covers) {
    const scale = fitIn(height - note.bottom);
    return {
      scale,
      left: (width - mat.widthMm * scale) / 2,
      top: note.bottom + (height - note.bottom - mat.heightMm * scale) / 2,
    };
  }
  const near = Math.min(width, height) / FOLLOW_MM;
  if (view !== 'follow' || near <= fit) {
    return {
      scale: fit,
      left: (width - mat.widthMm * fit) / 2,
      top: (height - mat.heightMm * fit) / 2,
    };
  }
  return {
    scale: near,
    left: width / 2 - robot.xMm * near,
    top: height / 2 - (mat.heightMm - robot.yMm) * near,
  };
}

const hex = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`;
/** The colour with `share` of white (above 0) or black (below 0) in it. */
function tint(colour: number, share: number): string {
  const to = share > 0 ? 255 : 0;
  const mix = (c: number) => Math.round(c + (to - c) * Math.abs(share));
  return `rgb(${mix((colour >> 16) & 255)} ${mix((colour >> 8) & 255)} ${mix(colour & 255)})`;
}

const EDGE = '#1b1f24';
const RULER = '#e0245e';

/** A house, a tree, a flower or a building from above; the canvas has its middle at 0, 0 in mm. */
function drawProp(ctx: CanvasRenderingContext2D, prop: Prop) {
  const shadow = (draw: () => void, by: number) => {
    ctx.save();
    ctx.translate(by, by);
    ctx.fillStyle = 'rgb(20 28 40 / 18%)';
    ctx.beginPath();
    draw();
    ctx.fill();
    ctx.restore();
  };
  if (prop.kind === 'house') {
    shadow(() => ctx.rect(-42, -35, 84, 70), 7);
    ctx.fillStyle = tint(prop.colour, 0.16);
    ctx.fillRect(-42, -35, 42, 70);
    ctx.fillStyle = tint(prop.colour, -0.16);
    ctx.fillRect(0, -35, 42, 70);
    ctx.fillStyle = '#9a5b46';
    ctx.fillRect(15, -17, 10, 10);
    ctx.strokeStyle = tint(prop.colour, -0.45);
    ctx.lineWidth = 2;
    ctx.strokeRect(-42, -35, 84, 70);
    ctx.beginPath();
    ctx.moveTo(0, -35);
    ctx.lineTo(0, 35);
    ctx.stroke();
  } else if (prop.kind === 'tree') {
    const grow = 0.85 + (((prop.xMm * 7 + prop.yMm * 13) % 100) / 100) * 0.35;
    ctx.scale(grow, grow);
    shadow(() => ctx.arc(0, 0, 34, 0, 2 * Math.PI), 8);
    for (const [x, y, r, colour] of [
      [0, 0, 28, '#3f9b4a'],
      [-14, 8, 20, '#2f7d3b'],
      [13, -6, 21, '#3f9b4a'],
      [2, -2, 18, '#4fae5a'],
    ] as const) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fill();
    }
  } else if (prop.kind === 'flower') {
    ctx.fillStyle = hex(prop.colour);
    for (let i = 0; i < 5; i += 1) {
      const a = (i * 2 * Math.PI) / 5;
      ctx.beginPath();
      ctx.arc(6 * Math.cos(a), 6 * Math.sin(a), 5, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, 2 * Math.PI);
    ctx.fill();
  } else {
    const half = prop.sizeMm / 2;
    shadow(() => ctx.rect(-half, -half, prop.sizeMm, prop.sizeMm), 12);
    ctx.fillStyle = hex(prop.colour);
    ctx.fillRect(-half, -half, prop.sizeMm, prop.sizeMm);
    ctx.fillStyle = tint(prop.colour, 0.22);
    ctx.fillRect(-half + 9, -half + 9, prop.sizeMm - 18, prop.sizeMm - 18);
    ctx.strokeStyle = tint(prop.colour, -0.45);
    ctx.lineWidth = 2;
    ctx.strokeRect(-half, -half, prop.sizeMm, prop.sizeMm);
  }
}

/** A picture, once it has loaded; `ready` is called then, to draw it. */
function loaded(url: string, ready: () => void): HTMLImageElement {
  const image = new Image();
  image.onload = ready;
  image.src = url;
  return image;
}
const usable = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;
/** Once the pictures have come, or cannot. */
const allHere = (images: readonly (HTMLImageElement | null | undefined)[]): Promise<void> =>
  Promise.all(images.map((image) => image?.decode().catch(() => undefined))).then(() => undefined);

export function createFlatView(
  canvas: HTMLCanvasElement,
  setup: RunViewSetup,
  top: RobotTop | null,
): RunView {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw a picture.');
  const { widthMm: W, heightMm: H, picture, walls } = setup.mat;
  const ratio = Math.min(window.devicePixelRatio, 2);
  let view: CameraView = 'whole';
  let shown: Parameters<RunView['show']> = [{ ...setup.focus, headingDeg: 0 }, null];
  let last: RobotPose = { ...setup.focus, headingDeg: 0 };
  let place: FlatPlace = { scale: 1, left: 0, top: 0 };
  let shows = false;
  let gone = false;
  const redraw = () => {
    if (!gone) draw();
  };
  const body = top ? loaded(top.body.url, redraw) : null;
  const moving = (setup.robot.model?.moving ?? []).map((part) => {
    const found = top?.moving[part.name.trim().toLowerCase()];
    return found ? { ...found, image: loaded(found.url, redraw) } : null;
  });

  // The ruler, as the 3D view's (./view3d.ts).
  let measuring: ((measured: Measured | null) => void) | null = null;
  const ends: RulerPoint[] = [];
  const layer = document.createElement('div');
  layer.className = 'mat-3d-ruler';
  layer.setAttribute('aria-hidden', 'true');
  canvas.parentElement?.append(layer);
  // The colours' names (ADR 0052), under the ruler's words.
  const tagLayer = document.createElement('div');
  tagLayer.className = 'mat-3d-tags';
  tagLayer.setAttribute('aria-hidden', 'true');
  layer.before(tagLayer);
  let tagged: { readonly element: HTMLElement; readonly tag: ViewTag; readonly solid: number }[] =
    [];

  const x = (xMm: number) => place.left + xMm * place.scale;
  const y = (yMm: number) => place.top + (H - yMm) * place.scale;
  /** Draws with millimetres round a place on the mat, y down as the canvas has it. */
  const at = (xMm: number, yMm: number, draws: () => void) => {
    ctx.save();
    ctx.translate(x(xMm), y(yMm));
    ctx.scale(place.scale, place.scale);
    draws();
    ctx.restore();
  };
  const image = (picture: HTMLImageElement, on: TopPicture) =>
    ctx.drawImage(picture, on.minX, -on.maxY, on.maxX - on.minX, on.maxY - on.minY);

  const drawRobot = (
    pose: RobotPose,
    parts: readonly number[] | null | undefined,
    ring: number | null,
  ) => {
    const { outline, wheels } = setup.robot;
    at(pose.xMm, pose.yMm, () => {
      if (ring !== null) {
        const middle = (outline.minX + outline.maxX) / 2;
        const far = Math.hypot(outline.maxX - outline.minX, outline.maxY - outline.minY) / 2 + 12;
        const turn = (pose.headingDeg * Math.PI) / 180;
        ctx.strokeStyle = hex(ring);
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(middle * Math.cos(turn), -middle * Math.sin(turn), far, 0, 2 * Math.PI);
        ctx.stroke();
      }
      ctx.rotate((-pose.headingDeg * Math.PI) / 180);
      if (top && body && usable(body)) {
        // A light edge and a shadow round it: it is blue and white, and must be found at once on a
        // blue zone and on a grey one.
        ctx.shadowColor = 'rgb(16 24 40 / 60%)';
        ctx.shadowBlur = 5 * ratio;
        ctx.shadowOffsetX = 2 * ratio;
        ctx.shadowOffsetY = 2 * ratio;
        moving.forEach((part, i) => {
          if (!part || !usable(part.image)) return;
          ctx.save();
          ctx.translate(part.axle.xMm, -part.axle.yMm);
          ctx.rotate((-(parts?.[i] ?? 0) * part.axle.turns * Math.PI) / 180);
          ctx.translate(-part.axle.xMm, part.axle.yMm);
          image(part.image, part);
          ctx.restore();
        });
        image(body, top.body);
        return;
      }
      // A robot without pictures: its outline and wheels, and an arrow to its front.
      const r = wheels.diameterMm / 2;
      ctx.fillStyle = '#2b3340';
      for (const side of [1, -1]) {
        const middle = (side * wheels.trackMm) / 2;
        ctx.fillRect(-r, middle - wheels.widthMm / 2, 2 * r, wheels.widthMm);
      }
      const long = outline.maxX - outline.minX;
      const wide = outline.maxY - outline.minY - 2 * wheels.widthMm;
      ctx.fillStyle = '#f4f6f8';
      ctx.strokeStyle = EDGE;
      ctx.lineWidth = 2;
      ctx.fillRect(outline.minX, -wide / 2, long, wide);
      ctx.strokeRect(outline.minX, -wide / 2, long, wide);
      ctx.fillStyle = '#ff7a3d';
      ctx.beginPath();
      ctx.moveTo(outline.maxX - 6, 0);
      ctx.lineTo(outline.maxX - 34, 20);
      ctx.lineTo(outline.maxX - 34, -20);
      ctx.fill();
    });
  };

  const drawSolid = (
    solid: RunViewSetup['solids'][number],
    pose: { readonly xMm: number; readonly yMm: number; readonly turnDeg: number },
    lifted: number,
    colour: number,
  ) => {
    at(pose.xMm, pose.yMm, () => {
      ctx.rotate((-pose.turnDeg * Math.PI) / 180);
      const shape = () => {
        ctx.beginPath();
        if (solid.shape === 'box') {
          ctx.rect(-solid.lengthMm / 2, -solid.widthMm / 2, solid.lengthMm, solid.widthMm);
        } else ctx.arc(0, 0, solid.lengthMm / 2, 0, 2 * Math.PI);
      };
      ctx.save();
      const by = 4 + Math.min(solid.heightMm, 60) / 12 + lifted / 4;
      ctx.translate(by, by);
      ctx.fillStyle = 'rgb(20 28 40 / 20%)';
      shape();
      ctx.fill();
      ctx.restore();
      shape();
      ctx.fillStyle = hex(colour);
      ctx.fill();
      ctx.strokeStyle = tint(colour, -0.5);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      if (solid.shape === 'ball') {
        ctx.fillStyle = tint(colour, 0.55);
        ctx.beginPath();
        ctx.arc(-solid.lengthMm / 7, -solid.lengthMm / 7, solid.lengthMm / 9, 0, 2 * Math.PI);
        ctx.fill();
      }
    });
  };

  const drawRuler = () => {
    layer.replaceChildren();
    ctx.fillStyle = RULER;
    ctx.strokeStyle = RULER;
    for (const end of ends) {
      ctx.beginPath();
      ctx.arc(x(end.xMm), y(end.yMm), 6, 0, 2 * Math.PI);
      ctx.fill();
    }
    const [a, b] = ends;
    const measured = measureEnds(ends, last);
    if (!a || !b || !measured || measured.angleDeg === null) return;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x(a.xMm), y(a.yMm));
    ctx.lineTo(x(b.xMm), y(b.yMm));
    ctx.stroke();
    const long = Math.hypot(b.xMm - a.xMm, b.yMm - a.yMm) || 1;
    const across = { x: (b.yMm - a.yMm) / long, y: (b.xMm - a.xMm) / long };
    const marks = rulerMarks(a, b, measured.angleDeg, measured.turnDeg);
    ctx.lineWidth = 2;
    for (const tick of marks.ticks) {
      const half = tick.major ? 9 : 5;
      ctx.beginPath();
      ctx.moveTo(x(tick.xMm) - across.x * half, y(tick.yMm) - across.y * half);
      ctx.lineTo(x(tick.xMm) + across.x * half, y(tick.yMm) + across.y * half);
      ctx.stroke();
    }
    for (const label of marks.labels) {
      const element = document.createElement('span');
      element.className = `mat-3d-ruler-label mat-3d-ruler-${label.kind}`;
      element.textContent = label.text;
      element.style.left = `${x(label.xMm)}px`;
      element.style.top = `${y(label.yMm)}px`;
      layer.append(element);
    }
  };

  function draw() {
    if (!ctx) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const [pose, objects, parts, partners, ghost, overlays] = shown;
    const words = canvas.parentElement?.querySelector<HTMLElement>('.mat-flat-hint');
    const note = words
      ? { left: words.offsetLeft, bottom: words.offsetTop + words.offsetHeight }
      : null;
    place = flatPlace(view, setup.mat, width, height, last, note);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingQuality = 'high';
    // The mat, its walls round it.
    if (walls) {
      const wall = 12 * place.scale;
      ctx.fillStyle = '#c9ced6';
      ctx.fillRect(
        x(0) - wall,
        y(H) - wall,
        W * place.scale + 2 * wall,
        H * place.scale + 2 * wall,
      );
    }
    ctx.fillStyle = '#fafaf7';
    ctx.fillRect(x(0), y(H), W * place.scale, H * place.scale);
    if (picture) ctx.drawImage(picture, x(0), y(H), W * place.scale, H * place.scale);
    setup.overlays?.forEach((overlay, i) => {
      const share = Math.max(0, Math.min(1, overlays?.[i] ?? 0));
      if (share <= 0) return;
      overlay.repaint?.();
      ctx.globalAlpha = share;
      ctx.drawImage(
        overlay.picture,
        x(overlay.xMm),
        y(overlay.yMm + overlay.heightMm),
        overlay.widthMm * place.scale,
        overlay.heightMm * place.scale,
      );
      ctx.globalAlpha = 1;
    });
    for (const prop of setup.props ?? []) at(prop.xMm, prop.yMm, () => drawProp(ctx, prop));
    // What stands on the mat; an object lifted above the robot is drawn over it.
    const pushed = new Set(setup.pushable.map((solid) => solid.id));
    for (const solid of setup.solids) {
      if (!pushed.has(solid.id)) {
        drawSolid(solid, solid, 0, setup.colours?.[solid.id] ?? 0x8c6a4f);
      }
    }
    const things = setup.pushable.map((solid, i) => {
      const now = objects?.[i];
      const rest = solid.shape === 'ball' ? solid.lengthMm / 2 : solid.heightMm / 2;
      const lifted = now ? Math.max(0, now.zMm - rest) : 0;
      return { solid, pose: now ?? solid, lifted };
    });
    const above = setup.robot.heightMm * 0.6;
    const drawThings = (over: boolean) => {
      for (const { solid, pose: now, lifted } of things) {
        if (lifted > above === over) {
          drawSolid(solid, now, lifted, setup.colours?.[solid.id] ?? 0x2563eb);
        }
      }
    };
    drawThings(false);
    const team = (setup.partners ?? 0) > 0;
    const others = partners?.length
      ? partners.map((each) => ({ pose: each.pose, parts: each.parts }))
      : (setup.start ?? [])
          .slice(1)
          .flatMap((start) => (start ? [{ pose: start, parts: null }] : []));
    others.forEach((other, i) =>
      drawRobot(other.pose, other.parts, team ? (TEAM_COLOURS[i + 1] ?? null) : null),
    );
    drawRobot(
      shows ? pose : (setup.start?.[0] ?? pose),
      parts,
      team ? (TEAM_COLOURS[0] ?? null) : null,
    );
    drawThings(true);
    if (ghost?.pose) {
      const { outline } = setup.robot;
      const { xMm, yMm, headingDeg } = ghost.pose;
      at(xMm, yMm, () => {
        ctx.rotate((-headingDeg * Math.PI) / 180);
        ctx.setLineDash([12, 8]);
        ctx.strokeStyle = hex(GHOST_COLOUR);
        ctx.lineWidth = 5;
        ctx.strokeRect(
          outline.minX,
          -outline.maxY,
          outline.maxX - outline.minX,
          outline.maxY - outline.minY,
        );
      });
    }
    ctx.fillStyle = hex(GHOST_MARK_COLOUR);
    for (const mark of (setup.ghost?.marks ?? []).slice(0, ghost?.marks ?? 0)) {
      at(mark.xMm, mark.yMm, () => {
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, 2 * Math.PI);
        ctx.fill();
      });
    }
    drawRuler();
    placeWords();
  }

  /** The words, each beside its thing: a pushed object's where the run has it now. */
  function placeWords() {
    const spot = (xMm: number, yMm: number) => ({ x: x(xMm), y: y(yMm), behind: false });
    placeTags(
      tagged.map(({ element, tag, solid }) => {
        const now = setup.pushable[solid] && (shown[1]?.[solid] ?? setup.pushable[solid]);
        return { element, tag, top: now ? spot(now.xMm, now.yMm) : null };
      }),
      spot,
      { width: canvas.clientWidth, height: canvas.clientHeight },
    );
  }

  const resize = () => {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    draw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let pressed: { x: number; y: number } | null = null;
  const onDown = (event: PointerEvent) => {
    pressed = { x: event.clientX, y: event.clientY };
  };
  const onUp = (event: PointerEvent) => {
    const from = pressed;
    pressed = null;
    if (!measuring || !from || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 6) {
      return;
    }
    const box = canvas.getBoundingClientRect();
    const xMm = (event.clientX - box.left - place.left) / place.scale;
    const yMm = H - (event.clientY - box.top - place.top) / place.scale;
    if (xMm < 0 || xMm > W || yMm < 0 || yMm > H) return;
    if (ends.length === 2) ends.length = 0;
    ends.push(snapEnd(xMm, yMm, last, setup.snaps ?? []));
    draw();
    measuring(measureEnds(ends, last));
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);

  return {
    show: (...now) => {
      shown = now;
      shows = true;
      last = now[0];
      draw();
    },
    ruler: (onMeasure) => {
      measuring = onMeasure;
      ends.length = 0;
      draw();
    },
    tags: (tags) => {
      tagged = tags.map((tag) => ({
        element: tagElement(tag),
        tag,
        solid: tag.onSolid ? setup.pushable.findIndex((each) => each.id === tag.id) : -1,
      }));
      tagLayer.replaceChildren(...tagged.map((each) => each.element));
      placeWords();
    },
    look: (next) => {
      view = next;
      draw();
    },
    robotBox: (pose) => {
      const o = setup.robot.outline;
      const turn = (pose.headingDeg * Math.PI) / 180;
      const points = [o.minX, o.maxX].flatMap((px) =>
        [o.minY, o.maxY].map((py) => ({
          x: x(pose.xMm + px * Math.cos(turn) - py * Math.sin(turn)),
          y: y(pose.yMm + px * Math.sin(turn) + py * Math.cos(turn)),
        })),
      );
      return {
        left: Math.min(...points.map((p) => p.x)),
        right: Math.max(...points.map((p) => p.x)),
        top: Math.min(...points.map((p) => p.y)),
        bottom: Math.max(...points.map((p) => p.y)),
      };
    },
    allDrawn: () => allHere([body, ...moving.map((part) => part?.image)]),
    dispose: () => {
      gone = true;
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      layer.remove();
      tagLayer.remove();
      observer.disconnect();
    },
  };
}
