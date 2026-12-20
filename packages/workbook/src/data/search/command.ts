import { Type } from "typebox";
import { defineWorkbookCommand } from "../../commands/definition";
import { workbookCellTextLimit } from "../../model/cell";
import { workbookTransactionCellLimit } from "../../model/range";
import { workbookSearchQueryLimit } from "./pattern";

/** Replaces authored text through the regular history, validation and approval lane. */
export const replaceMatchingCells = defineWorkbookCommand({
  description: "Replace occurrences in authored cell text and formula expressions inside the range. Number and Boolean inputs use their unformatted text. String inputs stay literal. The empty replacement deletes the matched text. This operation can update multiple cells at once.",
  target: "range", category: "Find and replace", risk: "policy",
  params: Type.Object({
    query: Type.String({ minLength: 1, maxLength: workbookSearchQueryLimit }),
    replacement: Type.String({ maxLength: workbookCellTextLimit }),
    onlyCells: Type.Optional(Type.Array(Type.String({ minLength: 2, maxLength: 10 }), {
      minItems: 1, maxItems: workbookTransactionCellLimit,
      description: "Restrict replacement to distinct A1 cells inside the target. Omit when using a visible selection reference."
    })),
    wholeCell: Type.Optional(Type.Boolean()),
    matchCase: Type.Optional(Type.Boolean()),
    matchWidth: Type.Optional(Type.Boolean()),
    wildcards: Type.Optional(Type.Boolean({ description: "Use * for zero or more characters, ? for one, and ~ to escape a wildcard." }))
  }, { additionalProperties: false }),
  run(context, options) { context.replaceMatchingCells(options); }
});
