import type { CommandSpec } from "@quirekit/core";
import type { Mark, Node as ProseMirrorNode, Schema } from "@quirekit/pm";
import { TextSelection } from "@quirekit/pm";
import {
  createWordParagraphDropCapFrame,
  isWordParagraphDropCap,
  measureWordParagraphDropCap,
  normalizeWordParagraphFormatting,
  resolveWordParagraphFormatting,
  type WordParagraphDropCapSettings
} from "../model";
import type { WordParagraphFormatting } from "../types";

/** Options of the drop cap command. */
export interface SetWordParagraphDropCapOptions extends WordParagraphDropCapSettings {
  /** Height of one line of the paragraph's text in points; absent keeps an existing drop cap's, or assumes 10.5 pt text. */
  readonly lineHeightPoints?: number | undefined;
}

/** Line height of 10.5 pt body text in a single-spaced paragraph. */
const fallbackLineHeightPoints = 13.5;

/**
 * Creates the drop cap command, which works like Word's: the first letter of the caret's paragraph moves into a frame
 * paragraph before it, sized to span the chosen lines; changing the settings updates that frame; `none` merges the
 * letter back into its paragraph.
 *
 * @param paragraphNodeNames - Paragraph-like textblock node names.
 * @returns Command spec.
 */
export function createSetWordParagraphDropCapCommand(paragraphNodeNames: readonly string[]): CommandSpec {
  return (value) => ({ state, tr, dispatch }) => {
    const options = value as SetWordParagraphDropCapOptions;
    if (!["none", "drop", "margin"].includes(options?.position) || !(options.lines >= 1 && options.lines <= 10)) return false;
    const $from = state.selection.$from;
    // Word offers drop caps only for paragraphs directly in the main text flow.
    if ($from.depth < 1 || !paragraphNodeNames.includes($from.parent.type.name)
      || [...Array($from.depth).keys()].some(depth => depth > 0 && $from.node(depth).type.spec.tableRole !== undefined)) return false;
    const container = $from.node($from.depth - 1), index = $from.index($from.depth - 1);
    const offset = $from.start($from.depth - 1);
    const at = (i: number) => offset + Array.from({ length: i }, (_, k) => container.child(k).nodeSize).reduce((a, b) => a + b, 0);
    const current = container.child(index), previous = index > 0 ? container.child(index - 1) : null;
    const capIndex = isDropCap(current) ? index : previous !== null && isDropCap(previous) ? index - 1 : -1;
    const { fontSizePoints, lineTwips } = measureWordParagraphDropCap(options.lines,
      options.lineHeightPoints ?? (capIndex < 0 ? undefined : spannedLineHeight(container.child(capIndex))) ?? fallbackLineHeightPoints);

    if (options.position === "none") {
      if (capIndex < 0) return false;
      const cap = container.child(capIndex), next = capIndex + 1 < container.childCount ? container.child(capIndex + 1) : null;
      if (next === null || !paragraphNodeNames.includes(next.type.name)) {
        tr.setNodeMarkup(at(capIndex), undefined, { ...cap.attrs, wordParagraph: normalizeWordParagraphFormatting({ ...formattingOf(cap), frame: null }) });
      } else {
        // The letter returns with the formatting of the text it rejoins.
        const marks = next.firstChild?.marks ?? [];
        const letters = cap.textContent;
        tr.insert(at(capIndex + 1) + 1, state.schema.text(letters, marks));
        tr.delete(at(capIndex), at(capIndex) + cap.nodeSize);
        tr.setSelection(TextSelection.create(tr.doc, at(capIndex) + 1));
      }
      dispatch?.(tr.scrollIntoView());
      return true;
    }

    const frame = createWordParagraphDropCapFrame(options);
    if (capIndex >= 0) {
      const cap = container.child(capIndex), position = at(capIndex);
      const formatting = formattingOf(cap);
      tr.setNodeMarkup(position, undefined, { ...cap.attrs, wordParagraph: normalizeWordParagraphFormatting(withDropCapLayout(formatting, frame, lineTwips)) });
      restyleLetters(tr, state.schema, position, cap, fontSizePoints, options.fontFamily);
      dispatch?.(tr);
      return true;
    }

    const first = current.firstChild;
    if (first === null || !first.isText || first.text === undefined) return false;
    const letter = Array.from(first.text)[0]!;
    const position = at(index);
    const formatting = formattingOf(current);
    const cap = current.type.create({ wordParagraph: normalizeWordParagraphFormatting(withDropCapLayout(formatting, frame, lineTwips)) },
      state.schema.text(letter, letterMarks(state.schema, first.marks, fontSizePoints, options.fontFamily)));
    if (cap === null) return false;
    tr.delete(position + 1, position + 1 + letter.length);
    tr.insert(position, cap);
    tr.setSelection(TextSelection.create(tr.doc, position + cap.nodeSize + 1));
    dispatch?.(tr.scrollIntoView());
    return true;
  };
}

/** @param node - Paragraph node. @returns Its direct formatting. */
function formattingOf(node: ProseMirrorNode): WordParagraphFormatting {
  return resolveWordParagraphFormatting(node.attrs.wordParagraph);
}

/** @param cap - Existing drop cap paragraph. @returns Height of one line it spans, from its exact height, in points. */
function spannedLineHeight(cap: ProseMirrorNode): number | undefined {
  const formatting = formattingOf(cap), line = formatting.spacing?.line, lines = formatting.frame?.lines;
  return line?.rule === "exact" && lines !== undefined && lines > 0 ? line.value / 20 / lines : undefined;
}

/** @param node - Candidate block. @returns Whether it is a drop cap paragraph. */
function isDropCap(node: ProseMirrorNode): boolean {
  return node.isTextblock && isWordParagraphDropCap(formattingOf(node));
}

/**
 * @param formatting - The paragraph's formatting, kept for the frame paragraph as Word does.
 * @param frame - Drop cap frame.
 * @param lineTwips - Exact line height spanning the dropped lines.
 * @returns Formatting of the drop cap paragraph: no space after, exactly the spanned height.
 */
function withDropCapLayout(formatting: WordParagraphFormatting, frame: WordParagraphFormatting["frame"], lineTwips: number): WordParagraphFormatting {
  const spacing = formatting.spacing ?? { before: null, beforeLines: null, beforeAutoSpacing: null };
  return { ...formatting, frame, spacing: { ...spacing,
    after: { unit: "dxa", value: 0 }, afterLines: null, afterAutoSpacing: false, line: { rule: "exact", value: lineTwips } } };
}

/**
 * @param schema - Document schema.
 * @param marks - Marks of the letter in its paragraph.
 * @param fontSizePoints - Letter size.
 * @param fontFamily - Chosen font, or null to keep the letter's.
 * @returns The letter's marks with its drop cap size and font.
 */
function letterMarks(schema: Schema, marks: readonly Mark[], fontSizePoints: number, fontFamily: string | null): readonly Mark[] {
  const textStyle = schema.marks.textStyle;
  if (textStyle === undefined) return marks;
  const current = marks.find(mark => mark.type === textStyle)?.attrs ?? {};
  const font = fontFamily === null ? {} : { fontFamily, fontFamilyLatin: fontFamily, fontFamilyEastAsia: fontFamily };
  return textStyle.create({ ...current, ...font, fontSize: `${fontSizePoints}pt` }).addToSet(marks.filter(mark => mark.type !== textStyle));
}

/**
 * Resizes every letter of an existing drop cap paragraph.
 *
 * @param tr - Transaction.
 * @param schema - Document schema.
 * @param position - Position before the drop cap paragraph.
 * @param cap - Drop cap paragraph.
 * @param fontSizePoints - Letter size.
 * @param fontFamily - Chosen font, or null to keep each letter's.
 */
function restyleLetters(tr: import("@quirekit/pm").Transaction, schema: Schema, position: number, cap: ProseMirrorNode,
  fontSizePoints: number, fontFamily: string | null): void {
  cap.forEach((child, offset) => {
    if (!child.isText) return;
    const from = position + 1 + offset;
    const marks = letterMarks(schema, child.marks, fontSizePoints, fontFamily);
    tr.removeMark(from, from + child.nodeSize, schema.marks.textStyle);
    for (const mark of marks) tr.addMark(from, from + child.nodeSize, mark);
  });
}
