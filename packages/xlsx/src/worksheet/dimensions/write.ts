import type { Element } from "@xmldom/xmldom";
import { copyWorkbookDimensions, type WorkbookWorksheetDimensions } from "@quirekit/workbook";
import { child, spreadNs } from "../../opc/xml";
import { appendOrdered, indexRows } from "../positions";
import { writeXlsxColumnDimensions } from "./columns";

/** @param root - Worksheet at final coordinates. @param dimensions - Authored sparse overrides.
 * @param filteredRows - Rows still hidden by the separate filter. */
export function writeXlsxWorksheetDimensions(root: Element, dimensions: WorkbookWorksheetDimensions,
  filteredRows: readonly number[] | undefined): void {
  const overrides = copyWorkbookDimensions(dimensions);
  writeXlsxColumnDimensions(root, overrides.columns);
  if (!overrides.rows.length) return;
  const doc = root.ownerDocument!;
  const data = child(root, "sheetData")!;
  const rows = indexRows(data);
  const filter = new Set(filteredRows);
  for (const { first, last, size, hidden } of overrides.rows) {
    for (let row = first; row <= last; row++) {
      let record = rows.get(row);
      if (!record) {
        if (size === undefined && !hidden) continue;
        record = doc.createElementNS(spreadNs, "row");
        record.setAttribute("r", String(row + 1));
        rows.set(row, record);
      }
      if (size !== undefined) {
        record.setAttribute("ht", String(size));
        record.setAttribute("customHeight", "1");
      }
      if (hidden === true || hidden === false && filter.has(row)) record.setAttribute("hidden", "1");
      else if (hidden === false) record.removeAttribute("hidden");
    }
  }
  appendOrdered(data, rows);
}
