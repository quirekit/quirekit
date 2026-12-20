import { Type } from "typebox";
import { WorkbookError } from "../model/error";
import { supportsWorkbookIndent } from "../presentation/alignment/indent";
import { workbookBorderSides, workbookCellBorderSchema, workbookCellFormatSchema } from "../presentation/format";
import type { WorkbookCellFormat } from "../presentation/types";
import { defineWorkbookCommand } from "./definition";

/** @param patch - Validated direct format, applied to a rectangle or a disjoint selection. */
export function checkWorkbookFormatAlignment(patch: WorkbookCellFormat): void {
  if (patch.indent && patch.horizontal !== undefined && !supportsWorkbookIndent(patch.horizontal)) {
    throw new WorkbookError("invalid-input", "Use left, right, or distributed alignment with positive indentation.");
  }
}

/** Range formatting surfaced in the common workbook command catalog. */
export const setCellFormat = defineWorkbookCommand({
  description: "Formats the target cells, including blank cells. Set only the desired fields. Use horizontal: centerContinuous for Center Across Selection (跨列居中), or horizontal: fill for Fill alignment (填充对齐). Number formats change display while preserving values and formulas. Use null for automatic text color, no fill, general alignment, or removing borders.",
  target: "range",
  category: "Format",
  params: workbookCellFormatSchema,
  run({ target, format }, patch) {
    checkWorkbookFormatAlignment(patch);
    for (let row = target.startRow; row <= target.endRow; row++) {
      for (let column = target.startColumn; column <= target.endColumn; column++) format(row, column, patch);
    }
  }
});

/** Formats the geometry of a selection through the existing style transaction. */
export const setRangeBorders = defineWorkbookCommand({
  description: "Apply native cell borders to a worksheet rectangle. Use outside for its four perimeter edges, inside for shared interior edges, all for both, or top/right/bottom/left for one outer edge. Pass border: null to clear the chosen edges. Choose a target that contains any touched merged cells completely.",
  target: "range", category: "Format",
  params: Type.Object({
    placement: Type.Enum(["all", "outside", "inside", ...workbookBorderSides]),
    border: Type.Union([workbookCellBorderSchema, Type.Null()])
  }, { additionalProperties: false }),
  run({ rangeBorders }, options) { rangeBorders(options); }
});
