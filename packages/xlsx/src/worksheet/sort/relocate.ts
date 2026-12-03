import type { Document, Element } from "@xmldom/xmldom";
import { formatWorkbookColumn, mapWorkbookPosition, type WorkbookRangeOrder } from "@quirekit/workbook";
import { child, children, rootOf, spreadNs } from "../../opc/xml";
import { appendOrdered, indexCells, indexRows } from "../positions";

const coordinateParts = new Map([
  ["hyperlinks", "原生超链接"], ["ignoredErrors", "忽略错误区域"], ["protectedRanges", "保护范围"],
  ["scenarios", "模拟方案"], ["smartTags", "智能标记"], ["cellWatches", "监视单元格"],
  ["sortState", "原生排序状态"], ["customSheetViews", "自定义视图"]
]);

/** @param worksheet - Source worksheet with its positional parts. @param managedTextLinks - Whether native links follow the saved inputs.
 * @param managedSort - Whether the native sort definition is represented by workbook metadata.
 * @returns Which original data needs additional sort support. */
export function xlsxSortRestriction(worksheet: Element, managedTextLinks = false, managedSort = false): string | undefined {
  const reasons = children(worksheet).flatMap(node => managedTextLinks && node.localName === "hyperlinks"
    || managedSort && node.localName === "sortState" ? [] : coordinateParts.get(node.localName ?? "") ?? []);
  return reasons.length ? reasons.join("、") : undefined;
}

/** @param document - Native source sheet. @param order - Exact cell-segment permutation in the sheet's current coordinates. */
export function reorderXlsxCells(document: Document, order: WorkbookRangeOrder): void {
  const data = child(rootOf(document, spreadNs, "worksheet"), "sheetData")!;
  const rows = indexRows(data);
  const moved: Array<{ column: number; row: number; cell: Element }> = [];
  const affected = new Map<number, Map<number, Element>>();
  const { sheetId, startRow, endRow, startColumn, endColumn } = order;
  // Detach the moved cells before installing any destination. Styles and string types travel with each native node.
  for (const [row, node] of rows) {
    if (row < startRow || row > endRow || order.axis === undefined && row === order.destinations[row - startRow]) continue;
    const cells = indexCells(node);
    for (const [column, cell] of cells) {
      if (column < startColumn || column > endColumn) continue;
      const before = { sheetId, row, column };
      const after = mapWorkbookPosition(before, order)!;
      if (after === before) continue;
      moved.push({ column: after.column, row: after.row, cell });
      cells.delete(column);
      node.removeChild(cell);
      affected.set(row, cells);
    }
  }
  for (const { row, column, cell } of moved) {
    const node = rows.get(row);
    const cells = affected.get(row) ?? (node ? indexCells(node) : new Map<number, Element>());
    cells.set(column, cell);
    affected.set(row, cells);
  }
  for (const [row, cells] of affected) {
    let node = rows.get(row);
    if (!node && cells.size === 0) continue;
    if (!node) {
      node = document.createElementNS(spreadNs, "row");
      rows.set(row, node);
    }
    node.setAttribute("r", String(row + 1));
    node.removeAttribute("spans");
    for (const [column, cell] of cells) cell.setAttribute("r", formatWorkbookColumn(column) + (row + 1));
    appendOrdered(node, cells);
  }
  appendOrdered(data, rows);
}
