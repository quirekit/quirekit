import type { Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { getViewportByCell, IRenderManagerService } from "@univerjs/preset-sheets-core";
import type { WorkbookAutoFilter, WorkbookRowProjection, WorkbookSourceTable } from "@quirekit/workbook";
import type { UniverGridWorkbook, UniverGridWorksheet, WorkbookGridOptions, WorkbookGridOverlayProjection, WorkbookGridOverlayRange, WorkbookGridRectangle } from "../../types";
import { gridPaneIntervals, readGridViewportProjection } from "./coordinates";
import { projectGridFilterHeaders } from "./filter-headers";
import { projectGridPivotButtons } from "../pivot/buttons";
import { projectGridPivotFieldHeaders } from "../pivot/headers";
import { projectGridPivotSlicers } from "../pivot/slicer";
import { projectReadingView } from "./reading";
import type { GridViewportFrame, WorkbookGridPivotSlicerSource, WorkbookGridReadingEffects } from "./types";

/** @param univer - Active sheet renderer. @param api - Native events. @param workbook - Projected workbook.
 * @param options - Grid mount point and overlay listeners. @param ready - Whether the canvas is installed.
 * @param cellFocused - Whether the active cell owns selection focus.
 * @returns An optional frame-bounded viewport observer for ranges and local display effects. */
export function bindGridRangeProjection(univer: Univer, api: FUniver, workbook: UniverGridWorkbook, options: WorkbookGridOptions,
  ready: () => boolean, cellFocused: () => boolean) {
  const { parent, onOverlayProjection, onFilterHeaderProjection, onReadingProjection, onPivotButtons, onPivotFieldHeaders, onPivotSlicers } = options;
  const owner = parent.ownerDocument.defaultView;
  if (!owner || !onOverlayProjection && !onFilterHeaderProjection && !onReadingProjection && !onPivotButtons && !onPivotFieldHeaders && !onPivotSlicers) return;
  const renders = univer.__getInjector().get(IRenderManagerService);
  let ranges: readonly WorkbookGridOverlayRange[] = [];
  let reading: WorkbookGridReadingEffects | undefined;
  let frame: number | undefined;
  let hadVisible = false;
  let hadReading = false;
  let lastHeader = "null";
  let lastPivotButtons = "[]";
  let lastPivotFields = "[]";
  let lastSlicers = "[]";
  let pivotCatalog: ReturnType<WorkbookGridOptions["workbook"]["pivotTables"]> | undefined;
  const slicersBySheet = new Map<string, WorkbookGridPivotSlicerSource[]>();
  let lastFilter: WorkbookAutoFilter | null = null;
  let filteredColumns: ReadonlySet<number> = new Set();
  let sourceFilters = new WeakMap<readonly WorkbookSourceTable[], ReturnType<typeof readTableFilters>>();

  /** @param tables - Active worksheet's stable table layouts. @returns Visible button criteria at this revision. */
  function readTableFilters(tables: readonly WorkbookSourceTable[]) {
    return tables.flatMap(table => {
      const filter = options.filterView?.read(table.range.sheetId, table) ?? table.filter?.value;
      return filter ? [{ range: filter.range, filtered: new Set(filter.columns.map(entry => entry.column)),
        hidden: new Set(table.filter?.hiddenButtons) }] : [];
    });
  }

  /** @param sheet - Current worksheet in the native grid. @returns Its camera and one coordinate conversion. */
  function readFrame(sheet: UniverGridWorksheet): GridViewportFrame | undefined {
    const render = renders.getRenderUnitById(workbook.getId());
    const canvas = render?.engine.getCanvasElement();
    if (!render || !canvas) return;
    const { scene } = render;
    const worksheet = sheet.getSheet();
    const { startRow, startColumn } = worksheet.getFreeze();
    const main = getViewportByCell(Math.max(0, startRow), Math.max(0, startColumn), scene, worksheet);
    const clip = readGridViewportProjection(parent, canvas, scene, main);
    if (clip) return { sheet, scene, canvas, clip };
  }

  /** Schedules one geometry observation using the latest registered ranges. */
  function schedule(): void {
    if (frame !== undefined || !reading && !hadReading && !ranges.length && !hadVisible && !onFilterHeaderProjection && !onPivotButtons && !onPivotFieldHeaders && !onPivotSlicers) return;
    frame = owner!.requestAnimationFrame(() => {
      frame = undefined;
      try {
        const sheet = ready() ? workbook.getActiveSheet() : undefined;
        const id = sheet?.getSheetId();
        const requested = ranges.filter(({ range }) => range.sheetId === id);
        const filter = onFilterHeaderProjection && id ? options.filterView?.read(id) ?? options.workbook.autoFilter(id) : null;
        const tables = onFilterHeaderProjection && id ? options.workbook.structuredTableLayouts(id) : undefined;
        const tableFilters = tables ? sourceFilters.get(tables) ?? readTableFilters(tables) : undefined;
        if (tables && tableFilters && !sourceFilters.has(tables)) sourceFilters.set(tables, tableFilters);
        const catalog = (onPivotButtons || onPivotFieldHeaders || onPivotSlicers) ? options.workbook.pivotTables() : undefined;
        const changedCatalog = onPivotSlicers && pivotCatalog !== catalog;
        if (changedCatalog) {
          pivotCatalog = catalog;
          slicersBySheet.clear();
          for (const table of catalog ?? []) for (const group of table.slicers ?? []) for (const view of group.views) {
            const list = slicersBySheet.get(view.anchor.sheetId) ?? [];
            list.push({ table, group, view });
            slicersBySheet.set(view.anchor.sheetId, list);
          }
        }
        const slicers = id ? slicersBySheet.get(id) : undefined;
        const pivots = (onPivotButtons || onPivotFieldHeaders) && id ? catalog?.filter(table => table.output.sheetId === id) ?? [] : [];
        const expandable = onPivotButtons ? pivots.filter(table => table.showExpandCollapse !== false) : [];
        const geometry = sheet && (requested.length || filter || tableFilters?.length || reading || pivots.length || slicers?.length) ? readFrame(sheet) : undefined;
        if (onPivotSlicers) {
          const placed = geometry && slicers ? projectGridPivotSlicers(geometry, slicers) : [];
          const key = JSON.stringify(placed.map(({ view, frame, visible }) => [view.id, frame, visible]));
          if (lastSlicers !== key || changedCatalog && placed.length) {
            lastSlicers = key;
            onPivotSlicers(placed);
          }
        }
        const pivotButtons = geometry && expandable.length ? projectGridPivotButtons(geometry, expandable) : [];
        const pivotKey = JSON.stringify(pivotButtons);
        if (pivotKey !== lastPivotButtons) {
          lastPivotButtons = pivotKey;
          onPivotButtons?.(pivotButtons);
        }
        if (onPivotFieldHeaders) {
          const fields = geometry && pivots.length ? projectGridPivotFieldHeaders(geometry, pivots) : [];
          const key = JSON.stringify(fields);
          if (key !== lastPivotFields) {
            lastPivotFields = key;
            onPivotFieldHeaders(fields);
          }
        }
        const visible = geometry && requested.length ? projectRangeOverlays(geometry, requested, id ? options.filterView?.rowProjection?.(id) : undefined) : [];
        if (visible.length || hadVisible) onOverlayProjection?.(visible);
        hadVisible = visible.length > 0;
        const readingProjection = geometry && reading ? projectReadingView(geometry, reading, cellFocused()) : null;
        if (readingProjection || hadReading) onReadingProjection?.(readingProjection);
        hadReading = Boolean(readingProjection);
        if (filter !== lastFilter) {
          lastFilter = filter;
          filteredColumns = new Set(filter?.columns.map(item => item.column));
        }
        let header = geometry && filter && !filter.advanced ? projectGridFilterHeaders(geometry, filter.range, filteredColumns) : null;
        if (geometry && tableFilters?.length) {
          let firstRange = header?.range;
          const buttons = [...header?.columns ?? []];
          const occupied = new Set(buttons.map(({ cell }) => `${cell.row}:${cell.column}`));
          for (const { range, filtered, hidden } of tableFilters) {
            const projection = projectGridFilterHeaders(geometry, range, filtered);
            for (const column of projection?.columns ?? []) {
              const { row, column: index } = column.cell;
              if (hidden.has(index) || occupied.has(`${row}:${index}`)) continue;
              firstRange ??= range;
              buttons.push({ ...column, sourceTable: true });
            }
          }
          if (firstRange) header = { range: firstRange, columns: buttons };
        }
        const key = JSON.stringify(header);
        if (key !== lastHeader) {
          lastHeader = key;
          onFilterHeaderProjection?.(header);
        }
      } catch (error) { options.onError(error); }
    });
  }

  const onScroll = api.addEvent(api.Event.Scroll, schedule);
  const size = new ResizeObserver(schedule);
  size.observe(parent);
  return {
    schedule,
    /** Drops cached table criteria after an explicit local filter change. */
    refreshFilters(): void { sourceFilters = new WeakMap(); schedule(); },
    /** Refreshes the local highlight when cell or drawing focus changes. */
    scheduleHighlight(): void { if (reading?.highlight) schedule(); },
    /** @param next - Requested display effects, or undefined to remove the display layer. */
    setReadingEffects(next: WorkbookGridReadingEffects | undefined): void {
      if (!onReadingProjection) return;
      reading = next;
      schedule();
    },
    /** @param next - Range list owned by the host. */
    setRanges(next: readonly WorkbookGridOverlayRange[]): void { ranges = next; schedule(); },
    /** Cleans up the native subscriptions and any previously published fragments. */
    dispose(): void {
      if (frame !== undefined) owner.cancelAnimationFrame(frame);
      size.disconnect();
      onScroll.dispose();
      if (hadVisible) onOverlayProjection?.([]);
      if (hadReading) onReadingProjection?.(null);
      if (lastHeader !== "null") onFilterHeaderProjection?.(null);
      if (lastPivotButtons !== "[]") onPivotButtons?.([]);
      if (lastPivotFields !== "[]") onPivotFieldHeaders?.([]);
      if (lastSlicers !== "[]") onPivotSlicers?.([]);
    }
  };
}

/** @param frame - Current camera shared with the filter header. @param requested - Host overlays on this worksheet.
 * @param order - Installed row placement. @returns Visible fragments in the same host coordinate space as the filter buttons. */
function projectRangeOverlays({ sheet, scene, clip }: GridViewportFrame,
  requested: readonly WorkbookGridOverlayRange[], order?: WorkbookRowProjection): WorkbookGridOverlayProjection[] {
  const skeleton = sheet.getSkeleton();
  if (!skeleton) return [];
  const width = skeleton.getColumnCount(), height = skeleton.getRowCount();
  const worksheet = sheet.getSheet();
  const { startRow, startColumn } = worksheet.getFreeze();
  const projections: WorkbookGridOverlayProjection[] = [];
  for (const { id, range: source } of requested) {
    const rectangles: WorkbookGridRectangle[] = [];
    for (const range of order?.displayAreas(source) ?? [source]) {
      const { startRow: row, startColumn: column } = range;
      if (row >= height || column >= width) continue;
      const area = row === range.endRow && column === range.endColumn ? worksheet.getMergedCell(row, column) ?? range : range;
      const rows = gridPaneIntervals(area.startRow, Math.min(area.endRow, height - 1), startRow);
      const columns = gridPaneIntervals(area.startColumn, Math.min(area.endColumn, width - 1), startColumn);
      // Splitting at frozen boundaries avoids connecting disjoint visible areas through the scrolled-away cells.
      for (const [top, bottom] of rows) {
        for (const [left, right] of columns) {
          const first = skeleton.getNoMergeCellWithCoordByIndex(top, left);
          const last = skeleton.getNoMergeCellWithCoordByIndex(bottom, right);
          const result = clip(getViewportByCell(top, left, scene, worksheet), {
            top: first.startY, left: first.startX, bottom: last.endY, right: last.endX
          });
          if (result) rectangles.push(result);
        }
      }
    }
    if (rectangles.length) projections.push({ id, rectangles });
  }
  return projections;
}
