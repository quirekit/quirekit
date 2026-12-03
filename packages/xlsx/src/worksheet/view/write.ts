import type { Element } from "@xmldom/xmldom";
import { defaultWorkbookWorksheetView, sameWorkbookWorksheetView, type WorkbookWorksheetView } from "@quirekit/workbook";
import { child, children, spreadNs } from "../../opc/xml";
import { isNormalXlsxView, primaryXlsxWorksheetView } from "./coordinates";
import { writeXlsxPane } from "./panes";

/** @param before - Original view. @param after - Committed view. @returns Whether native sheetView fields match. */
export function sameXlsxWorksheetView(before = defaultWorkbookWorksheetView, after = defaultWorkbookWorksheetView): boolean {
  if (before.backgroundAssetId === after.backgroundAssetId && before.printLayout === after.printLayout && before.namedViews === after.namedViews) return sameWorkbookWorksheetView(before, after);
  return sameWorkbookWorksheetView({ ...before, backgroundAssetId: after.backgroundAssetId, printLayout: after.printLayout, namedViews: after.namedViews }, after);
}

/** @param worksheet - Native worksheet root. @returns Its primary saved view, creating valid native containers if needed. */
function ensureView(worksheet: Element): Element {
  const source = primaryXlsxWorksheetView(worksheet);
  if (source) return source;
  const document = worksheet.ownerDocument!;
  let views = child(worksheet, "sheetViews");
  if (!views) {
    views = document.createElementNS(spreadNs, "sheetViews");
    const next = children(worksheet).find(node => !["sheetPr", "dimension"].includes(node.localName ?? ""));
    worksheet.insertBefore(views, next ?? null);
  }
  const view = document.createElementNS(spreadNs, "sheetView");
  view.setAttribute("workbookViewId", "0");
  views.appendChild(view);
  return view;
}

/** @param worksheet - Native root. @param before - Original supported settings. @param after - Committed supported settings. */
export function writeXlsxWorksheetView(
  worksheet: Element, before = defaultWorkbookWorksheetView, after: WorkbookWorksheetView = defaultWorkbookWorksheetView
): void {
  const view = ensureView(worksheet);
  if (!view.hasAttribute("workbookViewId")) view.setAttribute("workbookViewId", "0");
  if (before.showGridlines !== after.showGridlines) view.setAttribute("showGridLines", after.showGridlines ? "1" : "0");
  if (before.showHeadings !== after.showHeadings) view.setAttribute("showRowColHeaders", after.showHeadings ? "1" : "0");
  if (before.zoomPercent !== after.zoomPercent) {
    view.setAttribute("zoomScaleNormal", String(after.zoomPercent));
    if (isNormalXlsxView(view)) view.setAttribute("zoomScale", String(after.zoomPercent));
  }
  if (before.freeze.rows !== after.freeze.rows || before.freeze.columns !== after.freeze.columns
    || before.scrollAnchor?.row !== after.scrollAnchor?.row || before.scrollAnchor?.column !== after.scrollAnchor?.column) {
    writeXlsxPane(view, before, after);
  }
}

/** @param workbook - Native workbook root. @returns Whether a backing workbook view was added. */
export function ensurePrimaryWorkbookView(workbook: Element): boolean {
  const existing = child(workbook, "bookViews");
  if (existing && child(existing, "workbookView")) return false;
  const document = workbook.ownerDocument!;
  const views = existing ?? document.createElementNS(spreadNs, "bookViews");
  views.appendChild(document.createElementNS(spreadNs, "workbookView"));
  if (!existing) workbook.insertBefore(views, child(workbook, "sheets") ?? null);
  return true;
}
