/**
 * The toolbox's categories with a little picture before their name (./category-pictures.ts), in
 * place of Blockly's strip of colour: the picture stands on that colour. `./toolbox.ts` names each
 * category's picture; one without keeps Blockly's strip.
 */
import * as Blockly from 'blockly/core';
import {
  CATEGORY_PICTURES,
  type CategoryPicture,
  type CategoryPictureName,
} from './category-pictures';

const SVG = 'http://www.w3.org/2000/svg';

function shape(d: string, filled: boolean): SVGPathElement {
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill', filled ? '#fff' : 'none');
  if (!filled) {
    path.setAttribute('stroke', '#fff');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
  }
  return path;
}

/** The picture a category asks for, or `null`. Its name stands beside it, so it says nothing itself. */
function pictureOf(definition: Blockly.utils.toolbox.CategoryInfo): HTMLSpanElement | null {
  const name = (definition as { picture?: CategoryPictureName }).picture;
  if (!name) return null;
  const { lines, fill }: CategoryPicture = CATEGORY_PICTURES[name];
  const span = document.createElement('span');
  span.className = 'mp-category-picture';
  span.setAttribute('aria-hidden', 'true');
  span.dataset.picture = name;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  if (lines) svg.append(shape(lines, false));
  if (fill) svg.append(shape(fill, true));
  span.append(svg);
  return span;
}

class PictureCategory extends Blockly.ToolboxCategory {
  protected override createIconDom_(): Element {
    return pictureOf(this.toolboxItemDef_) ?? super.createIconDom_();
  }

  protected override addColourBorder_(colour: string): void {
    const picture = this.iconDom_;
    if (picture instanceof HTMLElement && picture.dataset.picture) {
      picture.style.backgroundColor = colour;
    } else super.addColourBorder_(colour);
  }
}

/** One that opens: its picture, its name, then Blockly's arrow. */
class PictureCollapsibleCategory extends Blockly.CollapsibleToolboxCategory {
  #picture: HTMLElement | null = null;

  override createDom_(): HTMLDivElement {
    this.#picture = pictureOf(this.toolboxItemDef_);
    const dom = super.createDom_();
    if (this.#picture && this.rowContents_ && this.iconDom_) {
      this.rowContents_.prepend(this.#picture);
      this.rowContents_.append(this.iconDom_);
    }
    return dom;
  }

  protected override addColourBorder_(colour: string): void {
    if (this.#picture) this.#picture.style.backgroundColor = colour;
    else super.addColourBorder_(colour);
  }
}

let registered = false;

export function registerPictureCategories(): void {
  if (registered) return;
  registered = true;
  const { TOOLBOX_ITEM } = Blockly.registry.Type;
  for (const category of [PictureCategory, PictureCollapsibleCategory])
    Blockly.registry.register(TOOLBOX_ITEM, category.registrationName, category, true);
}
