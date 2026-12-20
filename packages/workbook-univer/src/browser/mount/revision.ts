import { resolveActiveWorkbookWorksheet, workbookDimensionVisibilityOrOutlineChanged, workbookStructuredTableLayoutChanges } from "@quirekit/workbook";
import { gridPositionAtSheetStart } from "../navigation";
import type { bindGridCellImages } from "../presentation/image/bind";
import { revealAdjacentOutlineDetails } from "../presentation/outline/navigation";
import { invalidateGridPixels, refreshGridCellAppearance } from "../presentation/refresh";
import { requiresGridProjection } from "../presentation/view/geometry";
import { replayGridWorksheetVisibility } from "../presentation/view/worksheet";
import type { createGridMountPositions } from "./positions";
import type { bindGridMountPresentation } from "./presentation";
import type { GridMountContext } from "./types";

/** @param context - Mounted workbook projection. @param presentation - Consumers of workbook changes.
 * @param positions - Current worksheet and viewport authority. @param images - Native cell image observer.
 * @returns Detaches the single revision subscription for the mount. */
export function bindGridMountRevisions({ univer, univerAPI, options, state, replay }: GridMountContext,
  { workbook, decorations, replayRevision, conditionalBars, conditionalIcons, colorScales, centerAcross, cellAlignment, pivotLabels, checkboxes, comments, anchor, overlays, outline }:
    Pick<ReturnType<typeof bindGridMountPresentation>, "workbook" | "decorations" | "replayRevision" | "conditionalBars" | "conditionalIcons" | "colorScales"
      | "centerAcross" | "cellAlignment" | "pivotLabels" | "checkboxes" | "comments" | "anchor" | "overlays" | "outline">,
  { activeSheetId, position, restore, notify, refreshFilters }: Pick<ReturnType<typeof createGridMountPositions>, "activeSheetId" | "position" | "restore" | "notify" | "refreshFilters">,
  images: ReturnType<typeof bindGridCellImages>) {
  const { workbook: session } = options;
  return session.subscribe(event => {
    if (requiresGridProjection(event)) return;
    try {
      const worksheetChanges = event.receipt.worksheetChanges;
      let nextActive: string | undefined;
      if (worksheetChanges) {
        const active = activeSheetId();
        const visible = resolveActiveWorkbookWorksheet(active, worksheetChanges, session.worksheets());
        if (visible !== active) nextActive = visible;
        replay(() => replayGridWorksheetVisibility(univerAPI, workbook, worksheetChanges, nextActive));
      }
      // Capture the old geometry before any size, fold or filter changes in this transaction.
      const dimension = !nextActive && event.receipt.dimensionChanges?.find(change =>
        change.sheetId === activeSheetId() && workbookDimensionVisibilityOrOutlineChanged(change.before, change.after));
      const previous = dimension ? revealAdjacentOutlineDetails(position(), dimension) : undefined;
      decorations.update(event.changes, event.receipt.validationChanges);
      images.update(event.changes);
      centerAcross(event);
      cellAlignment(event);
      const restoredSelection = replay(() => replayRevision(event, state.ready && !state.drawings?.selected));
      const conditionalSheets = conditionalBars(event);
      for (const sheetId of colorScales(event)) conditionalSheets.add(sheetId);
      for (const sheetId of conditionalIcons(event)) conditionalSheets.add(sheetId);
      if (pivotLabels) for (const { before, after } of event.receipt.pivotChanges ?? []) {
        if (before) conditionalSheets.add(before.output.sheetId);
        if (after) conditionalSheets.add(after.output.sheetId);
      }
      if (conditionalSheets.size) refreshGridCellAppearance(univer, workbook, [...conditionalSheets]);
      if (nextActive) restore(gridPositionAtSheetStart(nextActive), undefined, true);
      else if (restoredSelection && !previous) notify();
      if (event.receipt.checkboxChanges) checkboxes.update(event.receipt.checkboxChanges);
      if (event.receipt.commentChanges) comments.update(event.receipt.commentChanges);
      const activeSheet = workbook.getActiveSheet().getSheetId();
      if (event.receipt.viewChanges?.some(({ sheetId, before, after }) =>
        sheetId === activeSheet && before.backgroundAssetId !== after.backgroundAssetId)) invalidateGridPixels(univer, workbook.getId());
      const filterSheets = new Set(event.filterChanges?.map(({ sheetId }) => sheetId));
      const tables = workbookStructuredTableLayoutChanges(event.receipt.structuredTableChanges);
      if (tables.length) {
        const affected = new Set(tables.map(({ before, after }) => (after ?? before)!.range.sheetId));
        refreshGridCellAppearance(univer, workbook, [...affected]);
        for (const sheetId of affected) filterSheets.add(sheetId);
      }
      if (dimension) {
        outline?.sync(true);
        filterSheets.add(dimension.sheetId);
      }
      for (const sheetId of filterSheets) refreshFilters(sheetId, previous?.selection.cell.sheetId === sheetId ? previous : undefined);
      anchor?.schedule();
      if (event.receipt.pivotChanges) overlays?.schedule();
      if (event.receipt.viewChanges || event.receipt.mergeChanges || event.receipt.dimensionChanges) {
        overlays?.schedule();
        outline?.schedule();
      }
    } catch (error) { options.onError(error); }
  });
}
