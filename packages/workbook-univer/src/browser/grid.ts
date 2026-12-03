import { isWorkbookAxisMove, isWorkbookAxisSplice } from "@quirekit/workbook";
import { mountGridProjection } from "./mount";
import { gridPositionAtSheetStart, relocateGridPosition, worksheetGridPosition } from "./navigation";
import { revealAdjacentOutlineDetails } from "./presentation/outline/navigation";
import { requiresGridProjection, workbookGridFiltersChanged } from "./presentation/view/geometry";
import type { WorkbookGridReadingEffects } from "./presentation/viewport/types";
import type { WorkbookGrid, WorkbookGridOptions, WorkbookGridOverlayRange } from "./types";

/** @param options - Worksheet mount point and canonical workbook.
 * @returns Grid view that follows the workbook through structural transactions. */
export function mountWorkbookGrid(options: WorkbookGridOptions): WorkbookGrid {
  const { parent, workbook } = options;
  let drawings = options.projectDrawings?.() ?? options.drawings;
  let overlays: readonly WorkbookGridOverlayRange[] = [];
  let readingEffects: WorkbookGridReadingEffects | undefined;
  let locale = options.locale;
  let mounted = mountGridProjection({ ...options, drawings });
  const detach = workbook.subscribe(event => {
    const { receipt } = event;
    try {
      const next = options.projectDrawings?.(event) ?? drawings;
      if (!requiresGridProjection(event)) {
        if (next && next !== drawings) mounted.replaceDrawings(next);
        drawings = next;
        return;
      }
      const restored = receipt.restoredFromRevision !== undefined;
      const drawing = restored ? undefined : mounted.selectedDrawing();
      drawings = next;
      const axes = event.positionEdits?.filter(edit => isWorkbookAxisSplice(edit) || isWorkbookAxisMove(edit)) ?? [];
      const before = mounted.position();
      let position = relocateGridPosition(before, axes);
      const movedSelection = position.selection.range !== before.selection.range && axes.some(isWorkbookAxisMove);
      if (receipt.worksheetChanges) position = worksheetGridPosition(position, receipt.worksheetChanges, workbook.worksheets());
      if (restored) position = gridPositionAtSheetStart(position.selection.cell.sheetId);
      const dimension = receipt.dimensionChanges?.find(change => change.sheetId === position.selection.cell.sheetId);
      if (dimension && !axes.length) position = revealAdjacentOutlineDetails(position, dimension);
      const focus = parent.contains(parent.ownerDocument.activeElement);
      // The workbook session and history outlive this projection of the committed layout.
      mounted.destroy();
      mounted = mountGridProjection({ ...options, drawings, locale });
      mounted.restore(position, drawing, restored || Boolean(dimension) || movedSelection || workbookGridFiltersChanged(event));
      if (restored) overlays = [];
      mounted.setOverlayRanges?.(overlays);
      mounted.setReadingEffects?.(readingEffects);
      if (focus) mounted.focus();
    } catch (error) { options.onError(error); }
  });
  return {
    setLocale(next) {
      if (locale === next) return;
      locale = next;
      mounted.setLocale(next);
    },
    showSheet(sheetId) { mounted.showSheet(sheetId); },
    select(range, additional) { mounted.select(range, additional); },
    openColumnMenu(cell, x, y) { mounted.openColumnMenu(cell, x, y); },
    refreshFilters(sheetId) { mounted.refreshFilters(sheetId); },
    selectDrawing(id) { mounted.selectDrawing(id); },
    picturePlacement(cell, width, height) { return mounted.picturePlacement(cell, width, height); },
    clipboard(action, range, revision, axis) { return mounted.clipboard(action, range, revision, axis); },
    cancelClipboardCut() { mounted.cancelClipboardCut(); },
    fitDimension(axis, target, revision) { return mounted.fitDimension(axis, target, revision); },
    setOverlayRanges(ranges) {
      overlays = ranges;
      mounted.setOverlayRanges?.(ranges);
    },
    setReadingEffects(effects) {
      readingEffects = effects;
      mounted.setReadingEffects?.(effects);
    },
    focus() { mounted.focus(); },
    destroy() {
      detach();
      mounted.destroy();
    }
  };
}
