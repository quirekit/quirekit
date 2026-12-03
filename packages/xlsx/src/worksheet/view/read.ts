import type { Element } from "@xmldom/xmldom";
import {
  copyWorkbookWorksheetView, defaultWorkbookWorksheetView, maximumWorkbookZoomPercent, minimumWorkbookZoomPercent,
  workbookColumns, workbookRows, type WorkbookFrozenPanes, type WorkbookViewAnchor, type WorkbookWorksheetView
} from "@quirekit/workbook";
import { child, children, isTrue } from "../../opc/xml";
import { isNormalXlsxView, primaryXlsxWorksheetView, xlsxViewCell } from "./coordinates";

/** @param view - Native view. @returns A supported leading pane or null for other kinds of splits. */
export function readXlsxFrozenPanes(view: Element): WorkbookFrozenPanes | null {
  const pane = child(view, "pane");
  if (!isNormalXlsxView(view) || isTrue(view.getAttribute("rightToLeft")) || isTrue(view.getAttribute("windowProtection"))) return null;
  if (!pane) return defaultWorkbookWorksheetView.freeze;
  if (pane.getAttribute("state") !== "frozen" || children(view, "pane").length !== 1 || child(view, "pivotSelection")) return null;
  const rows = Number(pane.getAttribute("ySplit") || 0);
  const columns = Number(pane.getAttribute("xSplit") || 0);
  if (!rows && !columns || !Number.isInteger(rows) || rows < 0 || rows >= workbookRows
    || !Number.isInteger(columns) || columns < 0 || columns >= workbookColumns) return null;
  try {
    const start = xlsxViewCell(view, "topLeftCell");
    const body = xlsxViewCell(pane, "topLeftCell");
    if (start && (rows > 0 && start.row > 0 || columns > 0 && start.column > 0)) return null;
    if (body && (body.row < rows || body.column < columns)) return null;
  } catch { return null; }
  return { rows, columns };
}

/** @param view - Primary sheet view. @returns Optional native position of its scrollable body. */
function scrollAnchor(view: Element): WorkbookViewAnchor | undefined {
  const pane = child(view, "pane");
  try { return (pane && xlsxViewCell(pane, "topLeftCell")) ?? xlsxViewCell(view, "topLeftCell"); }
  catch { return undefined; }
}

/** @param view - Imported worksheet view. @returns Supported normal zoom, using the standard default when absent. */
function zoomPercent(view: Element): number {
  const value = Number((isNormalXlsxView(view) && view.getAttribute("zoomScale")) || view.getAttribute("zoomScaleNormal"));
  return Number.isInteger(value) && value >= minimumWorkbookZoomPercent && value <= maximumWorkbookZoomPercent
    ? value : defaultWorkbookWorksheetView.zoomPercent;
}

/** @param root - Original worksheet. @returns The settings represented in the QuireKit normal view. */
export function readXlsxWorksheetView(root: Element): WorkbookWorksheetView | undefined {
  const primary = primaryXlsxWorksheetView(root);
  if (!primary) return;
  const freeze = readXlsxFrozenPanes(primary);
  const view = copyWorkbookWorksheetView({
    freeze: freeze ?? defaultWorkbookWorksheetView.freeze,
    showGridlines: !["0", "false"].includes(primary.getAttribute("showGridLines") ?? ""),
    showHeadings: !["0", "false"].includes(primary.getAttribute("showRowColHeaders") ?? ""),
    zoomPercent: zoomPercent(primary),
    scrollAnchor: freeze ? scrollAnchor(primary) : undefined
  });
  return view === defaultWorkbookWorksheetView ? undefined : view;
}

/** @param root - Original worksheet. @returns A reason its native panes cannot be replaced. */
export function xlsxFreezeRestriction(root: Element): string | undefined {
  const primary = primaryXlsxWorksheetView(root);
  if (primary && !readXlsxFrozenPanes(primary)) return "源文件含拆分窗格、非前缀冻结或专用视图。";
}
