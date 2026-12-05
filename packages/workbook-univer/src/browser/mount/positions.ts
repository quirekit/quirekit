import { BooleanNumber } from "@univerjs/core";
import { IRenderManagerService, SheetSkeletonManagerService } from "@univerjs/preset-sheets-core";
import { formatWorkbookRange, validateWorkbookRange, workbookTransactionCommandLimit, type WorkbookAddress, type WorkbookRange, type WorkbookViewAnchor } from "@quirekit/workbook";
import { gridPositionAtSheetStart } from "../navigation";
import { refreshGridCellAppearance } from "../presentation/refresh";
import { displayGridCell, projectGridSelection } from "../row-view/coordinates";
import { revealGridDrawing } from "../presentation/drawing/viewport";
import { bindGridCellCursor } from "../presentation/viewport/cursor";
import { readGridScrollAnchor, scrollGridToAnchor } from "../presentation/viewport/scroll";
import { visibleGridPosition } from "../presentation/viewport/visibility";
import { extendGridTo, readGridSelection, replayGridSelection, revealGridCell } from "../selection";
import type { WorkbookGridPosition } from "../types";
import type { bindGridMountPresentation } from "./presentation";
import type { GridMountContext } from "./types";

/** @param context - Workbench and native viewport. @param presentation - Services observing geometry changes.
 * @param updateRows - Installs a new local row order.
 * @returns Worksheet and drawing navigation without changing authored cells or creating history. */
export function createGridMountPositions({ univer, univerAPI, options, state, replay }: GridMountContext,
  { workbook, anchor, overlays, outline, dimensions, autoRows, filters, filteredRows }:
    Pick<ReturnType<typeof bindGridMountPresentation>, "workbook" | "anchor" | "overlays" | "outline" | "dimensions" | "autoRows" | "filters" | "filteredRows">, updateRows: (sheetId: string) => boolean) {
  const { parent, workbook: session } = options;
  const injector = univer.__getInjector();
  let pendingNavigation: (() => void) | undefined;
  let pendingPosition: WorkbookGridPosition | undefined;
  let lastSelection = "";
  const visited = new Set<string>();

  /** Delivers selection changes without touching content or taking a snapshot. */
  function notify(): void {
    if (!state.ready || state.destroyed || state.replaying) return;
    outline?.sync();
    anchor?.schedule();
    if (state.drawings?.selected?.anchor.sheetId === workbook.getActiveSheet().getSheetId()) return;
    state.drawings?.clear();
    const current = projectGridSelection(options.filterView, readGridSelection(workbook.getActiveSheet()), "source");
    const key = JSON.stringify(current);
    if (lastSelection !== key) {
      lastSelection = key;
      overlays?.scheduleHighlight();
      options.onSelection(current);
    }
  }

  /** @param run - Navigation using the current render's selection and scroll controllers. */
  function navigate(run: () => void): void {
    if (!state.ready) { pendingNavigation = run; return; }
    run();
  }

  /** @param viewport - Current body anchor, or the one loaded from the file on the first visit. */
  function restoreViewport(viewport?: WorkbookViewAnchor): void {
    const sheet = workbook.getActiveSheet();
    const id = sheet.getSheetId();
    const view = session.worksheetView(id);
    const anchor = viewport ?? (visited.has(id) ? undefined : view.scrollAnchor);
    visited.add(id);
    if (anchor) scrollGridToAnchor(univerAPI, workbook.getId(), sheet, anchor);
  }

  /** Publishes the grid only after Univer has registered the render-stage controllers. */
  function renderReady(): void {
    queueMicrotask(() => {
      if (state.destroyed || state.ready) return;
      state.ready = true;
      dimensions.bindPermission();
      const releaseCursor = bindGridCellCursor(univer, workbook.getId());
      if (releaseCursor) univer.onDispose(releaseCursor);
      const navigate = pendingNavigation;
      pendingNavigation = undefined;
      try { if (navigate) navigate(); else restoreViewport(); } catch (error) { options.onError(error); }
      notify();
      autoRows?.schedule();
      overlays?.schedule();
    });
  }

  /** @param position - Cell rectangle, primary cell, and optional existing scroll anchor.
   * @param drawingIds - Object focus to keep if it remains on the restored worksheet.
   * @param showVisible - Whether a dimension edit should relocate hidden anchors. */
  function restore(position: WorkbookGridPosition, drawingIds: readonly string[] = [], showVisible = false): void {
    const display = { ...position, selection: projectGridSelection(options.filterView, position.selection, "display") };
    const { selection: { range, ranges }, viewport } = display;
    const sheet = workbook.getSheetBySheetId(range.sheetId);
    if (!sheet) throw new Error("找不到要定位的工作表。");
    if (sheet.getSheet().isSheetHidden() === BooleanNumber.TRUE) throw new Error("目标工作表已隐藏，请先取消隐藏。");
    formatWorkbookRange(range);
    let row = Math.max(range.endRow, viewport?.row ?? 0), column = Math.max(range.endColumn, viewport?.column ?? 0);
    if (ranges) for (const area of ranges) {
      if (area.sheetId !== range.sheetId) throw new Error("请在同一张工作表内选择区域。");
      formatWorkbookRange(area);
      row = Math.max(row, area.endRow);
      column = Math.max(column, area.endColumn);
    }
    if (!state.ready) pendingPosition = position;
    navigate(() => {
      pendingPosition = undefined;
      state.drawings?.clear();
      workbook.setActiveSheet(sheet);
      replay(() => extendGridTo(sheet, row, column));
      const next = showVisible ? visibleGridPosition(display, sheet.getSheet(), filteredRows(range.sheetId)) : display;
      restoreViewport(next.viewport);
      replayGridSelection(univerAPI, workbook.getId(), sheet, next.selection);
      // Keep surrounding data in view if the anchor is already visible.
      if (!next.viewport) revealGridCell(univerAPI, workbook.getId(), sheet, next.selection.cell.row, next.selection.cell.column);
      notify();
      const drawings = drawingIds.flatMap(id => {
        const drawing = state.drawings?.drawing(id);
        return drawing?.anchor.sheetId === range.sheetId ? [drawing] : [];
      });
      if (drawings.length) state.drawings?.select(drawings);
    });
  }

  /** @returns Canonical selected cells and the current visual scroll anchor. */
  function position(): WorkbookGridPosition {
    if (pendingPosition) return pendingPosition;
    const sheet = workbook.getActiveSheet();
    const current = projectGridSelection(options.filterView, readGridSelection(sheet), "source");
    const first = state.ready ? readGridScrollAnchor(sheet) : undefined;
    return { selection: current, viewport: first ? { sheetId: current.range.sheetId, ...first } : undefined };
  }

  /** @param sheetId - Worksheet whose filter conditions or display visibility changed. */
  function refreshFilters(sheetId: string): void {
    const active = state.ready && workbook.getActiveSheet().getSheetId() === sheetId;
    const previous = active ? position() : undefined;
    const reordered = updateRows(sheetId);
    if (reordered) refreshGridCellAppearance(univer, workbook, [sheetId]);
    const visibilityChanged = filters.setRows(sheetId, filteredRows(sheetId));
    if (visibilityChanged || reordered) {
      const manager = injector.get(IRenderManagerService).getRenderUnitById(workbook.getId())?.with(SheetSkeletonManagerService);
      if (visibilityChanged) manager?.makeDirty({ sheetId });
      if (previous) {
        // Update native row geometry before remapping scroll and selection to surviving logical cells.
        const selected = state.drawings?.selectedIds;
        if (visibilityChanged) replay(() => manager?.setCurrent({ sheetId }));
        restore(previous, selected, true);
        outline?.schedule();
        autoRows?.schedule();
        anchor?.schedule();
      }
    }
    overlays?.refreshFilters();
  }

  /** @param id - Object to reveal through the current worksheet view. */
  function selectDrawing(id: string): void {
    navigate(() => {
      const drawing = state.drawings!.drawing(id);
      if (!drawing) return;
      if (workbook.getSheetBySheetId(drawing.anchor.sheetId)?.getSheet().isSheetHidden() === BooleanNumber.TRUE) {
        options.onError(new Error("目标工作表已隐藏，请先取消隐藏。"));
        return;
      }
      state.drawings!.clear();
      revealGridDrawing(univerAPI, workbook, drawing.anchor);
      state.drawings!.select([drawing]);
      parent.focus({ preventScroll: true });
    });
  }

  /** @returns Whether the current worksheet's drawings took focus. */
  function selectAllDrawings(): boolean {
    if (!state.ready || !state.drawings?.selectAll(workbook.getActiveSheet().getSheetId())) return false;
    parent.focus({ preventScroll: true });
    return true;
  }

  /** @param sheetId - Identity of the worksheet to activate. */
  function showSheet(sheetId: string) {
    const sheet = workbook.getSheetBySheetId(sheetId);
    if (!sheet) throw new Error("找不到要切换的工作表。");
    if (sheet.getSheet().isSheetHidden() === BooleanNumber.TRUE) throw new Error("目标工作表已隐藏，请先取消隐藏。");
    pendingPosition = state.ready ? undefined : gridPositionAtSheetStart(sheetId);
    navigate(() => {
      pendingPosition = undefined;
      state.drawings?.clear();
      workbook.setActiveSheet(sheet);
      restoreViewport();
      notify();
    });
  }
  /** @param range - Rectangle to activate through the current grid. @param additional - Other selected areas. */
  function select(range: WorkbookRange, additional: readonly WorkbookRange[] = []) {
    if (additional.length >= workbookTransactionCommandLimit) throw new Error("选中的区域过多，请缩小选区后重试。");
    restore({ selection: { range, cell: { sheetId: range.sheetId, row: range.startRow, column: range.startColumn },
      ...(additional.length && { ranges: [range, ...additional] }) } });
  }

  /** @param end - Canonical target on the active worksheet. @returns Whether the active cell and new focus rectangle were accepted. */
  function extendSelectionTo(end: WorkbookAddress): boolean {
    const sheet = workbook.getActiveSheet();
    if (!state.ready || state.destroyed || sheet.getSheetId() !== end.sheetId || state.drawings?.selected) return false;
    validateWorkbookRange({ sheetId: end.sheetId, startRow: end.row, endRow: end.row, startColumn: end.column, endColumn: end.column });
    // Build one rectangle in the displayed row order, then let selection publication map it back to workbook coordinates.
    const cell = readGridSelection(sheet).cell;
    const target = displayGridCell(options, end);
    const first = sheet.getSheet().getCellInfoInMergeData(cell.row, cell.column);
    const last = sheet.getSheet().getCellInfoInMergeData(target.row, target.column);
    const range = { sheetId: end.sheetId, startRow: Math.min(first.startRow, last.startRow), startColumn: Math.min(first.startColumn, last.startColumn),
      endRow: Math.max(first.endRow, last.endRow), endColumn: Math.max(first.endColumn, last.endColumn) };
    replay(() => extendGridTo(sheet, range.endRow, range.endColumn));
    replayGridSelection(univerAPI, workbook.getId(), sheet, { range, cell });
    revealGridCell(univerAPI, workbook.getId(), sheet, target.row, target.column);
    notify();
    return true;
  }

  return {
    renderReady, notify, restore, position, refreshFilters, selectDrawing, selectAllDrawings, showSheet, select, extendSelectionTo,
    /** Clears the cell selection notification when a drawing acquires focus. */
    drawingSelectionChanged(): void {
      lastSelection = "";
      anchor?.schedule();
      overlays?.scheduleHighlight();
    },
    /** @returns Sheet designated by pending navigation or visible at the moment. */
    activeSheetId(): string { return pendingPosition?.selection.cell.sheetId ?? workbook.getActiveSheet().getSheetId(); },
    /** Discards navigation awaiting a renderer during teardown. */
    clearPending(): void { pendingNavigation = undefined; pendingPosition = undefined; }
  };
}
