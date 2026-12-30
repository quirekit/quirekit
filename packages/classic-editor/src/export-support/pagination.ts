import type { QuireEditor } from "@quirekit/core";
import type { Node as ProseMirrorNode } from "@quirekit/pm";
import { resolveQuireDocumentProfile, type QuireParagraphFormatting } from "@quirekit/view-engine";
import type { ClassicEditorParagraphFormatting } from "./types";

/**
 * Creates a reader of each body paragraph's effective pagination policy, styles included, as the canvas layout resolves
 * it, so a fixed-layout adapter can record why a paragraph starts a page or stays with the next one.
 *
 * @param editor - Editor whose document and profile are read once.
 * @returns Pagination policy of a body paragraph node.
 */
export function createClassicEditorParagraphPaginationReader(
  editor: QuireEditor
): (node: ProseMirrorNode) => QuireParagraphFormatting["pagination"] {
  const read = createClassicEditorParagraphFormattingReader(editor);
  return node => read(node).pagination;
}

/**
 * Reads the same effective policies the export layout uses, with one document-level style context per snapshot.
 * @param editor - Canonical editor supplying the document and registered profile.
 * @returns A paragraph reader with CSS-pixel line spacing and format-neutral typography.
 */
export function createClassicEditorParagraphFormattingReader(editor: QuireEditor): (node: ProseMirrorNode) => ClassicEditorParagraphFormatting {
  const { paragraphModel } = resolveQuireDocumentProfile(editor.extensionManager);
  const context = paragraphModel.styleContext(editor.state.doc);
  const cache = new WeakMap<ProseMirrorNode, ClassicEditorParagraphFormatting>();
  return (node) => {
    const hit = cache.get(node);
    if (hit) return hit;
    const { pagination, lineSpacing, snapToGrid, avoidPunctuationBreaks, autoSpacing, tabs, alignment, lineFit, frame } = paragraphModel.resolveParagraph(node, context, undefined);
    const value = { pagination, lineSpacing, snapToGrid, avoidPunctuationBreaks, autoSpacing, tabs, alignment, lineFit, frame };
    cache.set(node, value);
    return value;
  };
}
