import type { WorkbookAddress } from "../../model/types";
import type { WorkbookSession } from "../../session/types";

/** @param workbook - Published table geometry. @param cell - A single input destination.
 * @returns Whether it owns a heading in an editable native table definition. */
export function workbookStructuredTableHeaderAt(workbook: Pick<WorkbookSession, "structuredTableAt">, cell: WorkbookAddress): boolean {
  const table = workbook.structuredTableAt(cell);
  return Boolean(table?.id && table.header && table.range.startRow === cell.row);
}
