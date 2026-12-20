import { maxWorkbookPageCells, type WorkbookCandidateView, type WorkbookRangeReadOptions } from "@quirekit/workbook";
import { boundWorkbookPage, presentWorkbookCell } from "../view";
import type { CapturedWorkbookView } from "./types";

/** @param workbook - Committed, trial or staged values at physical addresses.
 * @param view - Frozen order issued for this request. @param options - Pagination across visible cells only.
 * @returns A page in screen order, with physical A1 provenance and one non-rectangular reference. */
export function readWorkbookView(workbook: Pick<WorkbookCandidateView, "readRange" | "sheetName">,
  view: CapturedWorkbookView, options: WorkbookRangeReadOptions = {}) {
  const { rows, columns, displayRange, ref } = view;
  const { sheetId } = displayRange;
  const totalCells = rows.length * columns.length;
  const { offset = 0, limit = maxWorkbookPageCells } = options;
  const end = Math.min(totalCells, offset + limit);
  const cells = [];

  // Read just this page. A narrow on-screen range can span distant, unrelated records in file order.
  for (let index = offset; index < end; index++) {
    const row = rows[Math.floor(index / columns.length)]!, column = columns[index % columns.length]!;
    const point = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
    const cell = workbook.readRange(point, options.includeFormat ? { includeFormat: true } : {}).cells[0]!;
    cells.push(presentWorkbookCell(cell, true));
  }
  const page = boundWorkbookPage(cells, offset, end < totalCells ? end : null);
  // Display A1 labels can identify different records in the file. Expose only addresses that can be verified there.
  return { source: { sheetId, sheet: workbook.sheetName(sheetId) },
    order: "display", addressSpace: "worksheet", visibleRows: rows.length, visibleColumns: columns.length,
    totalCells, cells: page.entries, nextOffset: page.nextOffset, ref, target: { ref } };
}
