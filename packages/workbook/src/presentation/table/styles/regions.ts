import { workbookBorderSides } from "../../format";
import type { WorkbookBorderSide, WorkbookCellBorder, WorkbookCellFormat } from "../../types";
import type { WorkbookSourceTable, WorkbookTableStyleElement } from "./types";

/** @param index - Position within a repeating pair. @param end - Last logical position in the body.
 * @param first - Width of the first stripe. @param second - Width of the second stripe.
 * @returns Stripe index and its inclusive boundary, clamped to the body. */
function stripe(index: number, end: number, first: number, second: number): readonly [number, number, number] {
  const cycle = first + second, offset = index % cycle, start = index - offset;
  return offset < first ? [0, start, Math.min(end, start + first - 1)]
    : [1, start + first, Math.min(end, start + cycle - 1)];
}

/** @param table - Containing source table. @param row - Worksheet row. @param column - Worksheet column.
 * @returns Incremental table formatting in the standard precedence order. */
export function workbookTableCellStyle({ range, elements, header, totals }: WorkbookSourceTable,
  row: number, column: number): WorkbookCellFormat | null {
  const { startRow, endRow, startColumn, endColumn } = range;
  const top = startRow + Number(header), bottom = endRow - Number(totals);
  const format: WorkbookCellFormat = {};
  const appliedEdges: Partial<Record<WorkbookBorderSide, WorkbookCellBorder | null>> = {};
  /** @param element - Matched region. @param firstRow - Inclusive upper edge. @param lastRow - Inclusive lower edge.
   * @param firstColumn - Inclusive left edge. @param lastColumn - Inclusive right edge. */
  function apply(element: WorkbookTableStyleElement | undefined, firstRow: number, lastRow: number,
    firstColumn: number, lastColumn: number): void {
    if (!element) return;
    const { borders, ...fields } = element.format;
    // An outline is painted once at each rectangle boundary. Its inside borders are
    // independent of the outer edges and participate in the same precedence order.
    const edges = {
      top: row === firstRow ? borders?.top : element.horizontal,
      bottom: row === lastRow ? borders?.bottom : element.horizontal,
      left: column === firstColumn ? borders?.left : element.vertical,
      right: column === lastColumn ? borders?.right : element.vertical
    };
    Object.assign(format, fields);
    for (const side of workbookBorderSides) if (edges[side] !== undefined) appliedEdges[side] = edges[side];
  }
  apply(elements.wholeTable, startRow, endRow, startColumn, endColumn);
  if (row >= top && row <= bottom) {
    if (elements.firstColumnStripe || elements.secondColumnStripe) {
      const { firstColumnStripe, secondColumnStripe } = elements;
      const [band, first, last] = stripe(column - startColumn, endColumn - startColumn, firstColumnStripe?.size ?? 1, secondColumnStripe?.size ?? 1);
      apply(band === 0 ? firstColumnStripe : secondColumnStripe, top, bottom, first + startColumn, last + startColumn);
    }
    if (elements.firstRowStripe || elements.secondRowStripe) {
      const { firstRowStripe, secondRowStripe } = elements;
      const [band, first, last] = stripe(row - top, bottom - top, firstRowStripe?.size ?? 1, secondRowStripe?.size ?? 1);
      apply(band === 0 ? firstRowStripe : secondRowStripe, first + top, last + top, startColumn, endColumn);
    }
  }
  if (column === endColumn) apply(elements.lastColumn, startRow, endRow, column, column);
  if (column === startColumn) apply(elements.firstColumn, startRow, endRow, column, column);
  if (header && row === startRow) {
    apply(elements.headerRow, row, row, startColumn, endColumn);
    if (column === startColumn) apply(elements.firstHeaderCell, row, row, column, column);
    if (column === endColumn) apply(elements.lastHeaderCell, row, row, column, column);
  }
  if (totals && row === endRow) {
    apply(elements.totalRow, row, row, startColumn, endColumn);
    if (column === startColumn) apply(elements.firstTotalCell, row, row, column, column);
    if (column === endColumn) apply(elements.lastTotalCell, row, row, column, column);
  }
  const borders = Object.keys(appliedEdges).length;
  return borders || Object.keys(format).length ? { ...format, ...(borders && { borders: appliedEdges }) } : null;
}
