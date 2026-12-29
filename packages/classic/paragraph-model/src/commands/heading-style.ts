import { InputRule } from "@quirekit/core";
import type { Node as ProseMirrorNode } from "@quirekit/pm";
import { defaultWordHeadingStyleId, defaultWordParagraphFormatting, type WordHeadingLevel } from "../model";
import type { WordHeadingOptions } from "../word-heading";

/**
 * Resolves the paragraph style a heading level applies in one document.
 *
 * @param options - Resolved Word heading options.
 * @param level - Requested heading level.
 * @param doc - Document whose style sheet may name the level differently.
 * @returns Paragraph style identifier for the level.
 */
export function resolveWordHeadingPresetStyleId(
  options: WordHeadingOptions,
  level: WordHeadingLevel,
  doc: ProseMirrorNode
): string {
  return options.resolveStyleId?.(doc, level) ?? options.styles[level] ?? defaultWordHeadingStyleId(level);
}

/**
 * Creates the `# ` to `######### ` input rules that turn a paragraph into a heading.
 *
 * @param options - Resolved Word heading options.
 * @returns One rule per enabled level, reading the style from the edited document.
 */
export function createWordHeadingInputRules(options: WordHeadingOptions): InputRule[] {
  return options.levels.map(level => new InputRule({
    find: new RegExp(`^(#{${level}})\\s$`),
    handler: ({ state, range }) => {
      const type = state.schema.nodes[options.paragraphType];
      const $start = state.doc.resolve(range.from);
      if (type === undefined || !$start.node(-1).canReplaceWith($start.index(-1), $start.indexAfter(-1), type)) return null;
      state.tr.delete(range.from, range.to).setBlockType(range.from, range.from, type, {
        wordParagraph: {
          ...defaultWordParagraphFormatting,
          styleId: resolveWordHeadingPresetStyleId(options, level, state.doc),
          outlineLevel: level - 1
        }
      });
      return undefined;
    }
  }));
}
