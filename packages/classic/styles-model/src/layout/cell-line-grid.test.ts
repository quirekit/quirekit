import { describe, expect, it } from 'vitest';
import { Schema } from '@quirekit/pm';
import { createWordStylesParagraphModelSemantics } from './paragraph-model';

const schema = new Schema({ nodes: {
  doc: { content: 'paragraph+', attrs: { wordSettings: { default: null }, wordParagraphCompatibility: { default: null } } },
  paragraph: { content: 'text*', attrs: { wordParagraph: { default: null } } }, text: {} } });
const model = createWordStylesParagraphModelSemantics();
const paragraph = schema.node('paragraph', { wordParagraph: {} }, schema.text('cell'));

/** @param compatibility - Document paragraph compatibility. @returns Style context of a Word document. */
function context(compatibility: unknown) {
  return model.styleContext(schema.node('doc', { wordSettings: {}, wordParagraphCompatibility: compatibility }, [paragraph]));
}

describe('table-cell line grid', () => {
  it('keeps table-cell paragraphs off the section line grid by default', () => {
    const formatting = model.resolveParagraph(paragraph, context(null), undefined, true);
    expect(formatting.snapToGrid).toBe(false);
    expect(model.resolveParagraph(paragraph, context(null), undefined, false).snapToGrid).not.toBe(false);
  });

  it('lets table-cell paragraphs follow the grid under adjustLineHeightInTable', () => {
    const adjusted = context({ adjustLineHeightInTable: true, compatibilityMode: 11 });
    expect(adjusted.signature).not.toBe(context(null).signature);
    expect(model.resolveParagraph(paragraph, adjusted, undefined, true).snapToGrid).not.toBe(false);
  });

  it('keeps current-mode documents off the grid even when they carry the flag', () => {
    const current = context({ adjustLineHeightInTable: true, compatibilityMode: 15 });
    expect(model.resolveParagraph(paragraph, current, undefined, true).snapToGrid).toBe(false);
  });
});
