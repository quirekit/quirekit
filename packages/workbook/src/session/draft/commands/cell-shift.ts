import { assertWorkbookDashboardShiftAllowed } from "../../structure/dashboard";
import { WorkbookError } from "../../../model/error";
import { workbookRangesOverlap } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { mapWorksheetShiftStyles } from "../../../structure/appearance";
import type { WorkbookCellShift } from "../../../structure/types";
import { applyWorkbookCellMovement, prepareWorkbookCellShift } from "../../structure/axis";
import type { WorkbookDraftModel } from "../types";

/** @param model - Candidate for the edit. @param target - Opening or closing rectangle in the current worksheet.
 * @param direction - Which way affected cells move. @param totalsTableId - Owner of a totals row shift, if any. */
export function applyWorkbookDraftCellShift(model: WorkbookDraftModel, target: WorkbookRange, direction: WorkbookCellShift["direction"], totalsTableId?: string): void {
  const {
    source, flags, overlay, filters, structuredTables, comments, pivots, charts, pictures, shapes, merges, layout,
    validations, checkboxes, conditional, sorts, tracked, formulaWrites, names, extraScopes, mergeRecipes, positionEdits
  } = model;
  const { sheetId } = target;
  const prepared = prepareWorkbookCellShift(target, direction, overlay, source);
  const { scope } = prepared;
  const shift = totalsTableId === undefined ? prepared.shift : Object.freeze({ ...prepared.shift, totalsTableId });
  const filter = filters.read(sheetId);
  if (filter && (workbookRangesOverlap(filter.range, scope) || filter.advanced?.criteria && workbookRangesOverlap(filter.advanced.criteria, scope))) {
    throw new WorkbookError("command-unavailable", "局部插删涉及筛选区域，请调整选区或关闭筛选。");
  }
  if (totalsTableId !== undefined && [...structuredTables.list()].some(table => table.id !== totalsTableId
    && workbookRangesOverlap(table.range, scope))) {
    throw new WorkbookError("command-unavailable", "汇总行会移动另一张原生表，请调整表的位置。");
  }
  if (totalsTableId !== undefined && direction === "up" && comments.contained(target).length) {
    throw new WorkbookError("command-unavailable", "隐藏汇总行前，请先处理该行的评论。");
  }
  pivots.assertShiftAllowed(scope);
  charts.assertShiftAllowed(scope);
  assertWorkbookDashboardShiftAllowed(overlay.worksheetList(), scope, "局部插删");
  pictures.assertShiftAllowed(scope);
  shapes.assertShiftAllowed(scope);
  merges.shift(shift, scope);
  const appearance = layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId);
  if (appearance) layout.set(sheetId, mapWorksheetShiftStyles(appearance, shift));
  comments.relocate(shift);
  validations.shift(shift);
  checkboxes.shift(shift);
  conditional.shift(shift);
  sorts.relocate(shift, filter?.range);
  tracked?.relocate(shift);
  formulaWrites.relocate(shift);
  names.shift(shift);
  const sheetName = overlay.sheetName(sheetId);
  const writes = applyWorkbookCellMovement(overlay, shift, [scope], sheetName, source);
  structuredTables.relocateColumnFormulas(shift, sheetName);
  extraScopes.push(scope);
  for (const write of writes) extraScopes.push(write);
  mergeRecipes.relocate(shift);
  positionEdits.push(shift);
  flags.inputsChanged = true;
}
