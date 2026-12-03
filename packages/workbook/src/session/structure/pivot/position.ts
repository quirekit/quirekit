import { v4 as uuidv4 } from "uuid";
import type { WorkbookPivotTable } from "../../../data/pivot/types";
import { WorkbookError } from "../../../model/error";
import type { WorkbookRange } from "../../../model/types";
import { mapWorkbookRange } from "../../../structure/map";
import type { WorkbookAxisSplice } from "../../../structure/types";

/** @param range - A PivotTable rectangle. @param splice - Validated axis edit.
 * @returns Whether cells inside the range are being removed or separated. */
function splits(range: WorkbookRange, splice: WorkbookAxisSplice): boolean {
  if (range.sheetId !== splice.sheetId) return false;
  const from = splice.axis === "row" ? range.startRow : range.startColumn;
  const to = splice.axis === "row" ? range.endRow : range.endColumn;
  return splice.index <= to && (splice.kind === "insert" ? splice.index > from : splice.index + splice.count > from);
}

/** @param entry - Previous pivot. @param splice - Axis operation before canonical coordinates move.
 * @returns A pivot with its cache fixed and both live rectangles moved. */
export function relocateWorkbookPivot(entry: WorkbookPivotTable, splice: WorkbookAxisSplice): WorkbookPivotTable {
  if (splits(entry.output, splice)
    || splice.axis === "column" && splits(entry.source, splice)
    || splice.axis === "row" && splice.kind === "delete" && entry.source.sheetId === splice.sheetId
      && splice.index <= entry.source.startRow && splice.index + splice.count > entry.source.startRow) {
    throw new WorkbookError("command-unavailable", "请先移动数据透视表或调整数据源，再插入或删除这些行列。");
  }
  const source = mapWorkbookRange(entry.source, splice);
  const output = mapWorkbookRange(entry.output, splice);
  if (!source || source.startRow === source.endRow || !output ||
    output.endRow - output.startRow !== entry.output.endRow - entry.output.startRow ||
    output.endColumn - output.startColumn !== entry.output.endColumn - entry.output.startColumn) {
    throw new WorkbookError("command-unavailable", "行列调整后数据透视表或数据源将超出工作表。");
  }
  return { ...entry, source, output };
}

/** @param entry - Pivot on the source worksheet. @param sheetId - Copied worksheet. @param name - Unique workbook name.
 * @returns Independent pivot with a copied ID and updated local source. */
export function duplicateWorkbookPivot(entry: WorkbookPivotTable, sheetId: string, name: string): WorkbookPivotTable {
  return { ...entry, id: uuidv4(), name, output: { ...entry.output, sheetId },
    source: entry.source.sheetId === entry.output.sheetId ? { ...entry.source, sheetId } : entry.source };
}
