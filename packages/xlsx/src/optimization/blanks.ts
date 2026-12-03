import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes } from "../opc/shape";
import { child, children, readIndex, spreadNs } from "../opc/xml";

const maxColumns = 16384;
const maxRows = 1048576;

/** @param cell - Native cell. @param row - Explicit parent row index, starting at one.
 * @returns Its explicit column index or zero for inferred or invalid positions. */
function explicitColumn(cell: Element, row: number): number {
  if (cell.namespaceURI !== spreadNs || cell.localName !== "c") return 0;
  const match = /^([A-Z]{1,3})([1-9]\d{0,6})$/u.exec(cell.getAttribute("r") ?? "");
  if (!match || Number(match[2]) !== row) return 0;
  let column = 0;
  for (const letter of match[1]!) column = column * 26 + letter.charCodeAt(0) - 64;
  return column <= maxColumns ? column : 0;
}

/** @param worksheet - Complete worksheet root. @returns Number of provably empty default cell records removed. */
export function removeXlsxEmptyCells(worksheet: Element): number {
  const grid = child(worksheet, "sheetData");
  if (!grid || grid.namespaceURI !== spreadNs) return 0;
  const styled = new Uint8Array(maxColumns + 1);
  for (const columns of children(worksheet, "cols")) for (const column of children(columns, "col")) {
    if (!column.hasAttribute("style")) continue;
    const first = readIndex(column, "min"), last = readIndex(column, "max");
    if (!first || !last || first > last || last > maxColumns) return 0;
    styled.fill(1, first, last + 1);
  }
  const rows = children(grid);
  const positions = rows.map(row => row.namespaceURI === spreadNs && row.localName === "row" ? readIndex(row, "r") ?? 0 : 0);
  const explicitRows = positions.every((row, index) => row > (positions[index - 1] ?? 0) && row <= maxRows);
  let removed = 0;
  for (const [index, row] of rows.entries()) {
    const position = positions[index];
    if (row.hasAttribute("s") || row.hasAttribute("customFormat")) continue;
    if (!position || position > maxRows) continue;
    const cells = children(row);
    const indexes = cells.map(cell => explicitColumn(cell, position));
    // A missing or inferred address can make a following cell depend on the preceding record.
    if (indexes.some((column, i) => column <= (indexes[i - 1] ?? 0))) continue;
    const previous = removed;
    for (const [index, cell] of cells.entries()) {
      if (styled[indexes[index]!] || cell.hasChildNodes() || !hasKnownAttributes(cell, ["r", "t", "s"])) continue;
      if (cell.hasAttribute("s") && cell.getAttribute("s") !== "0" || cell.hasAttribute("t") && cell.getAttribute("t") !== "n") continue;
      row.removeChild(cell);
      removed++;
    }
    // A row carrying only its position is optional after cleanup if following rows also have explicit positions.
    if (explicitRows && removed > previous && !row.hasChildNodes() && hasKnownAttributes(row, ["r"])) grid.removeChild(row);
  }
  return removed;
}
