import type { Element } from "@xmldom/xmldom";
import { formatWorkbookColumn, type WorkbookAxisCopyLayout } from "@quirekit/workbook";
import { child, children, readIndex, spreadNs } from "../opc/xml";
import { appendOrdered, indexCells, indexRows } from "./positions";

/**
 * @param worksheet - Native worksheet after the structural gap has been opened.
 * @param data - Its cell data in the new coordinate space.
 * @param layout - Detached native style basis at the time of the copy.
 */
export function writeXlsxCopiedAxis(worksheet: Element, data: Element, layout: WorkbookAxisCopyLayout): void {
  const document = worksheet.ownerDocument!;
  const rows = indexRows(data);
  const changedCells = new Map<number, Map<number, Element>>();

  /** @param index - Zero-based output row. @returns The row node, allocating it for a copied style if needed. */
  function rowAt(index: number): Element {
    let row = rows.get(index);
    if (!row) {
      row = document.createElementNS(spreadNs, "row");
      row.setAttribute("r", String(index + 1));
      rows.set(index, row);
    }
    return row;
  }

  // Values and formula caches will be written from the committed workbook. Only the native style basis is installed here.
  for (const { index, appearance: { size, autoHeight, hidden, style } } of layout.rows ?? []) {
    const row = rowAt(index);
    if (size !== undefined) {
      row.setAttribute("ht", String(size * 3 / 4));
      if (!autoHeight) row.setAttribute("customHeight", "1");
    }
    if (hidden) row.setAttribute("hidden", "1");
    if (style !== undefined) {
      row.setAttribute("s", String(style));
      row.setAttribute("customFormat", "1");
    }
  }
  for (const { row, column, style } of layout.cells) {
    let cells = changedCells.get(row);
    if (!cells) {
      cells = indexCells(rowAt(row));
      changedCells.set(row, cells);
    }
    const cell = cells.get(column) ?? document.createElementNS(spreadNs, "c");
    cell.setAttribute("r", formatWorkbookColumn(column) + (row + 1));
    cell.setAttribute("s", String(style));
    cells.set(column, cell);
  }
  for (const [row, cells] of changedCells) appendOrdered(rowAt(row), cells);
  if (layout.rows?.length || layout.cells.length) appendOrdered(data, rows);

  if (!layout.columns?.length) return;
  const columns = child(worksheet, "cols") ?? document.createElementNS(spreadNs, "cols");
  if (!columns.parentNode) worksheet.insertBefore(columns, data);
  for (const { first, last, size, hidden, style } of layout.columns) {
    const column = document.createElementNS(spreadNs, "col");
    column.setAttribute("min", String(first + 1));
    column.setAttribute("max", String(last + 1));
    if (size !== undefined) {
      column.setAttribute("width", String(size));
      column.setAttribute("customWidth", "1");
    }
    if (hidden) column.setAttribute("hidden", "1");
    if (style !== undefined) column.setAttribute("style", String(style));
    columns.appendChild(column);
  }
  for (const column of children(columns, "col").sort((a, b) => readIndex(a, "min")! - readIndex(b, "min")!)) columns.appendChild(column);
}
