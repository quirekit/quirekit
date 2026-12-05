import { parseWorkbookColumn, type WorkbookCandidateView, type WorkbookCellRead, type WorkbookRange } from "@quirekit/workbook";
import type { Static } from "typebox";
import { boundWorkbookPage, presentWorkbookCell, presentWorkbookRange } from "../view";
import type { workbookEvaluationRead } from "./query-schema";

/** @param workbook - Published or proposed worksheet names.
 * @param range - Region being read. @returns Its worksheet name and A1 address. */
export function readWorkbookSource(workbook: Pick<WorkbookCandidateView, "sheetName">, range: WorkbookRange) {
  return { ...presentWorkbookRange(range), sheet: workbook.sheetName(range.sheetId) };
}

/** @param workbook - Native read ports of the published or calculated candidate workbook.
 * @param range - Authorized rectangle. @param query - Range, filtered rows, or full numeric reduction.
 * @param presentCell - Projection for cells in a readRange page.
 * @returns The same bounded model view for both workbook states. */
export function readWorkbookData(workbook: Pick<WorkbookCandidateView, "readRange" | "slice" | "aggregate" | "sheetName">,
  range: WorkbookRange, query: Static<typeof workbookEvaluationRead>, presentCell: (cell: WorkbookCellRead) => object = cell => presentWorkbookCell(cell, true)) {
  const source = readWorkbookSource(workbook, range);
  if (query.op === "readRange") {
    const { cells, nextOffset, ...read } = workbook.readRange(range, query.params);
    const page = boundWorkbookPage(cells.map(presentCell), query.params?.offset ?? 0, nextOffset);
    return { ...read, source, cells: page.entries, nextOffset: page.nextOffset };
  }
  const where = query.params.where?.map(filter => ({ ...filter, column: parseWorkbookColumn(filter.column) }));
  if (query.op === "aggregate") {
    return { ...workbook.aggregate({ ...query.params, column: parseWorkbookColumn(query.params.column), range, where }), source };
  }
  const slice = workbook.slice({ ...query.params, columns: query.params.columns.map(parseWorkbookColumn), range, where });
  const page = boundWorkbookPage(slice.rows.map(row => ({
    row: row.row + 1, cells: row.cells.map(cell => presentWorkbookCell(cell, false))
  })), query.params.offset ?? 0, slice.nextOffset);
  return { ...slice, source, rows: page.entries, nextOffset: page.nextOffset };
}
