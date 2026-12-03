import type { Univer } from "@univerjs/core";
import { IRenderManagerService } from "@univerjs/preset-sheets-core";
import { SheetSkeletonService } from "@univerjs/sheets";
import { workbookFilterVisibilityChanged, workbookRowVisibilityChanged, workbookStructuredTableLayoutChanges, type WorkbookRevisionEvent } from "@quirekit/workbook";
import type { UniverGridWorkbook } from "../types";

/** @param event - Published workbook change. @returns Whether values in numeric conditional ranges may need recomputing. */
export function gridConditionalValuesChanged(event: WorkbookRevisionEvent): boolean {
  return event.changes.some(change => change.before !== change.after) || Boolean(event.positionEdits?.length
    || event.receipt.recalculation || event.receipt.calculationSettingsChange || event.receipt.externalLinksChanged || event.receipt.definedNameChanges?.length
    || event.filterChanges?.some(({ before, after }) => workbookFilterVisibilityChanged(before, after))
    || event.receipt.dimensionChanges?.some(({ before, after }) => workbookRowVisibilityChanged(before, after))
    || workbookStructuredTableLayoutChanges(event.receipt.structuredTableChanges).length);
}

/** @param univer - Mounted grid runtime. @param grid - Workbook projection. @param sheetIds - Sheets with different painted cell decorations. */
export function refreshGridCellAppearance(univer: Univer, grid: UniverGridWorkbook, sheetIds: readonly string[]): void {
  if (!sheetIds.length) return;
  const unitId = grid.getId();
  const injector = univer.__getInjector();
  const skeletons = injector.get(SheetSkeletonService);
  for (const sheetId of sheetIds) skeletons.getSkeleton(unitId, sheetId)?.resetCache();
  if (sheetIds.includes(grid.getActiveSheet().getSheetId())) invalidateGridPixels(univer, unitId);
}

/** @param univer - Mounted grid runtime. @param unitId - Grid workbook instance receiving new pixels. */
export function invalidateGridPixels(univer: Univer, unitId: string): void {
  const render = univer.__getInjector().get(IRenderManagerService).getRenderUnitById(unitId);
  render?.mainComponent?.makeDirty(true);
  render?.scene.getViewports().forEach(viewport => viewport.markDirty(true));
  render?.scene.makeDirty(true);
}
