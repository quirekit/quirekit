import { LifecycleStages, LocaleService } from "@univerjs/core";
import type { WorkbookAddress } from "@quirekit/workbook";
import { bindGridClipboard } from "./clipboard";
import { bindGridContextMenu } from "./context-menu/bind";
import { bindGridMountInput } from "./mount/input";
import { createGridMountPositions } from "./mount/positions";
import { bindGridMountPresentation } from "./mount/presentation";
import { bindGridMountRevisions } from "./mount/revision";
import type { GridMountContext, GridMountState } from "./mount/types";
import { createGridUniverse, disposeGridUniverse, gridLocale } from "./preset";
import { mountGridDrawings } from "./presentation/drawing/mount";
import { fitGridDrawings, placeGridPicture } from "./presentation/drawing/viewport";
import { bindGridCellImages } from "./presentation/image/bind";
import { createMountedRowViews } from "./row-view/coordinates";
import { bindGridSelectionGesture } from "./selection-gesture";
import type { WorkbookGridLocale, WorkbookGridObject, WorkbookGridOptions } from "./types";

/**
 * Mounts Univer's worksheet canvas and in-cell editor below the QuireKit workbench.
 * @param host - Session and host hooks.
 * @returns Mounted grid with no independent write authority.
 */
export function mountGridProjection(host: WorkbookGridOptions) {
  const rows = createMountedRowViews(host.filterView?.rowProjection);
  const options = host.filterView?.rowProjection
    ? { ...host, filterView: { ...host.filterView, rowProjection: rows.read } } : host;
  const { parent, workbook: session } = options;
  if (host.filterView?.rowProjection) for (const sheet of session.worksheets()) rows.update(sheet.id);
  const surface = options.onOutlineProjection ? parent.ownerDocument.createElement("div") : parent;
  if (surface !== parent) {
    surface.style.position = "absolute";
    surface.style.inset = "0";
    parent.append(surface);
  }
  const { univer, univerAPI } = createGridUniverse(surface, session.isEditable(), options.locale);
  let releaseImages: (() => void) | undefined;
  try {
    const state: GridMountState = { ready: false, destroyed: false, replaying: false };
    /**
     * @param run - Changes to the visual projection initiated by the host.
     * @returns The result of applying the projection.
     */
    function replay<Result>(run: () => Result): Result {
      state.replaying = true;
      try { return run(); } finally { state.replaying = false; }
    }

    const context: GridMountContext = { univer, univerAPI, options, surface, state, replay };
    const presentation = bindGridMountPresentation(context);
    const { workbook, imageInputs, isTextEditing, decorations, tableStyles, pivotLabels, filters, anchor, overlays, outline, dimensions,
      autoRows, checkboxes, comments } = presentation;
    const positions = createGridMountPositions(context, presentation, rows.update);
    const { activeSelection, nativeListeners, releaseAxisMoves, releaseTextEditing } = bindGridMountInput(context, presentation, positions.notify);
    const images = bindGridCellImages(univer, workbook, options, imageInputs);
    releaseImages = images.dispose;
    const unsubscribe = bindGridMountRevisions(context, presentation, positions, images);
    const clipboard = bindGridClipboard(options, activeSelection, isTextEditing);
    const contextMenu = bindGridContextMenu(univerAPI, workbook, options, () => state.ready && !state.destroyed && !state.drawings?.selected, anchor?.bounds);
    const selectionGesture = bindGridSelectionGesture(univerAPI, workbook, options, () => state.ready && !state.destroyed && !state.replaying && !state.drawings?.selected);
    state.drawings = mountGridDrawings(univer, univerAPI, workbook, {
      ...options,
      ...(options.onDrawingSelection && {
        onDrawingSelection: selectedDrawing => {
          positions.drawingSelectionChanged();
          options.onDrawingSelection?.(selectedDrawing);
        }
      })
    }, positions.notify);
    const lifecycle = univerAPI.addEvent(univerAPI.Event.LifeCycleChanged, ({ stage }) => {
      if (stage >= LifecycleStages.Rendered) positions.renderReady();
    });
    if (univerAPI.getCurrentLifecycleStage() >= LifecycleStages.Rendered) positions.renderReady();

    return {
      /** @param locale - Interface language for this mounted projection. */
      setLocale(locale: WorkbookGridLocale) { univer.__getInjector().get(LocaleService).setLocale(gridLocale(locale)); },
      restore: positions.restore,
      refreshFilters: positions.refreshFilters,
      clipboard: clipboard.execute,
      cancelClipboardCut: clipboard.cancelCut,
      fitDimension: dimensions.fit,
      setOverlayRanges: overlays?.setRanges,
      setReadingEffects: overlays?.setReadingEffects,
      /** @returns Canonical object focus that can survive structural projection changes. */
      selectedDrawing() {
        const focus = state.drawings!.selected?.selection;
        return focus?.chartId ?? focus?.pictureId ?? focus?.shapeId;
      },
      /** @param cell - Placement origin. @param width - Source width. @param height - Source height. @returns A native frame. */
      picturePlacement(cell: WorkbookAddress, width: number, height: number) { return placeGridPicture(workbook, cell, width, height); },
      selectDrawing: positions.selectDrawing,
      /** @param resources - Committed drawing metadata and rendering resources. */
      replaceDrawings(resources: readonly WorkbookGridObject[]): void {
        replay(() => fitGridDrawings(workbook, resources));
        state.drawings!.replace(resources);
      },
      position: positions.position,
      showSheet: positions.showSheet,
      select: positions.select,
      /** @param cell - Column owning the visible heading button. @param x - Popup x in viewport pixels. @param y - Popup y in viewport pixels. */
      openColumnMenu(cell: WorkbookAddress, x: number, y: number) { contextMenu?.openColumn(cell, x, y); },
      /** Restores keyboard focus to the worksheet surface. */
      focus() { parent.focus({ preventScroll: true }); },
      /** Releases the current projection and its listeners. */
      destroy() {
        if (state.destroyed) return;
        state.destroyed = true;
        positions.clearPending();
        for (const listener of [...nativeListeners, lifecycle]) listener.dispose();
        anchor?.dispose();
        overlays?.dispose();
        outline?.dispose();
        unsubscribe();
        clipboard.dispose();
        dimensions.dispose();
        releaseAxisMoves();
        autoRows?.dispose();
        releaseImages?.();
        checkboxes.dispose();
        comments.dispose();
        decorations.dispose();
        pivotLabels?.dispose();
        tableStyles?.dispose();
        contextMenu?.dispose();
        selectionGesture?.();
        releaseTextEditing();
        state.drawings?.dispose();
        filters.dispose();
        disposeGridUniverse(univer);
        if (surface !== parent) surface.remove();
      }
    };
  } catch (error) {
    releaseImages?.();
    disposeGridUniverse(univer);
    if (surface !== parent) surface.remove();
    throw error;
  }
}
