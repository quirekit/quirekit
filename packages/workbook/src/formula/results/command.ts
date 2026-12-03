import { Type } from "typebox";
import { defineWorkbookWholeCommand } from "../../commands/definition";

/** Recalculates the whole workbook or one explicitly selected worksheet. */
export const recalculate = defineWorkbookWholeCommand({
  target: "workbook", category: "Formulas", requires: ["recalculation"],
  description: "Recalculate the workbook or a single worksheet. For a named worksheet, first read the directory with document_read {} and copy its sheetId into params. Omit sheetId only when the request covers the entire workbook. Use recalculate as the only command in the request.",
  params: Type.Object({
    sheetId: Type.Optional(Type.String({ minLength: 1, maxLength: 255, description: "Worksheet ID from document_read. Omit to calculate the entire workbook." }))
  }, { additionalProperties: false, examples: [{ sheetId: "worksheet-id" }, {}] }),
  /** @param context - Current workbook draft. @param options - Requested calculation scope. */
  run(context, options) { context.recalculate(options.sheetId); }
});
