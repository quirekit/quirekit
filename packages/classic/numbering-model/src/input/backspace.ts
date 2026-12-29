import { Extension, isAtParentEdge, type CommandProps } from "@quirekit/core";
import { normalizeWordParagraphFormatting, resolveWordParagraphFormatting } from "@quirekit/classic-paragraph-model";
import { resolveWordParagraphNumbering } from "../model";
import { resolveWordNumberingMarkers } from "../resolver";
import { defaultWordNumberingParagraphTypes } from "../selection";

/** Options for the numbered-paragraph Backspace shortcut. */
export interface WordNumberingBackspaceOptions {
  /** Paragraph-like node names that carry numbering. */
  readonly types: readonly string[];
}

/** Backspace at the start of a numbered paragraph, ahead of tracked deletion so it takes the number off with tracking on too. */
export const WordNumberingBackspace = Extension.create<WordNumberingBackspaceOptions>({
  name: "wordNumberingBackspace",
  keyboardShortcutPriority: 960,

  addOptions() {
    return { types: defaultWordNumberingParagraphTypes };
  },

  addKeyboardShortcuts() {
    return { Backspace: (context: CommandProps) => handleWordListStartBackspace(context, this.options.types) };
  }
});

/**
 * Takes the number off a numbered paragraph when Backspace is pressed at its start, as Word does.
 *
 * The text stays where it was: the paragraph keeps the start and end indent it
 * had as a list item and loses its first-line indent. A second Backspace then
 * joins the paragraph to the one before it.
 *
 * @param context - Keymap-owned command context.
 * @param paragraphTypes - Paragraph-like node names that carry numbering.
 * @returns Whether Backspace was consumed.
 */
export function handleWordListStartBackspace(
  context: CommandProps,
  paragraphTypes: readonly string[]
): boolean {
  const { selection } = context.tr;
  const { $from } = selection;
  const paragraph = $from.parent;
  if (!selection.empty || !isAtParentEdge($from, "start") || !paragraphTypes.includes(paragraph.type.name)
    || resolveWordParagraphNumbering(paragraph.attrs.wordNumbering) === null) return false;
  const position = $from.before();
  const indentation = resolveWordNumberingMarkers(context.tr.doc).get(position)?.indentation;
  const formatting = resolveWordParagraphFormatting(paragraph.attrs.wordParagraph);
  context.tr.setNodeMarkup(position, undefined, {
    ...paragraph.attrs,
    wordNumbering: null,
    wordParagraph: indentation === undefined ? paragraph.attrs.wordParagraph : normalizeWordParagraphFormatting({
      ...formatting,
      indentation: { start: indentation.start, end: indentation.end, firstLine: { unit: "dxa", value: 0 } }
    })
  });
  context.dispatch?.(context.tr);
  return true;
}
