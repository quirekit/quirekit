import { Type } from "typebox";
import { workbookCellTextLimit } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { replaceWorkbookTextSpans } from "../../model/text-replacement";
import { defineWorkbookCommand } from "../definition";

/** Applies reviewed substitutions to authored text without changing other characters or their formatting. */
export const replaceCellText = defineWorkbookCommand({
  description: "Corrects exact substrings of one literal text cell. Read its original input first. For each replacement supply the zero-based UTF-16 start, the exact before substring, and the literal after text. All offsets are in the original cell. Unchanged text and its font remain in place.",
  category: "Cells", target: "range",
  params: Type.Object({
    replacements: Type.Array(Type.Object({
      start: Type.Integer({ minimum: 0, maximum: workbookCellTextLimit - 1 }),
      before: Type.String({ minLength: 1, maxLength: workbookCellTextLimit }),
      after: Type.String({ maxLength: workbookCellTextLimit })
    }, { additionalProperties: false }), { minItems: 1, maxItems: 1_024 })
  }, { additionalProperties: false }),
  run({ target, get, set }, { replacements }) {
    const { startRow, startColumn } = target;
    if (target.endRow !== startRow || target.endColumn !== startColumn) throw new WorkbookError("invalid-input", "Choose one literal text cell.");
    const input = get(startRow, startColumn);
    if (input?.kind !== "value" || typeof input.value !== "string") throw new WorkbookError("invalid-input", "Choose a literal text cell.");
    set(startRow, startColumn, replaceWorkbookTextSpans({ ...input, value: input.value }, replacements));
  }
});
