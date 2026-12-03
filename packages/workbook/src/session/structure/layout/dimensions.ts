import type { WorkbookRange } from "../../../model/types";
import { copyWorkbookDimensions, moveWorkbookDimensions, patchWorkbookDimensions, relocateWorkbookDimensions, sameWorkbookDimensions } from "../../../presentation/dimensions/spans";
import type { WorkbookDimensionAxis, WorkbookDimensionPatch, WorkbookDimensionSpan, WorkbookWorksheetDimensions, WorkbookWorksheetDimensionChange } from "../../../presentation/dimensions/types";
import { editWorkbookAxisOutline, workbookOutlineScopes } from "../../../presentation/outline/edit";
import { copyWorkbookOutline } from "../../../presentation/outline/model";
import type { WorkbookOutlineAction } from "../../../presentation/outline/types";
import type { WorkbookAxisMove, WorkbookAxisSplice } from "../../../structure/types";
import { worksheetWriteRange } from "../../../structure/worksheets";

/** @param target - Rectangular request selecting row or column positions. @param axis - Axis to format.
 * @returns Actual authorization scope, including cells beyond the selected grid viewport. */
export function workbookDimensionScope(target: WorkbookRange, axis: WorkbookDimensionAxis): WorkbookRange {
  const whole = worksheetWriteRange(target.sheetId);
  return Object.freeze(axis === "row"
    ? { ...whole, startRow: target.startRow, endRow: target.endRow }
    : { ...whole, startColumn: target.startColumn, endColumn: target.endColumn });
}

/** @param published - Committed dimension authority. @returns Draft state with reversible net effects. */
export function createWorkbookDimensionDraft(published: (sheetId: string) => WorkbookWorksheetDimensions) {
  const pending = new Map<string, WorkbookWorksheetDimensionChange>();

  /** @param sheetId - Target worksheet. @returns Its staged sparse overrides. */
  function read(sheetId: string): WorkbookWorksheetDimensions { return pending.get(sheetId)?.after ?? published(sheetId); }

  /** @param sheetId - Target worksheet. @param after - Result of the next ordered change.
   * @returns Whether the preceding state was modified. */
  function write(sheetId: string, after: WorkbookWorksheetDimensions): boolean {
    const before = published(sheetId);
    if (sameWorkbookDimensions(read(sheetId), after)) return false;
    if (sameWorkbookDimensions(before, after)) pending.delete(sheetId);
    else pending.set(sheetId, Object.freeze({ sheetId, before, after: Object.freeze(after) }));
    return true;
  }

  return {
    read, write,
    /** @param sheetId - Destination of the inserted band. @param axis - Copied dimension. @param spans - Source overrides at their new coordinates. */
    appendCopies(sheetId: string, axis: WorkbookDimensionAxis, spans: readonly WorkbookDimensionSpan[]): void {
      if (!spans.length) return;
      const existing = read(sheetId);
      const key = axis === "row" ? "rows" : "columns";
      write(sheetId, copyWorkbookDimensions({ ...existing, [key]: [...existing[key], ...spans].sort((a, b) => a.first - b.first) }));
    },
    /** @param target - Selected rectangle. @param axis - Edited dimension. @param patch - Fields to update.
     * @returns Whether any dimension changed. */
    patch(target: WorkbookRange, axis: WorkbookDimensionAxis, patch: WorkbookDimensionPatch): boolean {
      const { sheetId } = target;
      const span = axis === "row" ? { first: target.startRow, last: target.endRow }
        : { first: target.startColumn, last: target.endColumn };
      return write(sheetId, patchWorkbookDimensions(read(sheetId), axis, span, patch));
    },
    /** @param target - Original command target. @param axis - Grouped worksheet axis.
     * @param action - One outline edit. @param authorize - Validates the actual write scopes.
     * @returns Whole rows or columns staged by the edit. */
    outline(target: WorkbookRange, axis: WorkbookDimensionAxis, action: WorkbookOutlineAction,
      authorize: (scopes: readonly WorkbookRange[]) => void): readonly WorkbookRange[] {
      const before = read(target.sheetId);
      const byRow = axis === "row";
      const span = byRow ? { first: target.startRow, last: target.endRow } : { first: target.startColumn, last: target.endColumn };
      const oldAxis = before.outline?.[axis];
      const nextAxis = editWorkbookAxisOutline(axis, oldAxis, span, action);
      const scopes = workbookOutlineScopes(oldAxis, nextAxis).map(({ first, last }) => workbookDimensionScope(byRow
        ? { ...target, startRow: first, endRow: last } : { ...target, startColumn: first, endColumn: last }, axis));
      if (!scopes.length) return scopes;
      authorize(scopes);
      const outline = copyWorkbookOutline({ ...before.outline, [axis]: nextAxis });
      write(target.sheetId, { rows: before.rows, columns: before.columns, ...(outline && { outline }) });
      return scopes;
    },
    /** @param splice - Worksheet coordinate change inside the batch. */
    relocate(splice: WorkbookAxisSplice): void { write(splice.sheetId, relocateWorkbookDimensions(read(splice.sheetId), splice)); },
    /** @param move - Movement between bands that do not intersect outlines. */
    move(move: WorkbookAxisMove): void { write(move.sheetId, moveWorkbookDimensions(read(move.sheetId), move)); },
    /** @returns Net dimension changes for publication and replay. */
    changes(): readonly WorkbookWorksheetDimensionChange[] { return Object.freeze([...pending.values()]); }
  };
}
