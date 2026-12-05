import { Type } from "typebox";
import { workbookCellTextLimit } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { replaceWorkbookTextSpans } from "../../model/text-replacement";
import type { WorkbookTextReplacement } from "../../model/types";
import { defineWorkbookCommand } from "../definition";

const graphemes = new Intl.Segmenter("und", { granularity: "grapheme" });
const tokenCharacter = /[\p{Script=Latin}\p{Number}\p{Mark}_.:/\\@#+%?&=-]/u;
const standaloneToken = /^[\p{Script=Latin}\p{Number}\p{Mark}_.:/\\@#+%?&=-]+$/u;

/** @param text - Original cell text. @param after - Exact phrase before the break.
 * @param occurrence - One-based match when the phrase repeats. @returns The offset after the matched phrase. */
function breakOffset(text: string, after: string, occurrence?: number): number {
  let start = text.indexOf(after);
  if (occurrence === undefined && start >= 0 && text.indexOf(after, start + 1) >= 0) {
    throw new WorkbookError("invalid-input", "This phrase repeats. Specify its one-based occurrence or use a longer exact phrase.");
  }
  for (let match = 1; start >= 0 && match < (occurrence ?? 1); match++) start = text.indexOf(after, start + 1);
  if (start < 0) throw new WorkbookError("invalid-input", "The break phrase was not found. Use an exact phrase from the original cell text.");
  return start + after.length;
}

/** Inserts checked line breaks while retaining every original character and its font. */
export const insertCellLineBreaks = defineWorkbookCommand({
  description: "Inserts line breaks in one literal prose cell and enables text wrapping. For each break provide an exact original phrase ending where the new line should start. If it repeats, give its one-based occurrence. Existing characters and line breaks remain. Do not target formulas, identifiers, hidden cells or native table headers and totals.",
  category: "Cells", target: "range",
  params: Type.Object({
    breaks: Type.Array(Type.Object({
      after: Type.String({ minLength: 1, maxLength: 256, description: "Exact text ending immediately before the new line." }),
      occurrence: Type.Optional(Type.Integer({ minimum: 1, maximum: workbookCellTextLimit }))
    }, { additionalProperties: false }), { minItems: 1, maxItems: 128 })
  }, { additionalProperties: false, examples: [{ breaks: [{ after: "交付说明：" }] }] }),
  /** @param context - Canonical cell operations. @param options - Exact phrases and optional occurrence numbers. */
  run({ target, get, set, format }, { breaks }) {
    const { startRow: row, startColumn: column } = target;
    if (target.endRow !== row || target.endColumn !== column) throw new WorkbookError("invalid-input", "Choose one literal text cell per operation.");
    const input = get(row, column);
    if (input?.kind !== "value" || typeof input.value !== "string" || standaloneToken.test(input.value.trim()) || input.value.startsWith("=")) {
      throw new WorkbookError("invalid-input", "Choose a cell containing prose. Keep formulas and standalone identifiers intact.");
    }
    const { value } = input;
    const positions = graphemes.segment(value);
    const offsets = new Set<number>();
    const edits: WorkbookTextReplacement[] = [];
    // Validate all cuts in the original string before mapping any content or rich-text span.
    for (const { after, occurrence } of breaks) {
      const start = breakOffset(value, after, occurrence);
      const previous = value[start - 1]!, next = value[start];
      if (!next || positions.containing(start)?.index !== start || /[\r\n]/u.test(previous + next)
        || tokenCharacter.test(previous) && tokenCharacter.test(next) || offsets.has(start)) {
        throw new WorkbookError("invalid-input", "Choose different break positions between characters and outside words, identifiers and existing line breaks.");
      }
      offsets.add(start);
      // Replacing the following code point with itself plus LF preserves that point's font.
      const before = String.fromCodePoint(value.codePointAt(start)!);
      edits.push({ start, before, after: "\n" + before });
    }
    set(row, column, replaceWorkbookTextSpans({ ...input, value }, edits));
    format(row, column, { wrap: true, shrinkToFit: false });
  }
});
