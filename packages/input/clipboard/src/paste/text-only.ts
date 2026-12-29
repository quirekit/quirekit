import { Fragment, Slice, type Node as PMNode, type Schema } from "@quirekit/pm";

/**
 * The text of pasted content, one paragraph per textblock, for a paste the document refused as copied.
 *
 * @param slice - Content as copied.
 * @param schema - Receiving schema.
 * @param marks - Whether text keeps its marks.
 * @returns Paragraphs of the text, or null when there is no text or no paragraph type.
 */
export function textOnlySlice(slice: Slice, schema: Schema, marks: boolean): Slice | null {
  const paragraph = schema.topNodeType.contentMatch.defaultType?.isTextblock === true
    ? schema.topNodeType.contentMatch.defaultType : schema.nodes.paragraph;
  if (paragraph === undefined) return null;
  const blocks: PMNode[] = [];
  /** @param node - Textblock of the copy. */
  function add(node: PMNode): void {
    const text: PMNode[] = [];
    node.forEach(child => {
      if (!child.isText || child.text === undefined) return;
      const kept = marks ? child.marks.filter(mark => paragraph!.allowsMarkType(mark.type)) : [];
      text.push(schema.text(child.text, kept));
    });
    blocks.push(paragraph!.create(null, text));
  }
  slice.content.descendants(node => {
    if (!node.isTextblock) return true;
    add(node);
    return false;
  });
  if (!blocks.some(block => block.textContent.length > 0)) return null;
  const open = blocks.length > 0 ? 1 : 0;
  return new Slice(Fragment.from(blocks), Math.min(open, slice.openStart), Math.min(open, slice.openEnd));
}
