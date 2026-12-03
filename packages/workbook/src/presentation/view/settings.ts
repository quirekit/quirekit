import { WorkbookError } from "../../model/error";
import { validateWorkbookAddress, workbookColumns, workbookRows } from "../../model/range";
import { mapWorkbookAxisPosition, workbookAxisLength } from "../../structure/map";
import type { WorkbookAxisSplice } from "../../structure/types";
import { workbookImageIdPattern } from "../image/asset";
import { copyWorkbookPrintLayout, relocateWorkbookPrintLayout, sameWorkbookPrintLayout } from "../print/settings";
import { copyWorkbookNamedViews, relocateWorkbookNamedViews, sameWorkbookNamedViews } from "./named/settings";
import type { WorkbookFrozenPanes, WorkbookViewAnchor, WorkbookWorksheetView, WorkbookWorksheetViewPatch } from "./types";

export const minimumWorkbookZoomPercent = 10;
export const maximumWorkbookZoomPercent = 400;
const backgroundImageId = new RegExp(workbookImageIdPattern, "u");

/** Normal view for sheets without authored settings. */
export const defaultWorkbookWorksheetView: WorkbookWorksheetView = Object.freeze({
  freeze: Object.freeze({ rows: 0, columns: 0 }), showGridlines: true, showHeadings: true, zoomPercent: 100
});

/** @param left - Earlier saved view. @param right - Proposed view. @returns Whether both produce the same saved view. */
export function sameWorkbookWorksheetView(
  left: WorkbookWorksheetView = defaultWorkbookWorksheetView, right: WorkbookWorksheetView = defaultWorkbookWorksheetView
): boolean {
  return left === right || (left.showGridlines === right.showGridlines && left.showHeadings === right.showHeadings
    && left.zoomPercent === right.zoomPercent && left.freeze.rows === right.freeze.rows && left.freeze.columns === right.freeze.columns
    && left.scrollAnchor?.row === right.scrollAnchor?.row && left.scrollAnchor?.column === right.scrollAnchor?.column
    && left.backgroundAssetId === right.backgroundAssetId && sameWorkbookPrintLayout(left.printLayout, right.printLayout)
    && sameWorkbookNamedViews(left.namedViews, right.namedViews));
}

/** @param origin - Existing viewport destination. @param freeze - Frozen prefix.
 * @returns Body anchor only when it adds a separate scroll position. */
function effectiveScrollAnchor(origin: WorkbookViewAnchor | undefined, freeze: WorkbookFrozenPanes): WorkbookViewAnchor | undefined {
  if (!origin) return;
  const row = Math.max(freeze.rows, origin.row);
  const column = Math.max(freeze.columns, origin.column);
  if (row > freeze.rows || column > freeze.columns) return Object.freeze({ row, column });
}

/** @param view - Candidate or imported worksheet view. @returns Valid immutable settings detached from their source. */
export function copyWorkbookWorksheetView(view: WorkbookWorksheetView): WorkbookWorksheetView {
  const { freeze, showGridlines, showHeadings, zoomPercent, scrollAnchor, backgroundAssetId, printLayout, namedViews } = view;
  if (!freeze || !Number.isInteger(freeze.rows) || freeze.rows < 0 || freeze.rows >= workbookRows
    || !Number.isInteger(freeze.columns) || freeze.columns < 0 || freeze.columns >= workbookColumns
    || typeof showGridlines !== "boolean" || typeof showHeadings !== "boolean"
    || !Number.isInteger(zoomPercent) || zoomPercent < minimumWorkbookZoomPercent || zoomPercent > maximumWorkbookZoomPercent) {
    throw new WorkbookError("invalid-input", "The worksheet view needs valid frozen rows and columns, visibility flags and a zoom from 10 to 400 percent.");
  }
  if (scrollAnchor) validateWorkbookAddress(scrollAnchor);
  if (backgroundAssetId !== undefined && (typeof backgroundAssetId !== "string" || !backgroundImageId.test(backgroundAssetId))) {
    throw new WorkbookError("invalid-input", "The worksheet background needs a valid image asset ID.");
  }
  const anchor = effectiveScrollAnchor(scrollAnchor, freeze);
  const savedViews = copyWorkbookNamedViews(namedViews);
  const result = Object.freeze({ freeze: Object.freeze({ rows: freeze.rows, columns: freeze.columns }), showGridlines, showHeadings,
    zoomPercent, ...(anchor && { scrollAnchor: anchor }), ...(backgroundAssetId && { backgroundAssetId }),
    ...(savedViews && { namedViews: savedViews }),
    ...(printLayout !== undefined && { printLayout: copyWorkbookPrintLayout(printLayout) }) });
  return sameWorkbookWorksheetView(result) ? defaultWorkbookWorksheetView : result;
}

/** @param before - View in the draft at this point. @param patch - Explicit changes. @returns Detached updated view. */
export function patchWorkbookWorksheetView(before: WorkbookWorksheetView, patch: WorkbookWorksheetViewPatch): WorkbookWorksheetView {
  return copyWorkbookWorksheetView({ ...before, ...patch });
}

/** @param view - Worksheet view at the previous coordinates. @param splice - One positional edit.
 * @returns Frozen prefix and saved body anchor at the new coordinates. */
export function relocateWorkbookWorksheetView(view: WorkbookWorksheetView, splice: WorkbookAxisSplice): WorkbookWorksheetView {
  const key = splice.axis === "row" ? "rows" : "columns";
  const count = view.freeze[key];
  const limit = workbookAxisLength(splice.axis) - 1;
  let next = count;
  if (splice.index < count) {
    next = splice.kind === "insert" ? Math.min(limit, count + splice.count)
      : count - Math.min(splice.count, count - splice.index);
  }
  const frozen = count === next ? view.freeze : { ...view.freeze, [key]: next };
  const anchor = view.scrollAnchor;
  const printLayout = relocateWorkbookPrintLayout(view.printLayout, splice);
  if (frozen === view.freeze && !anchor && printLayout === view.printLayout && !view.namedViews) return view;
  const scrollAnchor = anchor && {
    ...anchor, [splice.axis]: Math.min(limit, mapWorkbookAxisPosition(anchor[splice.axis], splice) ?? splice.index)
  };
  return copyWorkbookWorksheetView({ ...view, freeze: frozen, scrollAnchor, printLayout, namedViews: relocateWorkbookNamedViews(view.namedViews, splice) });
}
