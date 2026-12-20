import { RedoCommand, UndoCommand, type ICellData } from "@univerjs/core";
import { ChangeZoomRatioCommand, SetZoomRatioCommand, SetZoomRatioOperation } from "@univerjs/preset-sheets-core";
import { CancelFrozenCommand, ClearSelectionAllCommand, ClearSelectionContentCommand, SetFrozenCommand, SetRangeValuesCommand, ToggleGridlinesCommand, type ISetRangeValuesCommandParams } from "@univerjs/sheets";
import type { FUniver } from "@univerjs/core/facade";
import { workbookFilterHidesRows, workbookRangeSize, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { projectGridSelection, sourceGridRows } from "./row-view/coordinates";
import { captureGridVisibleSelection } from "./selection/edit";
import type { WorkbookGridOptions, WorkbookGridSelection } from "./types";
import { fromGridCell } from "./values";

const nativeViewWrites = new Set([
  CancelFrozenCommand.id, SetFrozenCommand.id, ToggleGridlinesCommand.id,
  ChangeZoomRatioCommand.id, SetZoomRatioCommand.id, SetZoomRatioOperation.id
]);

/**
 * @param event - Native command payload when its source is a cell editor.
 * @param fallback - Active rectangular selection.
 * @param workbook - Committed merge geometry.
 * @returns Ordered worksheet values for the proposed range.
 */
function captureEdit(event: ISetRangeValuesCommandParams, fallback: WorkbookRange, workbook: WorkbookSession) {
  const range = event.range ?? fallback;
  const target: WorkbookRange = {
    sheetId: event.subUnitId ?? fallback.sheetId, startRow: range.startRow, endRow: range.endRow,
    startColumn: range.startColumn, endColumn: range.endColumn
  };
  const height = target.endRow - target.startRow + 1;
  const width = target.endColumn - target.startColumn + 1;
  if (height * width > 100_000) throw new Error("单次编辑的区域过大。");
  const data = event.value;
  const sparse = !Array.isArray(data) && Object.keys(data).some(key => /^\d+$/u.test(key));
  if ((!sparse && !Array.isArray(data)) || (height === 1 && width === 1)) {
    const merge = workbook.mergedRanges(target.sheetId, target)[0];
    if (merge && merge.startRow <= target.startRow && merge.endRow >= target.endRow
      && merge.startColumn <= target.startColumn && merge.endColumn >= target.endColumn) {
      const single = Array.isArray(data) ? data[0]?.[0] : sparse
        ? (data as Record<number, Record<number, ICellData>>)[target.startRow]?.[target.startColumn] : data as ICellData;
      return { name: "setCells", target: { sheetId: target.sheetId, startRow: merge.startRow, endRow: merge.startRow,
        startColumn: merge.startColumn, endColumn: merge.startColumn }, params: { cells: [[fromGridCell(single)]] } };
    }
  }
  const cells = Array.from({ length: height }, (_, row) => Array.from({ length: width }, (_, column) => {
    if (Array.isArray(data)) return fromGridCell(data[row]?.[column]);
    if (sparse) return fromGridCell((data as Record<number, Record<number, ICellData>>)[target.startRow + row]?.[target.startColumn + column]);
    return fromGridCell(data as ICellData);
  }));
  return { name: "setCells", target, params: { cells, expandTable: true } };
}

/**
 * Routes grid writes before Univer applies them. Viewport-controlled replay bypasses this gate.
 * @param api - Event source.
 * @param options - Canonical input and history callbacks.
 * @param selection - Current native selection and active edit cell.
 * @param replaying - Whether a committed patch or viewport size is being installed.
 * @param editing - Whether native text history owns an active cell draft.
 * @returns Disposable upstream listener.
 */
export function interceptGridCommands(api: FUniver, options: WorkbookGridOptions, selection: () => WorkbookGridSelection | null,
  replaying: () => boolean, editing: () => boolean) {
  return api.addEvent(api.Event.BeforeCommandExecute, event => {
    if (replaying()) return;
    const { id } = event;
    if (id === UndoCommand.id || id === RedoCommand.id) {
      if (editing()) return;
      event.cancel = true;
      options.onHistory(id === UndoCommand.id ? "undo" : "redo");
      return;
    }
    if ([ClearSelectionContentCommand.id, ClearSelectionAllCommand.id, SetRangeValuesCommand.id].includes(id)) {
      event.cancel = true;
      const selected = selection();
      if (!selected || !options.workbook.isEditable()) return;
      const { range } = selected;
      try {
        const filter = options.filterView?.rows(range.sheetId) ?? options.workbook.filteredRows(range.sheetId);
        if (id === SetRangeValuesCommand.id) {
          const params = event.params as ISetRangeValuesCommandParams;
          if (selected.ranges && params.range && workbookRangeSize({ ...params.range, sheetId: range.sheetId }) > 1) {
            throw new Error("请在连续区域内录入多格内容。");
          }
          const { row, column, sheetId } = selected.cell;
          const active = selected.ranges ? { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column } : range;
          const command = captureEdit(params, active, options.workbook);
          if (workbookFilterHidesRows(command.target, filter)) throw new Error("编辑区域包含筛选隐藏的行，请选择连续可见的区域。");
          if (options.workbook.hasHiddenDimensions(command.target)) throw new Error("编辑区域包含隐藏行列，请选择连续可见的区域。");
          const { target, params: { cells } } = command;
          const rows = sourceGridRows(options.filterView, target, cells.map((_, i) => target.startRow + i));
          if (rows.every((row, i) => row === target.startRow + i)) options.onEdit([command]);
          else options.onEdit(rows.map((row, index) => ({ name: "setCells", target: { ...target, startRow: row, endRow: row },
            params: { cells: [cells[index]!] } })), options.workbook.revision);
        } else {
          const canonical = projectGridSelection(options.filterView, selected, "source");
          const scope = captureGridVisibleSelection(options.workbook, canonical, filter);
          if (scope.ranges.length) options.onEdit(scope.commands({ name: "clearCells", params: {} }), options.workbook.revision);
        }
      } catch (error) { options.onError(error); }
      return;
    }
    // Selection, scrolling and editing visibility are operations. A native sheet mutation has no write authority.
    if (id.startsWith("sheet.mutation.") || nativeViewWrites.has(id)
      || id.endsWith("-conditional-rule") || id === "sheet.operation.open.conditional.formatting.panel") event.cancel = true;
  });
}
