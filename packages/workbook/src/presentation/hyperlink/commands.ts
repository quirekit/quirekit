import { Type } from "typebox";
import { defineWorkbookCommand } from "../../commands/definition";
import { workbookCellTextLimit } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { parseWorkbookRange } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { workbookHyperlinkHrefLimit } from "./model";

/** @param range - Command target. @returns Its only cell or a range validation error. */
function linkAnchor(range: WorkbookRange) {
  if (range.startRow !== range.endRow || range.startColumn !== range.endColumn) {
    throw new WorkbookError("invalid-input", "Select one cell for this hyperlink.");
  }
  return { row: range.startRow, column: range.startColumn };
}

/** Commands shared by the workbench and SDK. */
export const workbookHyperlinkCommands = Object.freeze({
  setCellHyperlink: defineWorkbookCommand({
    description: "Add or replace a hyperlink at one cell. Target a web or mailto destination, a worksheet ID and A1 range, or a defined range name by its nameId from document_read. Supply text only when changing the displayed input.",
    target: "range",
    category: "Insert",
    params: Type.Object({
      target: Type.Union([
        Type.Object({ kind: Type.Literal("external"), href: Type.String({ minLength: 1, maxLength: workbookHyperlinkHrefLimit }) }, { additionalProperties: false }),
        Type.Object({ kind: Type.Literal("worksheet"), sheetId: Type.String({ minLength: 1, maxLength: 200 }),
          range: Type.String({ minLength: 2, maxLength: 30 }) }, { additionalProperties: false }),
        Type.Object({ kind: Type.Literal("definedName"), nameId: Type.String({ minLength: 1, maxLength: 255 }) }, { additionalProperties: false })
      ]),
      text: Type.Optional(Type.String({ minLength: 1, maxLength: workbookCellTextLimit })),
      tooltip: Type.Optional(Type.String({ maxLength: workbookCellTextLimit }))
    }, { additionalProperties: false }),
    run({ target, setHyperlink }, params) {
      const { row, column } = linkAnchor(target);
      const destination = params.target.kind === "worksheet"
        ? { kind: "worksheet" as const, range: parseWorkbookRange(params.target.sheetId, params.target.range) } : params.target;
      setHyperlink(row, column, { target: destination, tooltip: params.tooltip }, params.text);
    }
  }),
  removeCellHyperlink: defineWorkbookCommand({
    description: "Remove the authored hyperlink from one cell and keep its displayed input.",
    target: "range",
    category: "Insert",
    params: Type.Object({}, { additionalProperties: false }),
    run({ target, setHyperlink }) {
      const { row, column } = linkAnchor(target);
      setHyperlink(row, column, null);
    }
  })
});
