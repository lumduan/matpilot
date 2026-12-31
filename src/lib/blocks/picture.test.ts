import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { FUNCTION_BLOCKS } from './functions';
import { isOwnPicture, xmlText } from './picture';
import { loadWorkspace, registerBlocks } from './register';

const PAGE = 'https://matpilot.org/blocks';
/** What a browser reads as another site, though each begins as a file of this one does. */
const ELSEWHERE = ['/\\elsewhere.example/a.png', '//elsewhere.example/a.png'];

describe('a picture on a block', () => {
  it('is a file of this site, or a drawing written out in its address', () => {
    for (const href of [
      '/parts/hub.webp',
      'https://matpilot.org/parts/hub.webp',
      'data:image/svg+xml,%3Csvg%3E%3C/svg%3E',
    ]) {
      expect(isOwnPicture(href, PAGE), href).toBe(true);
    }
  });

  it('is never one from another site, however its address is written', () => {
    for (const href of [
      ...ELSEWHERE,
      '\\\\elsewhere.example/a.png',
      '/\t/elsewhere.example/a.png',
      ' //elsewhere.example/a.png',
      'https://elsewhere.example/a.png',
      'https://matpilot.org.elsewhere.example/a.png',
      'https://matpilot.org@elsewhere.example/a.png',
      'http://matpilot.org/a.png',
      'https://matpilot.org:8443/a.png',
      'blob:https://matpilot.org/a',
      'data:text/html,a',
      'javascript:a',
      'https://',
    ]) {
      expect(isOwnPicture(href, PAGE), href).toBe(false);
    }
  });
});

describe('a saved program that names a picture from another site', () => {
  beforeAll(() => registerBlocks());

  /**
   * The addresses of the pictures on a block opened with this address in the field of this name, and
   * whether the address is in the workspace saved again, which a picture of the program is made from.
   */
  function opened(type: string, name: string, href: string) {
    const workspace = new Blockly.Workspace();
    // Blockly says so when a program names a field that the block does not have.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      loadWorkspace(workspace, { blocks: { blocks: [{ type, fields: { [name]: href } }] } });
      const [block] = workspace.getBlocksByType(type, false);
      const pictures = block!.inputList
        .flatMap((input) => input.fieldRow)
        .filter((field) => field instanceof Blockly.FieldImage)
        .map((field) => String(field.getValue()));
      const saved = JSON.stringify(Blockly.serialization.workspaces.save(workspace));
      return { pictures, savedToo: saved.includes('elsewhere') };
    } finally {
      warn.mockRestore();
      workspace.dispose();
    }
  }

  it.each(ELSEWHERE)('has none of it on a function’s own picture: %s', (href) => {
    for (const type of [FUNCTION_BLOCKS.define, FUNCTION_BLOCKS.call]) {
      const { pictures } = opened(type, 'ICON', href);
      expect(pictures.length).toBeGreaterThan(0);
      expect(pictures).not.toContain(href);
    }
  });

  it.each(ELSEWHERE)('gets it into ⊕ on the page, and no further: %s', (href) => {
    const { pictures, savedToo } = opened(FUNCTION_BLOCKS.define, 'ADD', href);
    expect(pictures).toContain(href);
    expect(savedToo).toBe(false);
    expect(pictures.filter((each) => isOwnPicture(each, PAGE))).not.toContain(href);
  });
});

it('writes a text so that it is only a text', () => {
  expect(xmlText('</text><image href="//a"/>&\u0007')).toBe(
    '&lt;/text&gt;&lt;image href=&quot;//a&quot;/&gt;&amp;\u{FFFD}',
  );
});
