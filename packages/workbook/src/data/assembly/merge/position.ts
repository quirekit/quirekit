import { formatWorkbookRange, parseWorkbookRange, workbookRangesOverlap, workbookRangeSize, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { mapWorkbookShiftReference, workbookCellShiftWriteRange } from "../../../structure/cell-shift";
import { mapWorkbookRange } from "../../../structure/map";
import { mapWorkbookMovedCoverage } from "../../../structure/move";
import { isWorkbookAxisMove, isWorkbookAxisSplice, isWorkbookCellShift } from "../../../structure/positions";
import type { WorkbookPositionEdit } from "../../../structure/types";
import type { WorkbookMergeRecipe } from "./types";

/** @param range - Recipe source or previous result. @param edit - Applied worksheet movement.
 * @returns Its current rectangle, or null if the movement breaks the association. */
function relocateRange(range: WorkbookRange, edit: WorkbookPositionEdit): WorkbookRange | null {
  if (range.sheetId !== edit.sheetId) return range;
  if (isWorkbookAxisSplice(edit)) return mapWorkbookRange(range, edit);
  if (isWorkbookAxisMove(edit)) {
    const pieces = mapWorkbookMovedCoverage(range, edit);
    return pieces.length === 1 ? pieces[0]! : null;
  }
  if (!isWorkbookCellShift(edit) || !workbookRangesOverlap(range, workbookCellShiftWriteRange(edit))) return range;
  const vertical = edit.direction === "up" || edit.direction === "down";
  const inside = vertical ? range.startColumn >= edit.startColumn && range.endColumn <= edit.endColumn
    : range.startRow >= edit.startRow && range.endRow <= edit.endRow;
  return inside ? mapWorkbookShiftReference(range, edit) : null;
}

/** @param recipe - Existing saved result. @param edit - Position change after that result was generated.
 * @returns Settings in the successor coordinates, or null when a source or the output ceases to be a rectangle. */
export function relocateWorkbookMergeRecipe(recipe: WorkbookMergeRecipe, edit: WorkbookPositionEdit): WorkbookMergeRecipe | null {
  const output = relocateRange(recipe.output, edit);
  if (!output || workbookRangeSize(output) > workbookTransactionCellLimit) return null;
  const sources = [...recipe.options.sources];
  let changed = output !== recipe.output;
  for (const [index, source] of sources.entries()) {
    if (source.sheetId !== edit.sheetId) continue;
    const range = parseWorkbookRange(source.sheetId, source.range);
    const next = relocateRange(range, edit);
    if (!next) return null;
    if (next !== range) {
      sources[index] = { sheetId: source.sheetId, range: formatWorkbookRange(next) };
      changed = true;
    }
  }
  return changed ? { output, options: { ...recipe.options, sources } } : recipe;
}
