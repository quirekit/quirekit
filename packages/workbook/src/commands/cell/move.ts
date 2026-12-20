import { Type } from "typebox";
import { parseWorkbookRange } from "../../model/range";
import { defineWorkbookCommand } from "../definition";

/** One reversible move of authored worksheet contents and their explicit A1 references. */
export const moveCells = defineWorkbookCommand({
  description: "Moves a contiguous worksheet block into a same-size rectangle in this workbook. The source cells are cleared, destination contents are replaced, and explicit A1 references wholly inside the moved block follow the cells. Fully selected comments and notes move with the cells, including replies. Partially selected discussions stay in place. The move fails if discussions would overwrite one another.",
  target: "range", category: "Cells", risk: "policy",
  params: Type.Object({
    sourceSheetId: Type.String({ minLength: 1, maxLength: 255 }),
    source: Type.String({ minLength: 2, maxLength: 24, description: "The original A1 rectangle without a sheet qualifier." })
  }, { additionalProperties: false }),
  run({ moveCells }, { sourceSheetId, source }) { moveCells(parseWorkbookRange(sourceSheetId, source)); }
});
