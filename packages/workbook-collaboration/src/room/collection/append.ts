import { isWorkbookWorksheetVisible, WorkbookError, workbookRows, type WorkbookAddress, type WorkbookCell, type WorkbookEdit,
  type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { workbookCollectionHeaderLabel } from "./binding";
import type { WorkbookCollectionBinding } from "./types";

/** @param book - Canonical worksheet and calculation state. @param form - Published binding.
 * @param headers - Current positions in question order. @param cells - Checked respondent values.
 * @returns One authorized append and its exact cell scope. */
export function planWorkbookCollectionAppend(book: WorkbookSession, form: WorkbookCollectionBinding, headers: readonly WorkbookAddress[] | null,
  cells: readonly (WorkbookCell | null)[]) {
  const first = headers?.[0];
  const sheet = first && book.worksheets().find(item => item.id === first.sheetId);
  if (!headers || !first || !sheet || !isWorkbookWorksheetVisible(sheet) || sheet.dashboard || first.row >= workbookRows - 1) throw unavailable();
  const columns = new Set(headers.map(({ column }) => column));
  if (columns.size !== headers.length || headers.some((address, index) => address.sheetId !== first.sheetId || address.row !== first.row
    || book.structuredTableAt(address) || book.mergedRanges(first.sheetId, workbookCollectionCell(address)).length
    || workbookCollectionHeaderLabel(book, address) !== form.fields[index]?.label)) throw unavailable();

  const range = { sheetId: first.sheetId, startRow: first.row + 1, endRow: workbookRows - 1,
    startColumn: Math.min(...columns), endColumn: Math.max(...columns) };
  let last = first.row;
  for (const { row, column } of book.readInputCells(range)) if (columns.has(column)) last = Math.max(last, row);
  // Treat derived cells and merged blocks occupying a linked column as part of the current data tail.
  for (const block of [...book.mergedRanges(first.sheetId, range), ...book.formulaSpills().map(spill => spill.range)]) {
    if (block.sheetId === first.sheetId && block.endRow > last && [...columns].some(column => column >= block.startColumn && column <= block.endColumn)) {
      last = block.endRow;
    }
  }
  if (last >= workbookRows - 1) throw unavailable();
  const commands: WorkbookEdit["commands"][number][] = [];
  const scope: WorkbookRange[] = [];
  for (const [index, input] of cells.entries()) {
    if (!input) continue;
    const address = { ...headers[index]!, row: last + 1 };
    if (book.structuredTableAt(address)) throw unavailable();
    const target = workbookCollectionCell(address);
    scope.push(target);
    commands.push({ name: "setCells", target, params: { cells: [[input]] } });
    if (form.fields[index]?.kind === "date") commands.push({ name: "setCellFormat", target, params: { numberFormat: "yyyy-mm-dd" } });
  }
  return { commands, scope };
}

/** @param address - Coordinate read or written by the form. @returns Single-cell scope for native operations. */
function workbookCollectionCell({ sheetId, row, column }: WorkbookAddress): WorkbookRange {
  return { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
}

/** @returns A retired or unusable worksheet binding. */
function unavailable(): WorkbookError { return new WorkbookError("operation-conflict", "收集表目标已变化，请联系发布者。"); }
