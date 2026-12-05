import type { WorkbookSnapshot } from "@quirekit/workbook";
import type { XlsxSlicerDrawingPart, XlsxSlicerDrawingSource, XlsxSlicerFrame } from "./types";
import { xlsxSlicerViewName } from "./write";

/** @param snapshot - Workbook with connected PivotTables. @returns Slicer views and fallback titles by worksheet. */
export function planXlsxSlicerDrawings(snapshot: WorkbookSnapshot) {
  const sheets = new Map<string, XlsxSlicerDrawingSource[]>();
  for (const table of snapshot.pivotTables ?? []) for (const group of table.slicers ?? []) for (const view of group.views) {
    const list = sheets.get(view.anchor.sheetId) ?? [];
    list.push({ view, caption: view.caption ?? table.cache.fields[group.field]! });
    sheets.set(view.anchor.sheetId, list);
  }
  return sheets;
}

/** @param views - Committed slicer views in one worksheet. @param original - Exclusively owned frames.
 * @param frameId - Allocator for new drawing IDs. @returns Native slicer frames and whether drawing bytes need replacement. */
export function planXlsxSlicerFrames(views: readonly XlsxSlicerDrawingSource[],
  original: readonly XlsxSlicerFrame[], frameId: () => number) {
  const byId = new Map(original.map(part => [part.id, part]));
  const parts: XlsxSlicerDrawingPart[] = views.map(({ view, caption }) => {
    const prior = byId.get(view.id);
    return { slicer: { id: view.id, name: xlsxSlicerViewName(view, prior), frameId: prior?.frameId ?? frameId(),
      order: prior?.order ?? Number.MAX_SAFE_INTEGER, anchor: view.anchor }, caption };
  });
  return { parts, changed: parts.length !== original.length
    || parts.some(({ slicer }) => JSON.stringify(slicer.anchor) !== JSON.stringify(byId.get(slicer.id)?.anchor)) };
}
