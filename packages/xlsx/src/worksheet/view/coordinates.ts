import type { Element } from "@xmldom/xmldom";
import { parseWorkbookRange, type WorkbookRange, type WorkbookViewAnchor } from "@quirekit/workbook";
import { child, children } from "../../opc/xml";

/** @param root - Native worksheet. @returns All saved views in their source order. */
export function xlsxWorksheetViews(root: Element): Element[] {
  const container = child(root, "sheetViews");
  return container ? children(container, "sheetView") : [];
}

/** @param root - Native worksheet. @returns The primary workbook window's view, when present. */
export function primaryXlsxWorksheetView(root: Element): Element | undefined {
  const views = xlsxWorksheetViews(root);
  return views.find(view => view.getAttribute("workbookViewId") === "0") ?? views[0];
}

/** @param view - Native worksheet view. @returns Whether it is the normal spreadsheet view. */
export function isNormalXlsxView(view: Element): boolean {
  const mode = view.getAttribute("view");
  return !mode || mode === "normal";
}

/** @param node - View or selection record. @param attribute - Reference attribute. @param sheetId - Worksheet identity.
 * @returns Ordered rectangles described by the coordinate attribute. */
export function xlsxViewReferences(node: Element, attribute: string, sheetId: string): WorkbookRange[] {
  const ref = (node.getAttribute(attribute) ?? "").trim();
  return ref ? ref.split(/\s+/u).map(range => parseWorkbookRange(sheetId, range)) : [];
}

/** @param node - Native view, pane or selection. @param attribute - Attribute containing an optional single cell.
 * @returns One logical coordinate without an absolute or relative formula interpretation. */
export function xlsxViewCell(node: Element, attribute: string): WorkbookViewAnchor | undefined {
  const [range, extra] = xlsxViewReferences(node, attribute, "");
  if (!range) return;
  if (extra || range.startRow !== range.endRow || range.startColumn !== range.endColumn) {
    throw new Error("工作表视图的位置必须为单个单元格。");
  }
  return { row: range.startRow, column: range.startColumn };
}
