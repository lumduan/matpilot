/**
 * The box a block's own name is typed into: Blockly's text field, with a note beside it when no
 * name comes of the text, or another one does (./name-note.ts). ./functions.ts uses it for the
 * name of a block of your own and for its inputs.
 *
 * On a computer Blockly types inside the block: the note stands beside the block, Enter on a text
 * that gives no name leaves the box open with the child's own words in it (a tab's name does the
 * same, TabBar.tsx), and going on to something else keeps the old name, as before, and says so. On
 * a phone or a tablet Blockly opens a window of its own (`FieldInput.showEditor_`, `modalInputs`):
 * the note is in that window, under the box, and OK leaves it open.
 *
 * What names are allowed does not change: the field's validator decides, from the same
 * `checkName`. ./name-field.test.ts says what this reads of Blockly, for an upgrade.
 */
import * as Blockly from 'blockly/core';
import type { Box } from './help/place';
import type { NameRules } from './name-check';
import { watchName, type NameNote } from './name-note';
import { inside, placeNote } from './name-place';

const boxOf = (element: Element): Box => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
};

/** The part of the window a workspace's blocks are in, without its toolbox. */
function areaOf(workspace: Blockly.WorkspaceSvg): Box {
  const root = document.documentElement;
  const svg = boxOf(workspace.getParentSvg());
  const metrics = workspace.getMetricsManager();
  const { left, top } = metrics.getAbsoluteMetrics();
  const { width, height } = metrics.getViewMetrics();
  return inside(
    { left: svg.left + left, top: svg.top + top, width, height },
    { left: 0, top: 0, width: root.clientWidth, height: root.clientHeight },
  );
}

export interface FieldNameOptions {
  /** The rules for this field's name now. */
  readonly rules: (field: FieldName) => NameRules;
  /** While typing: the text gave no name, so the block has `name`, the one it began with, again. */
  readonly kept?: (field: FieldName, name: string) => void;
}

export class FieldName extends Blockly.FieldTextInput {
  private readonly options: FieldNameOptions;
  private note: NameNote | null = null;
  /** Escape: the child wants the old name back, and needs no note. */
  private gaveUp = false;

  constructor(
    value: string,
    validator: Blockly.FieldTextInputValidator,
    options: FieldNameOptions,
  ) {
    super(value, validator);
    this.options = options;
  }

  protected override showEditor_(event?: Event, quietInput?: boolean, focus?: boolean): void {
    super.showEditor_(event, quietInput, focus);
    this.gaveUp = false;
    const rules = () => this.options.rules(this);
    const input = this.htmlInput_;
    if (input) {
      this.note = watchName({
        input,
        rules,
        put: (note) => document.body.append(note),
        place: (card) => this.placeCard(card),
      });
      return;
    }
    // Blockly's own window is open: the last one, as it is made and opened at once.
    const windows = document.querySelectorAll<HTMLDialogElement>('dialog.blocklyDialog');
    const dialog = windows[windows.length - 1];
    const box = dialog?.querySelector('input');
    if (!dialog || !box?.form) return;
    const note = watchName({ input: box, rules, put: (each) => box.after(each), hint: true });
    // What is typed takes the old name's place, as it does inside the block.
    box.select();
    box.form.addEventListener('submit', (submit) => {
      const cancels = submit.submitter?.classList.contains('blocklyDialogCancelButton');
      if (cancels || note.check().ok) return;
      submit.preventDefault();
      note.insist();
      box.focus();
    });
    dialog.addEventListener('close', () => note.close());
  }

  /** Puts the note beside the block; `false` when its name is not to be seen. */
  private placeCard(card: HTMLElement): boolean {
    const block = this.getSourceBlock();
    const name = this.getSvgRoot();
    if (!(block instanceof Blockly.BlockSvg) || !name?.isConnected) return false;
    if (name.checkVisibility?.({ visibilityProperty: true }) === false) return false;
    const area = areaOf(block.workspace);
    const box = boxOf(name);
    const seen = inside(box, area);
    const spot = placeNote(
      { width: card.offsetWidth, height: card.offsetHeight },
      box,
      // Its own shape, without the blocks joined under it.
      boxOf(block.pathObject.svgPath),
      area,
    );
    card.style.left = `${Math.round(spot.left)}px`;
    card.style.top = `${Math.round(spot.top)}px`;
    card.dataset.side = spot.side;
    return seen.width > 0 && seen.height > 0;
  }

  /** The block moved, or grew with the name: the note goes along. */
  protected override resizeEditor_(): void {
    super.resizeEditor_();
    void Blockly.renderManagement.finishQueuedRenders().then(() => this.note?.place());
  }

  protected override onHtmlInputKeyDown_(event: KeyboardEvent): void {
    if (event.key === 'Enter' && this.note && !this.note.check().ok) {
      event.preventDefault();
      event.stopPropagation();
      this.note.insist();
      return;
    }
    if (event.key === 'Escape') this.gaveUp = true;
    super.onHtmlInputKeyDown_(event);
  }

  protected override doValueInvalid_(value: unknown, fireChangeEvent?: boolean): void {
    super.doValueInvalid_(value, fireChangeEvent);
    if (this.isBeingEdited_) this.options.kept?.(this, String(this.value_));
  }

  protected override widgetDispose_(): void {
    const { note } = this;
    const typed = this.htmlInput_?.value.trim() ?? '';
    this.note = null;
    super.widgetDispose_();
    const block = this.getSourceBlock();
    if (typed === '' || this.gaveUp || !block || block.isDeadOrDying()) note?.close();
    else note?.leave(note.check().ok ? null : String(this.getValue()));
  }
}
