import type { WorkbookCell } from "@quirekit/workbook";
import { gridClipboardLimit } from "../payload";

/** @param cell - Cached result captured at copy time.
 * @returns One HTML field with no formula, style definition, link target or workbook identifier. */
function cellMarkup(cell: WorkbookCell | null): string {
  const value = cell?.kind === "image" ? cell.alt || "单元格图片" : cell?.kind === "value" ? cell.value : null;
  const text = String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replace(/\r\n?|\n/gu, "<br>");
  return (typeof value === "string" ? '<td data-quirekit-type="text">' : "<td>") + text + "</td>";
}

/** @param rows - Visible results only, never the workbook's source inputs.
 * @param id - Random marker to recover the richer local copy.
 * @returns A portable HTML table, falling back to plain text if escaping exceeds the clipboard budget. */
export function writeClipboardTable(rows: readonly (readonly (WorkbookCell | null)[])[], id: string): string | undefined {
  let html = '<table data-quirekit-copy="' + id + '" style="white-space:pre-wrap"><tbody>';
  for (const row of rows) {
    html += "<tr>";
    for (const cell of row) {
      html += cellMarkup(cell);
      if (html.length > gridClipboardLimit) return;
    }
    html += "</tr>";
  }
  return html + "</tbody></table>";
}
