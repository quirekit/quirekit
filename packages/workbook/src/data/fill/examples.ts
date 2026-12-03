import { planWorkbookDataCleanup } from "../cleanup/plan";
import type { WorkbookPatternFillBands, WorkbookPatternFillOptions, WorkbookPatternFillPreview } from "../cleanup/pattern-fill/types";
import type { WorkbookCleanupReader } from "../cleanup/types";
import { WorkbookError } from "../../model/error";
import { formatWorkbookColumn, validateWorkbookRange, workbookRangeContains } from "../../model/range";
import type { WorkbookRange } from "../../model/types";

/** @param reference - Adjacent data and the output column. @param bands - Captured training and destination ranges.
 * @param pattern - Optional selected outcome. @returns Options for the same command used in the Data ribbon. */
export function workbookDraggedExampleOptions(reference: WorkbookRange, { source, destination }: WorkbookPatternFillBands,
  pattern?: number): WorkbookPatternFillOptions {
  validateWorkbookRange(reference);
  const { startColumn, endColumn } = source;
  if (startColumn !== endColumn || startColumn !== destination.startColumn || endColumn !== destination.endColumn
    || !workbookRangeContains(reference, source) || !workbookRangeContains(reference, destination)
    || reference.startRow !== Math.min(source.startRow, destination.startRow) || reference.endRow !== Math.max(source.endRow, destination.endRow)) {
    throw new WorkbookError("invalid-input", "智能填充需要单列纵向拖动及相同行的参考数据。");
  }
  if (reference.startColumn === reference.endColumn) throw new WorkbookError("invalid-input", "样例旁没有可用于智能填充的数据列。");
  return { column: formatWorkbookColumn(startColumn), pattern };
}

/** @param reference - Adjacent data and output column. @param bands - Actual drag bands.
 * @param reader - Bounded projection of the original cells. @returns A preview using the native example fill planner. */
export function previewWorkbookDraggedExamples(reference: WorkbookRange, bands: WorkbookPatternFillBands,
  reader: WorkbookCleanupReader): WorkbookPatternFillPreview {
  const options = workbookDraggedExampleOptions(reference, bands);
  const { preview } = planWorkbookDataCleanup(reference, { kind: "fillFromExamples", options }, reader, bands);
  return preview as WorkbookPatternFillPreview;
}
