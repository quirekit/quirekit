import { Type } from "typebox";
import { defineWorkbookCommand } from "../../commands/definition";

/** Author a frequency report with ordinary values and a native chart on a fresh worksheet. */
export const createDuplicateFrequencyReport = defineWorkbookCommand({
  description: "Create a new worksheet with each repeated typed value and its occurrence count, optionally with a native column chart. Text matching ignores case and skips blank cells. Preview with duplicateFrequencies.",
  target: "range", category: "Data cleanup", requires: ["worksheet-edit"], risk: "policy",
  params: Type.Object({
    headers: Type.Optional(Type.Boolean({ description: "Exclude the first selected row from comparison." })),
    chart: Type.Optional(Type.Boolean({ description: "Include a column chart of the 1000 highest-count groups. Defaults to true." })),
    name: Type.Optional(Type.String({ minLength: 1, maxLength: 31 })),
    sheetId: Type.Optional(Type.String({ minLength: 1, maxLength: 128, description: "Optional fresh worksheet ID." })),
    labels: Type.Optional(Type.Tuple([Type.String({ minLength: 1, maxLength: 128 }), Type.String({ minLength: 1, maxLength: 128 })]))
  }, { additionalProperties: false }),
  run({ writeDuplicateReport }, options) { writeDuplicateReport(options); }
});
