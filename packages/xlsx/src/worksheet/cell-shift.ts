import type { Document, Element } from "@xmldom/xmldom";
import { formatWorkbookColumn, mapWorkbookPosition, workbookCellShiftWriteRange, type WorkbookCellShift } from "@quirekit/workbook";
import { spreadNs } from "../opc/xml";
import { appendOrdered, indexCells, indexRows } from "./positions";

/** @param document - Original worksheet XML. @param data - Worksheet sheetData. @param shift - Accepted regional cell edit. */
export function shiftXlsxCells(document: Document, data: Element, shift: WorkbookCellShift): void {
  const rows = indexRows(data);
  const scope = workbookCellShiftWriteRange(shift);
  const affected = new Map<number, Map<number, Element>>();
  const moved: Array<{ row: number; column: number; node: Element }> = [];

  // Separate source nodes from their targets before installing any destination, including styled blanks.
  for (const [row, element] of rows) {
    if (row < scope.startRow || row > scope.endRow) continue;
    const cells = indexCells(element);
    for (const [column, node] of cells) {
      if (column < scope.startColumn || column > scope.endColumn) continue;
      cells.delete(column);
      element.removeChild(node);
      const next = mapWorkbookPosition({ sheetId: shift.sheetId, row, column }, shift);
      if (next) moved.push({ row: next.row, column: next.column, node });
      affected.set(row, cells);
    }
  }
  for (const { row, column, node } of moved) {
    const element = rows.get(row);
    const cells = affected.get(row) ?? (element ? indexCells(element) : new Map<number, Element>());
    cells.set(column, node);
    affected.set(row, cells);
  }
  if (!affected.size) return;

  // Inserting sparse rows while keeping existing row records also preserves their physical heights.
  for (const [row, cells] of affected) {
    const element = rows.get(row) ?? document.createElementNS(spreadNs, "row");
    rows.set(row, element);
    element.removeAttribute("spans");
    for (const [column, cell] of cells) cell.setAttribute("r", formatWorkbookColumn(column) + (row + 1));
    appendOrdered(element, cells);
  }
  for (const [row, element] of rows) if (!element.hasAttribute("r")) element.setAttribute("r", String(row + 1));
  appendOrdered(data, rows);
}
