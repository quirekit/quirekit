import { sameWorkbookInputValue } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { workbookRangeContains, workbookRangesOverlap } from "../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import type { WorkbookFormulaSpill } from "../../formula/results/types";
import { createWorkbookStructuredFormulaProjection, workbookStructuredTableData } from "../../formula/tables/projection";
import { workbookSourceTableAt } from "../../presentation/table/styles/source";
import type { WorkbookSourceTable } from "../../presentation/table/styles/types";
import type { WorkbookAppearance } from "../../presentation/types";
import { workbookAxisMoveRanges } from "../../structure/move";
import { workbookCellShiftWriteRange } from "../../structure/cell-shift";
import { isWorkbookAxisMove, isWorkbookCellShift, isWorkbookRangeOrder, workbookRangeOrderRange } from "../../structure/positions";
import { workbookTableOwnsTotalsShift } from "../../data/structured-table/totals";
import type { WorkbookStructuredTable } from "../../data/structured-table/types";
import type { WorkbookDraft } from "../types";

/** Native table fields needed to identify the movable data rows. */
type TableSortGeometry = Pick<WorkbookSourceTable, "id" | "range" | "header" | "totals">;

/** @param range - Rows actually moving. @param tables - Current table definitions. @param deduplicate - Clears duplicate rows.
 * @param viewOnly - Whether a personal view can sort the preserved table without writing to it. */
function assertTableRowOrder(range: WorkbookRange, tables: readonly TableSortGeometry[], deduplicate = false, viewOnly = false): void {
  for (const table of tables) {
    if (!workbookRangesOverlap(range, table.range)) continue;
    if (deduplicate) throw new WorkbookError("command-unavailable", "The operation would alter the geometry of a native table.");
    const body = workbookStructuredTableData(table);
    if ((!viewOnly && !table.id) || !body || !workbookRangeContains(range, body) || !workbookRangeContains(body, range)) {
      throw new WorkbookError("command-unavailable", "排序须覆盖可编辑原生表的完整数据区，保留表头和汇总行。");
    }
  }
}

/** @param target - Requested sort range. @param header - Skip the first row. @param tables - Visible native geometries.
 * @param viewOnly - Whether only the display order changes. @returns Movable rows, excluding any table totals row. */
export function workbookSortBody(target: WorkbookRange, header: boolean, tables: readonly TableSortGeometry[], viewOnly = false): WorkbookRange {
  const table = tables.find(table => table.totals && workbookRangeContains(table.range, target) && workbookRangeContains(target, table.range));
  const body = { ...target, startRow: target.startRow + Number(header), endRow: target.endRow - Number(Boolean(table)) };
  if (body.startRow <= body.endRow) assertTableRowOrder(body, tables, false, viewOnly);
  return body;
}

/** @param target - Rectangle with the column records to move. @param tables - Native tables with fixed column identities.
 * @param filtered - Ordinary filter with active column criteria, when present. */
export function assertWorkbookColumnSort(target: WorkbookRange, tables: readonly TableSortGeometry[], filtered?: WorkbookRange): void {
  if (tables.some(({ range }) => workbookRangesOverlap(range, target))) {
    throw new WorkbookError("command-unavailable", "原生表的列有固定表头和引用，请在原生表外从左到右排序。");
  }
  if (filtered && workbookRangesOverlap(filtered, target)) {
    throw new WorkbookError("command-unavailable", "请先清除这一区域的筛选条件，再从左到右排序。");
  }
}

/** @param appearance - Published native table layout. @param draft - Reversible candidate at the same revision.
 * @param nextAppearance - Effective table definitions for the edited revision.
 * @param managed - Tables with validated writable ownership at the edited revision.
 * Keeps native table geometry and declarations consistent with edited worksheet cells. */
export function assertWorkbookSourceTableDraft(appearance: WorkbookAppearance | undefined, draft: WorkbookDraft, nextAppearance = appearance,
  managed: readonly WorkbookStructuredTable[] = []): void {
  if (!appearance && !nextAppearance) return;
  const changed = new Map(draft.structuredTableChanges?.map(entry => [entry.id, entry]));
  /** @param range - Candidate rectangle. @returns Whether it intersects a preserved table. */
  const intersects = (range: WorkbookRange) => nextAppearance?.sheets.get(range.sheetId)?.tables?.some(table => workbookRangesOverlap(range, table.range));
  let projection: ReturnType<typeof createWorkbookStructuredFormulaProjection> | undefined;
  let writableTotals: Set<string> | undefined;
  /** @param formula - Proposed cell or template formula. @param address - Its formula origin.
   * @param tableId - Explicit owner when the input is a template. */
  function assertStructuredFormula(formula: string, address: WorkbookAddress, tableId?: string): void {
    if (!formula.includes("[")) return;
    // Only representability matters here. The calculator binds the published names.
    projection ??= createWorkbookStructuredFormulaProjection(nextAppearance, id => id);
    if (projection.project(formula, address, tableId) === undefined) {
      throw new WorkbookError("command-unavailable", "Use a contiguous structured reference to an available table section.");
    }
  }
  // Validate a newly authored template even if all its data cells have individual overrides.
  for (const { before, after } of changed.values()) {
    if (!after?.calculatedColumns?.length) continue;
    const previous = new Map(before?.calculatedColumns?.map(({ column, formula }) => [column, formula]));
    for (const { column, formula } of after.calculatedColumns) {
      if (formula === previous.get(column)) continue;
      const anchor = { sheetId: after.range.sheetId, row: after.range.startRow + Number(after.header), column };
      assertStructuredFormula(formula, anchor, after.id);
    }
  }
  for (const { address, before, after } of draft.changes) {
    const table = workbookSourceTableAt(appearance?.sheets.get(address.sheetId), address);
    if (sameWorkbookInputValue(before, after)) continue;
    if (after?.kind === "formula") assertStructuredFormula(after.formula, address);
    if (!table) continue;
    if (table.header && address.row === table.range.startRow) {
      const definition = table.id && changed.get(table.id);
      if (definition) continue; // The complete successor heading is checked against its definition at publication.
      throw new WorkbookError("command-unavailable", "Keep the native table header unchanged while editing its data rows.");
    }
    if (table.totals && address.row === table.range.endRow) {
      if (table.id && (changed.get(table.id)?.after === null || (writableTotals ??= new Set(managed.map(table => table.id))).has(table.id))) continue;
      throw new WorkbookError("command-unavailable", "Keep the native table totals row unchanged while editing its data rows.");
    }
  }
  for (const entry of draft.positionEdits ?? []) {
    const tables = (nextAppearance ?? appearance)?.sheets.get(entry.sheetId)?.tables;
    if (!tables?.length) continue;
    if (isWorkbookAxisMove(entry)) {
      if (tables.some(({ range }) => workbookAxisMoveRanges(entry).some(band => workbookRangesOverlap(range, band)))) {
        throw new WorkbookError("command-unavailable", "移动范围涉及原生结构化表，请在表外选择源行列和目标位置。");
      }
      continue;
    }
    if (isWorkbookCellShift(entry) && entry.totalsTableId) {
      const scope = workbookCellShiftWriteRange(entry);
      if (managed.some(table => workbookTableOwnsTotalsShift(table, entry))
        && !tables.some(table => table.id !== entry.totalsTableId && workbookRangesOverlap(scope, table.range))) continue;
      throw new WorkbookError("command-unavailable", "汇总行只能在原生表的数据体下方移动。");
    }
    if (!isWorkbookRangeOrder(entry)) {
      throw new WorkbookError("command-unavailable", "The operation would alter the geometry of a native table.");
    }
    if (entry.axis === "column") assertWorkbookColumnSort(entry, tables);
    else assertTableRowOrder(workbookRangeOrderRange(entry), tables, entry.purpose === "deduplicate");
  }
  for (const change of draft.worksheetDelta?.changes ?? []) {
    const nativeOwner = change.sourceSheetId ?? (!change.after ? change.sheetId : undefined);
    if (nativeOwner && appearance?.sheets.get(nativeOwner)?.tables?.some(table => !table.id || changed.get(table.id)?.after !== null)) {
      throw new WorkbookError("command-unavailable", "This worksheet owns a preserved native table and cannot be duplicated or removed here.");
    }
  }
  if (draft.mergeChanges?.some(({ added }) => added.some(intersects)) || draft.filterChanges?.some(({ after }) => after && intersects(after.range))
    || draft.pivotChanges?.some(({ after }) => after && intersects(after.output))) {
    throw new WorkbookError("command-unavailable", "A native table cannot contain merged cells or overlap a worksheet filter.");
  }
  const addedNames = new Set(draft.definedNameChanges?.flatMap(({ after }) => after ? [after.name.toUpperCase()] : []));
  if (addedNames.size && [...nextAppearance?.sheets.values() ?? []].some(sheet => sheet.tables?.some(table => addedNames.has(table.name.toUpperCase())))) {
    throw new WorkbookError("invalid-input", "A native table already uses this workbook name.");
  }
}

/** @param appearance - Native table layout in the candidate's coordinates. @param entries - Derived array results.
 * Ensures file-native tables remain occupied regions for multi-cell array output. */
export function assertWorkbookSourceTableSpills(appearance: WorkbookAppearance | undefined, entries: readonly WorkbookFormulaSpill[]): void {
  for (const { range, values } of entries) {
    if (values.length && appearance?.sheets.get(range.sheetId)?.tables?.some(table => workbookRangesOverlap(table.range, range))) {
      throw new WorkbookError("command-unavailable", "Place the dynamic array formula where its result is outside the native table.");
    }
  }
}
