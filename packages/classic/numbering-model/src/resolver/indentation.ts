import {
  resolveWordParagraphFormatting,
  type WordParagraphIndentation
} from "@quirekit/classic-paragraph-model";
import {
  resolveWordNamedParagraphStyle,
  type WordParagraphStyleRegistry
} from "@quirekit/classic-styles-model";
import { mergeIndentation } from "@quirekit/numbering";
import type { Node as ProseMirrorNode } from "@quirekit/pm";

/**
 * Resolves style, numbering-level, and direct paragraph indentation.
 *
 * Each field follows Word's compiled paragraph order: named style first,
 * numbering level second, and direct paragraph formatting last. When the
 * numbering is inherited from a style, the level applies at that style, so the
 * declaring style and its descendants still outrank the level. A null field
 * inherits while an explicit zero remains authoritative.
 *
 * @param levelIndentation - Indentation inherited from the numbering level.
 * @param paragraph - Paragraph-like node carrying direct `wordParagraph` attrs.
 * @param styleRegistry - Valid document named paragraph style registry.
 * @param sourceStyleId - Style that declared inherited numbering, or null for direct numbering.
 * @returns Complete effective indentation for layout and ruler projection.
 */
export function resolveEffectiveWordListIndentation(
  levelIndentation: WordParagraphIndentation,
  paragraph: ProseMirrorNode,
  styleRegistry: WordParagraphStyleRegistry,
  sourceStyleId: string | null = null
): WordParagraphIndentation {
  const directFormatting = resolveWordParagraphFormatting(
    paragraph.attrs.wordParagraph
  );
  const resolved = resolveWordNamedParagraphStyle(
    styleRegistry,
    directFormatting.styleId
  );
  // Indentation the styles set from the numbering's own style down to the paragraph's, closest first.
  const chain = resolved.inheritanceChain;
  const overLevel = sourceStyleId === null
    ? []
    : chain.slice(Math.max(0, chain.indexOf(sourceStyleId))).reverse()
      .flatMap(styleId => styleRegistry.styles[styleId]?.paragraph.indentation ?? []);
  return mergeIndentation([directFormatting.indentation, ...overLevel, levelIndentation, resolved.paragraph.indentation]);
}
