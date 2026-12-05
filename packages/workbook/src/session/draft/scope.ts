import type { WorkbookCommandContext } from "../../commands/types";
import { combineWorkbookFilteredRows } from "../../data/visibility";
import { WorkbookError } from "../../model/error";
import { indexWorkbookRanges } from "../../model/range-index";
import { workbookRangeSize, workbookRangesOverlap, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { resolveWorkbookDimension } from "../../presentation/dimensions/resolve";
import { workbookOutlineHides } from "../../presentation/outline/model";
import { writeWorkbookCheckboxInputs } from "../structure/checkbox/inputs";
import type { WorkbookDraftModel } from "./types";

/**
 * Resolves visibility and relocation behavior as of the current command sequence.
 * @param model - Candidate for the edit.
 * @returns Scope operations shared by range commands and write validation.
 */
export function createWorkbookDraftScope(model: WorkbookDraftModel) {
  const { source, flags, overlay, layout, structuredTables, filters, dimensions, merges, checkboxes, pivots } = model;

  /** @param sheetId - Worksheet gaining a filter scope. @returns Native tables that keep their own geometry. */
  function filterTableRanges(sheetId: string): readonly WorkbookRange[] {
    const native = layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId);
    const retained = native?.tables?.filter(({ id }) => !id) ?? [];
    const managed = [...structuredTables.list()].filter(table => table.range.sheetId === sheetId);
    return [...retained, ...managed].map(({ range }) => range);
  }

  /** @param added - New table rows. @param expanded - Complete table after the append.
   * @returns Whether this implicit extension fits the current geometry and authorization. */
  function canAppendTableRows(added: WorkbookRange, expanded: WorkbookRange): boolean {
    const filter = filters.read(added.sheetId);
    if (workbookRangeSize(added) > workbookTransactionCellLimit || merges.intersects(added)
      || filter && workbookRangesOverlap(added, filter.range)
      || source.formulaSpills().some(({ range }) => workbookRangesOverlap(added, range))
      || filterTableRanges(added.sheetId).some(range => workbookRangesOverlap(added, range))) return false;
    // Entry at a permitted address can still proceed as an ordinary input when the table cannot grow.
    try {
      pivots.assertRangeWritable(added);
      if (!overlay.hasCreatedSheet(expanded.sheetId)) source.authorize([expanded]);
    } catch (error) {
      if (error instanceof WorkbookError && error.code === "permission-denied") return false;
      throw error;
    }
    return true;
  }

  /** @param sheetId - Worksheet in the draft. @returns Combined filter rows at this command's position. */
  function filteredRows(sheetId: string): readonly number[] {
    const masks = [filters.read(sheetId)];
    for (const table of structuredTables.list()) if (table.range.sheetId === sheetId && table.filter) masks.push(table.filter);
    return combineWorkbookFilteredRows(masks);
  }

  /** @param move - Native operation that relocates existing formulas. @returns The operation's positional effect. */
  function withoutFormulaWrites<Result>(move: () => Result): Result {
    const capture = flags.formulaAuthored;
    flags.formulaAuthored = false;
    try { return move(); } finally { flags.formulaAuthored = capture; }
  }

  /** @param sheetId - Worksheet in the draft. @param axis - Layout axis. @param index - Physical index.
   * @returns Axis visibility after preceding commands, excluding filters. */
  function hiddenByLayout(sheetId: string, axis: "row" | "column", index: number): boolean {
    const base = layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId);
    const state = dimensions.read(sheetId);
    return workbookOutlineHides(state.outline?.[axis], index)
      || resolveWorkbookDimension(base, state, axis, index).hidden;
  }

  /** @param sheetId - Worksheet in the draft. @param row - Current row. @returns Visibility without the filter state. */
  function rowHiddenByLayout(sheetId: string, row: number): boolean { return hiddenByLayout(sheetId, "row", row); }

  /** @param target - Bounded target range. @param inputs - Draft cell access.
   * @param initialize - Fill visible blanks when true. The usedRows mode includes hidden data rows. False toggles controls.
   * @param includeBlank - Whether the operation may write into blank cells. */
  function checkboxInputs(target: WorkbookRange, inputs: Pick<WorkbookCommandContext, "get" | "set">,
    initialize: boolean | "usedRows", includeBlank = true): void {
    const { sheetId } = target;
    const base = layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId);
    const hiddenRows = initialize === "usedRows" ? undefined : new Set(filteredRows(sheetId));
    const sizes = dimensions.read(sheetId);
    const isMerged = indexWorkbookRanges(merges.overlapping(target), range => range);
    writeWorkbookCheckboxInputs(target, checkboxes.read(sheetId), inputs, point =>
      (!hiddenRows || (!hiddenRows.has(point.startRow) && !rowHiddenByLayout(sheetId, point.startRow)))
      && !workbookOutlineHides(sizes.outline?.column, point.startColumn)
      && !resolveWorkbookDimension(base, sizes, "column", point.startColumn).hidden && !isMerged(point, () => true), Boolean(initialize), includeBlank);
  }

  return { filterTableRanges, canAppendTableRows, filteredRows, withoutFormulaWrites, hiddenByLayout, rowHiddenByLayout, checkboxInputs };
}
