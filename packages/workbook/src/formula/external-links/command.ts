import { Type } from "typebox";
import { defineWorkbookWholeCommand } from "../../commands/definition";
import { workbookSpreadsheetErrorCodes } from "../../model/cell";
import { workbookColumns, workbookRows } from "../../model/range";
import { workbookExternalCacheCells, workbookExternalLinkLimit, workbookExternalSheetLimit } from "./cache";

const cachedCell = Type.Object({
  row: Type.Integer({ minimum: 0, maximum: workbookRows - 1 }),
  column: Type.Integer({ minimum: 0, maximum: workbookColumns - 1 }),
  result: Type.Union([
    Type.Object({ status: Type.Literal("value"), value: Type.Union([Type.String({ maxLength: 32_767 }), Type.Number(), Type.Boolean(), Type.Null()]) }, { additionalProperties: false }),
    Type.Object({ status: Type.Literal("error"), code: Type.Enum(workbookSpreadsheetErrorCodes) }, { additionalProperties: false })
  ])
}, { additionalProperties: false });

/** Commits values already reviewed after an explicit host file selection. */
export const setExternalWorkbookLink = defineWorkbookWholeCommand({
  target: "workbook", category: "Formulas", risk: "policy", hostOnly: true, requires: ["calculation"],
  description: "Install the external workbook values explicitly selected by the editor host.",
  params: Type.Object({
    kind: Type.Union([Type.Literal("add"), Type.Literal("refresh"), Type.Literal("replace")]),
    slot: Type.Integer({ minimum: 1, maximum: workbookExternalLinkLimit }),
    name: Type.String({ minLength: 1, maxLength: 255 }),
    sheets: Type.Array(Type.Object({ name: Type.String({ minLength: 1, maxLength: 31 }),
      cells: Type.Array(cachedCell, { maxItems: workbookExternalCacheCells }) }, { additionalProperties: false }),
    { minItems: 1, maxItems: workbookExternalSheetLimit })
  }, { additionalProperties: false }),
  /** @param context - Draft source authority. @param params - Reviewed local source edit. */
  run(context, params) { context.setExternalWorkbookLink(params); }
});
