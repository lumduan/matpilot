/**
 * The blocks of a tab as drawings on their own, for a picture of the program (ADR 0042 D18,
 * ../share/picture.ts). They are made again in a workspace nobody sees, from what the tab saves, so
 * nothing of the page is on them: no selection, no warning sign, no step's glow, the light theme
 * always; what belongs to the program is (a collapsed block, a loose one in grey, the blocks'
 * language). The tab itself is not touched.
 *
 * Each block's part of Blockly's SVG is written down with the styles the page's style sheets give
 * it, since an SVG drawn as a picture has no style sheet but its own. Its pictures are listed beside
 * it, for the canvas to draw.
 *
 * Loaded when the picture is asked for (./editor.ts).
 */
import * as Blockly from 'blockly/core';
import type { BlockDrawing, BlockImage, StackCut, StackDrawing } from '../share/picture';

type Matrix = BlockImage['matrix'];

const TAGS: ReadonlySet<string> = new Set([
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polygon',
  'polyline',
  'text',
  'tspan',
]);

/** The attributes that say where a shape is and what it looks like; no other is written down. */
const SHAPE = [
  ...['d', 'points', 'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r'],
  ...['x1', 'y1', 'x2', 'y2', 'dx', 'dy', 'transform'],
];

/** What a shape takes from the one it is in, and what each is at the top of an SVG. */
const INHERITED: Readonly<Record<string, string>> = {
  fill: 'rgb(0, 0, 0)',
  'fill-opacity': '1',
  'fill-rule': 'nonzero',
  stroke: 'none',
  'stroke-opacity': '1',
  'stroke-width': '1px',
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'stroke-dasharray': 'none',
  'paint-order': 'normal',
  'font-family': '',
  'font-size': '',
  'font-weight': '400',
  'font-style': 'normal',
  'text-anchor': 'start',
};

/** What each shape has for itself. */
const OWN: Readonly<Record<string, string>> = { opacity: '1', 'dominant-baseline': 'auto' };

/**
 * The grey of a loose block, and of the values typed in it, whose letters are dark. Blockly's own is
 * a pale pattern of yellow lines, on which the white letters cannot be read on paper.
 */
const LOOSE = '#6e7781';
const LOOSE_VALUE = '#d8dee4';

/** What XML cannot hold would make the whole picture unreadable: shown as the sign for "unknown". */
const NOT_XML = /[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu;

/** A text or an attribute's value as XML writes it, whatever a program holds. */
export const xmlText = (text: string): string =>
  text
    .replace(NOT_XML, '\u{FFFD}')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Whether a picture on a block is a drawing written out in its address, or a file of this site.
 * `page` is the page's own address. A program that is opened can put any address in a picture that
 * has a field name (⊕ and ⊖), and a browser reads `//elsewhere` and `/\elsewhere` as another site, so
 * the browser's own reading of the address decides. (Blockly saves no picture, and what is drawn here
 * is the tab saved again, so none should come this far; this holds by itself.)
 */
export function isOwnPicture(href: string, page: string): boolean {
  if (href.startsWith('data:image/')) return true;
  try {
    const own = new URL(page);
    const address = new URL(href, page);
    return address.protocol === own.protocol && address.origin === own.origin;
  } catch {
    return false;
  }
}

const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

function matrixOf(element: SVGGraphicsElement): Matrix {
  const own = element.transform.baseVal.consolidate()?.matrix;
  return own ? [own.a, own.b, own.c, own.d, own.e, own.f] : [1, 0, 0, 1, 0, 0];
}

type Styles = Readonly<Record<string, string>>;

interface Writing {
  /** The other blocks of the stack, some of them in this one: each is written by itself. */
  readonly others: ReadonlySet<Element>;
  /** What a pattern becomes. */
  readonly loose: string;
  readonly images: BlockImage[];
}

/** Writes down a shape and what is in it. */
function write(
  element: SVGGraphicsElement,
  around: Styles,
  place: Matrix,
  writing: Writing,
): string {
  const tag = element.tagName.toLowerCase();
  const computed = getComputedStyle(element);
  if (computed.display === 'none' || computed.visibility === 'hidden') return '';
  const here = times(place, matrixOf(element));
  if (tag === 'image') {
    const image = element as SVGImageElement;
    const href = image.href.baseVal;
    const width = image.width.baseVal.value;
    const height = image.height.baseVal.value;
    if (!isOwnPicture(href, location.href) || !(width > 0) || !(height > 0)) return '';
    writing.images.push({
      href,
      width,
      height,
      matrix: times(here, [1, 0, 0, 1, image.x.baseVal.value, image.y.baseVal.value]),
    });
    return '';
  }
  if (!TAGS.has(tag)) return '';
  let attributes = '';
  for (const name of SHAPE) {
    const value = element.getAttribute(name);
    if (value) attributes += ` ${name}="${xmlText(value)}"`;
  }
  const styles: Record<string, string> = {};
  for (const name of Object.keys(INHERITED)) {
    styles[name] = computed.getPropertyValue(name) || around[name]!;
  }
  // The one pattern there is: a loose block's, half seen through.
  if (styles.fill!.startsWith('url(')) {
    styles.fill = writing.loose;
    styles['fill-opacity'] = '1';
  }
  for (const [name, value] of Object.entries(styles)) {
    if (value !== around[name]) attributes += ` ${name}="${xmlText(value)}"`;
  }
  for (const [name, usual] of Object.entries(OWN)) {
    const value = computed.getPropertyValue(name);
    if (value && value !== usual) attributes += ` ${name}="${xmlText(value)}"`;
  }
  let inside = '';
  for (const child of element.childNodes) {
    if (child instanceof SVGElement) {
      if (!writing.others.has(child)) {
        inside += write(child as SVGGraphicsElement, styles, here, writing);
      }
    } else if (child.nodeType === Node.TEXT_NODE && (tag === 'text' || tag === 'tspan')) {
      inside += xmlText(child.nodeValue ?? '');
    }
  }
  if (tag === 'g' && inside === '') return '';
  return `<${tag}${attributes}>${inside}</${tag}>`;
}

/** How many blocks a block is in. */
function depthOf(block: Blockly.Block): number {
  let depth = 0;
  for (let around = block.getSurroundParent(); around; around = around.getSurroundParent()) depth++;
  return depth;
}

/** A stack's blocks, each by itself, from the stack's left top corner. */
function drawStack(top: Blockly.BlockSvg): StackDrawing {
  const blocks = top.getDescendants(true) as Blockly.BlockSvg[];
  const others = new Set<Element>(blocks.map((block) => block.getSvgRoot()));
  const origin = top.getRelativeToSurfaceXY();
  const cuts: StackCut[] = [];
  const drawings: BlockDrawing[] = [];
  /** The blocks inside a collapsed one are there, and not shown. */
  const hidden = new Set<Blockly.Block>();
  for (const block of blocks) {
    const parent = block.getParent();
    const root = block.getSvgRoot();
    if ((parent && hidden.has(parent)) || getComputedStyle(root).display === 'none') {
      hidden.add(block);
      continue;
    }
    const at = block.getRelativeToSurfaceXY();
    const x = at.x - origin.x;
    const y = at.y - origin.y;
    // Between a block and the next one; before the first block in a "do" its word would be cut.
    if (parent && parent.getNextBlock() === block) cuts.push({ at: y, depth: depthOf(block) });
    const next = block.getNextBlock() as Blockly.BlockSvg | null;
    const images: BlockImage[] = [];
    const writing = { others, loose: block.isShadow() ? LOOSE_VALUE : LOOSE, images };
    let svg = '';
    for (const child of root.children) {
      if (others.has(child)) continue;
      svg += write(child as SVGGraphicsElement, INHERITED, [1, 0, 0, 1, x, y], writing);
    }
    drawings.push({
      left: x,
      top: y,
      right: x + block.childlessWidth,
      // Its height has the tab in it that hangs down into the next one.
      bottom: next ? next.getRelativeToSurfaceXY().y - origin.y : y + block.height,
      svg: `<g transform="translate(${x} ${y})">${svg}</g>`,
      images,
    });
  }
  return { blocks: drawings, cuts: cuts.sort((a, b) => a.at - b.at) };
}

/**
 * The stacks of a tab as it is saved, as they lie from top to bottom: first those that run, then
 * the loose ones. `host` is the editor's element, whose style sheets and language the blocks have;
 * `link` tells the blocks which program they are in.
 */
export async function drawBlocks(
  state: object,
  host: HTMLElement,
  theme: Blockly.Theme,
  media: string,
  link: (workspace: Blockly.Workspace) => void,
): Promise<readonly StackDrawing[]> {
  // Out of sight, and still drawn: the browser gives no styles to what it does not show.
  const place = document.createElement('div');
  place.setAttribute('aria-hidden', 'true');
  place.inert = true;
  place.style.cssText =
    'position:fixed;left:-20000px;top:0;width:1000px;height:1000px;overflow:hidden;pointer-events:none';
  // What Blockly's `inject` makes for a main workspace; without its part in the page, which would
  // take the place of the tab in sight (the shortcuts, the window's resize).
  const around = document.createElement('div');
  around.className = 'injectionDiv';
  around.dir = 'ltr';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'blocklySvg');
  around.append(svg);
  place.append(around);
  host.append(place);
  const workspace = new Blockly.WorkspaceSvg(
    new Blockly.Options({ renderer: 'zelos', theme, media, sounds: false }),
  );
  try {
    svg.append(workspace.createDom('blocklyMainBackground', around));
    around.classList.add(workspace.getRenderer().getClassName(), theme.getClassName());
    link(workspace);
    const wasEnabled = Blockly.Events.isEnabled();
    if (wasEnabled) Blockly.Events.disable();
    try {
      Blockly.serialization.workspaces.load(state, workspace);
    } finally {
      if (wasEnabled) Blockly.Events.enable();
    }
    await Blockly.renderManagement.finishQueuedRenders();
    const tops = workspace.getTopBlocks(true);
    const runs = (block: Blockly.BlockSvg) => !block.previousConnection && !block.outputConnection;
    return [...tops.filter(runs), ...tops.filter((block) => !runs(block))].map(drawStack);
  } finally {
    workspace.dispose();
    place.remove();
  }
}
