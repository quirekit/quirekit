import type { CommandProps } from "@quirekit/core";
import { TextSelection, canSplit } from "@quirekit/pm";
import { normalizeWordParagraphFormatting, resolveWordParagraphFormatting } from "@quirekit/classic-paragraph-model";
import { resolveWordParagraphStyleRegistry } from "../model";

/**
 * Starts the paragraph after Enter at the end of a styled paragraph in the style's next style, as Word's `w:next` does.
 *
 * Only a caret at the very end applies the next style; a split inside the
 * paragraph keeps the style on both halves. Direct paragraph formatting is kept,
 * except an outline level that belonged to the previous style's role.
 *
 * @param context - Keymap-owned command context.
 * @param types - Paragraph-like node names that take named styles.
 * @returns Whether Enter was consumed.
 */
export function splitWordParagraphIntoNextStyle(
  context: CommandProps,
  types: readonly string[]
): boolean {
  const { selection } = context.tr;
  if (!(selection instanceof TextSelection) || !selection.empty) return false;
  const { $from } = selection;
  const paragraph = $from.parent;
  if (!types.includes(paragraph.type.name) || $from.parentOffset !== paragraph.content.size) return false;
  const registry = resolveWordParagraphStyleRegistry(context.tr.doc.attrs.wordStyleRegistry);
  const formatting = resolveWordParagraphFormatting(paragraph.attrs.wordParagraph);
  const styleId = formatting.styleId ?? registry.defaultParagraphStyleId;
  const next = registry.styles[styleId]?.next ?? null;
  if (next === null || next === styleId || registry.styles[next] === undefined) return false;
  const attrs = {
    ...paragraph.attrs,
    wordParagraph: normalizeWordParagraphFormatting({
      ...formatting,
      styleId: next === registry.defaultParagraphStyleId ? null : next,
      outlineLevel: null
    })
  };
  const splitTypes = [{ type: paragraph.type, attrs }];
  if (!canSplit(context.tr.doc, $from.pos, 1, splitTypes)) return false;
  context.tr.split($from.pos, 1, splitTypes);
  const marks = context.state.storedMarks ?? ($from.parentOffset ? $from.marks() : null);
  if (marks) {
    context.tr.ensureMarks(marks.filter(mark => context.editor.extensionManager.splittableMarks.includes(mark.type.name)));
  }
  context.dispatch?.(context.tr.scrollIntoView());
  return true;
}
