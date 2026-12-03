import type { Document, Element } from "@xmldom/xmldom";
import {
  formatWorkbookColumn, isWorkbookAxisMove, isWorkbookCellShift, isWorkbookRangeOrder, mapWorkbookPosition, mapWorkbookAxisPosition, mapWorkbookAxisSpan,
  mapWorkbookMovedAxisPosition, mapWorkbookMovedAxisSpan, type WorkbookAxisMove, type WorkbookAxisSplice, type WorkbookPositionEdit, type WorkbookSheet
} from "@quirekit/workbook";
import { child, children, readIndex, rootOf, spreadNs } from "../opc/xml";
import { appendOrdered, indexCells, indexRows } from "./positions";
import { hasUnknownWorksheetExtensions } from "./filters/visibility";
import { reorderXlsxCells } from "./sort/relocate";
import { shiftXlsxCells } from "./cell-shift";
import { writeXlsxCopiedAxis } from "./copied-axis";
import { relocateWorksheetViews, worksheetViewRestriction } from "./view/relocate";

const positionParts = new Map([
  ["conditionalFormatting", "条件格式"], ["dataValidations", "数据验证"],
  ["tableParts", "结构化表"], ["mergeCells", "合并单元格"], ["drawing", "绘图或图表"],
  ["hyperlinks", "原生超链接"], ["rowBreaks", "行分页符"], ["colBreaks", "列分页符"],
  ["customSheetViews", "自定义视图"], ["ignoredErrors", "忽略错误区域"], ["protectedRanges", "保护范围"],
  ["scenarios", "模拟方案"], ["sortState", "排序状态"], ["smartTags", "智能标记"],
  ["cellWatches", "监视单元格"]
]);

/** @param worksheet - Native source worksheet. @param managedDrawing - Whether chart anchors use the workbook position model.
 * @param managedMerges - Whether merge rectangles use the workbook position model.
 * @param managedValidations - Whether validation targets and sources follow workbook moves.
 * @param managedConditional - Whether conditional format regions use workbook coordinates.
 * @param managedTextLinks - Whether native links can be regenerated from input and rule state.
 * @param managedSort - Whether native sort criteria follow workbook coordinates.
 * @param managedTables - Whether the active table catalog governs writes to native table positions.
 * @param managedPrintBreaks - Whether breaks can follow the saved print layout.
 * @returns Native parts that need additional support for regional and whole-axis position changes. */
export function worksheetPositionRestrictions(worksheet: Element, managedDrawing: boolean, managedMerges: boolean,
  managedValidations = false, managedConditional = false, managedTextLinks = false, managedSort = false, managedTables = false, managedPrintBreaks = false) {
  const axisOnly: string[] = [];
  const reasons = children(worksheet).flatMap(node => {
    if ((managedDrawing && node.localName === "drawing") || (managedMerges && node.localName === "mergeCells")
      || (managedValidations && node.localName === "dataValidations") || (managedConditional && node.localName === "conditionalFormatting")
      || (managedTextLinks && node.localName === "hyperlinks") || (managedSort && node.localName === "sortState")
      || (managedTables && node.localName === "tableParts")) return [];
    const reason = positionParts.get(node.localName ?? "");
    if (reason && (node.localName === "rowBreaks" || node.localName === "colBreaks")) {
      if (!managedPrintBreaks) axisOnly.push(reason);
      return [];
    }
    return reason ? [reason] : [];
  });
  const view = worksheetViewRestriction(worksheet);
  if (view) axisOnly.push(view);
  if (hasUnknownWorksheetExtensions(worksheet, managedValidations, managedConditional)) reasons.push("工作表扩展");
  return { cells: [...new Set(reasons)], axes: [...new Set([...reasons, ...axisOnly])] };
}

/** @param worksheet - Sheet holding native column records. @param edit - Validated column change. */
function relocateColumns(worksheet: Element, edit: WorkbookAxisSplice | WorkbookAxisMove): void {
  const cols = child(worksheet, "cols");
  if (!cols) return;
  for (const col of children(cols, "col")) {
    const first = readIndex(col, "min"), last = readIndex(col, "max");
    if (!first || !last || last < first) continue;
    const span = { first: first - 1, last: last - 1 };
    const intervals = isWorkbookAxisMove(edit) ? mapWorkbookMovedAxisSpan(span, edit) : mapWorkbookAxisSpan(span, edit);
    for (const interval of intervals) {
      const shifted = col.cloneNode(true) as Element;
      shifted.setAttribute("min", String(interval.first + 1));
      shifted.setAttribute("max", String(interval.last + 1));
      cols.insertBefore(shifted, col);
    }
    cols.removeChild(col);
  }
  const remaining = children(cols, "col");
  if (!remaining.length) worksheet.removeChild(cols);
  else if (isWorkbookAxisMove(edit)) {
    for (const column of remaining.sort((left, right) => readIndex(left, "min")! - readIndex(right, "min")!)) cols.appendChild(column);
  }
}

/** @param document - Native sheet retaining row and cell records. @param edits - Ordered positional edits for this sheet. */
export function relocateWorksheet(document: Document, edits: readonly WorkbookPositionEdit[]): void {
  const worksheet = rootOf(document, spreadNs, "worksheet");
  const data = child(worksheet, "sheetData")!;
  for (const edit of edits) {
    if (isWorkbookCellShift(edit)) {
      shiftXlsxCells(document, data, edit);
      continue;
    }
    if (isWorkbookRangeOrder(edit)) {
      reorderXlsxCells(document, edit);
      continue;
    }
    const rowEdit = edit.axis === "row";
    const moving = isWorkbookAxisMove(edit);
    /** @param position - Original worksheet axis index. @returns Final position or null if removed. */
    const map = (position: number) => moving ? mapWorkbookMovedAxisPosition(position, edit) : mapWorkbookAxisPosition(position, edit);
    // Read each element at its source position, then order by the rewritten positions after moves.
    for (const [row, node] of indexRows(data)) {
      const nextRow = rowEdit ? map(row) : row;
      if (nextRow === null) { data.removeChild(node); continue; }
      node.setAttribute("r", String(nextRow + 1));
      node.removeAttribute("spans");
      for (const [column, cell] of indexCells(node)) {
        const nextColumn = rowEdit ? column : map(column);
        if (nextColumn === null) node.removeChild(cell);
        else cell.setAttribute("r", formatWorkbookColumn(nextColumn) + (nextRow + 1));
      }
      if (moving && !rowEdit) appendOrdered(node, indexCells(node));
    }
    if (moving && rowEdit) appendOrdered(data, indexRows(data));
    if (!rowEdit) relocateColumns(worksheet, edit);
    if (!moving) {
      relocateWorksheetViews(worksheet, edit);
      if (edit.copy?.layout) writeXlsxCopiedAxis(worksheet, data, edit.copy.layout);
    }
  }
}

/** @param previous - Original file inputs. @param edits - Edits already applied to the native worksheet.
 * @returns Original inputs at their moved positions, for comparison with the final authored values. */
export function relocateWorksheetBaseline(previous: WorkbookSheet | undefined, edits: readonly WorkbookPositionEdit[]): WorkbookSheet | undefined {
  if (!previous || !edits.length) return previous;
  const { id } = previous;
  const cells = previous.cells.flatMap(cell => {
    let address = { sheetId: id, row: cell.row, column: cell.column };
    for (const edit of edits) {
      const mapped = mapWorkbookPosition(address, edit);
      if (mapped === null) return [];
      address = mapped;
    }
    return [{ ...cell, row: address.row, column: address.column }];
  });
  return { ...previous, cells };
}
