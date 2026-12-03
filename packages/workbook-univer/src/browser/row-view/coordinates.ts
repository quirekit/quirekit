import { getIntersectRange } from "@univerjs/core";
import { workbookRangeContains, type WorkbookAddress, type WorkbookRange, type WorkbookRowProjection } from "@quirekit/workbook";
import type { WorkbookGridFilterView, WorkbookGridOptions, WorkbookGridSelection } from "../types";

/** @param options - Mounted view. @param address - Displayed cell. @returns Canonical position beneath the cell. */
export function sourceGridCell(options: WorkbookGridOptions, address: WorkbookAddress): WorkbookAddress {
  return options.filterView?.rowProjection?.(address.sheetId)?.source(address) ?? address;
}

/** @param options - Mounted view. @param address - Canonical cell. @returns Position to paint and reveal. */
export function displayGridCell(options: WorkbookGridOptions, address: WorkbookAddress): WorkbookAddress {
  return options.filterView?.rowProjection?.(address.sheetId)?.display(address) ?? address;
}

/** @param view - Current visual projection. @param selection - Native or canonical active selection.
 * @param destination - Mapping direction. @returns Exact selection including any disjoint coverage. */
export function projectGridSelection(view: WorkbookGridFilterView | undefined, selection: WorkbookGridSelection,
  destination: "source" | "display"): WorkbookGridSelection {
  const projection = view?.rowProjection?.(selection.range.sheetId);
  if (!projection) return selection;
  const cell = projection[destination](selection.cell);
  const areas = selection.ranges ?? [selection.range];
  if (cell === selection.cell && areas.every(area => !projection.affects(area))) return selection;
  const mapped = areas.flatMap(area => destination === "source" ? projection.sourceAreas(area) : projection.displayAreas(area));
  if (mapped.length === areas.length && mapped.every((area, index) => area === areas[index])) return { ...selection, cell };
  const point = { sheetId: cell.sheetId, startRow: cell.row, endRow: cell.row, startColumn: cell.column, endColumn: cell.column };
  const range = mapped.find(target => workbookRangeContains(target, point)) ?? mapped[0]!;
  return { cell, range, ...(mapped.length > 1 && { ranges: mapped }) };
}

/** @param actual - User session's latest logical row placement.
 * @returns Projection installed in the grid, separate from any newly accepted local state. */
export function createMountedRowViews(actual: WorkbookGridFilterView["rowProjection"]) {
  const mounted = new Map<string, WorkbookRowProjection>();
  return {
    /** @param sheetId - Active native worksheet. @returns Layout already installed for hit testing. */
    read(sheetId: string): WorkbookRowProjection | undefined { return mounted.get(sheetId); },
    /** @param sheetId - Worksheet gaining a new projection. @returns Whether its displayed cells moved. */
    update(sheetId: string): boolean {
      const next = actual?.(sheetId);
      if (mounted.get(sheetId) === next) return false;
      if (next) mounted.set(sheetId, next);
      else mounted.delete(sheetId);
      return true;
    }
  };
}

/** @param view - Installed visual projection. @param band - Span of columns shared by given display rows.
 * @param rows - Display rows in user order. @returns Canonical rows, in that same order. */
export function sourceGridRows(view: WorkbookGridFilterView | undefined, band: WorkbookRange,
  rows: readonly number[]): readonly number[] {
  const order = view?.rowProjection?.(band.sheetId);
  if (!order?.affects(band)) return rows;
  return rows.map(row => {
    const source = order.sourceRow({ ...band, startRow: row, endRow: row });
    if (source === undefined) throw new Error("选区跨过不同的个人排序范围，请在同一个数据区内操作。");
    return source;
  });
}

/** @param view - Installed visual projection. @param range - Displayed clip with filtered gaps already removed.
 * @returns Ordered source strips, retaining the visual reading order for copying. */
export function sourceGridStrips(view: WorkbookGridFilterView | undefined, range: WorkbookRange): readonly WorkbookRange[] {
  if (!view?.rowProjection?.(range.sheetId)?.affects(range)) return [range];
  const rows = sourceGridRows(view, range, Array.from({ length: range.endRow - range.startRow + 1 }, (_, index) => range.startRow + index));
  const strips: WorkbookRange[] = [];
  let start = rows[0]!, end = start;
  for (const row of rows.slice(1)) {
    if (row === end + 1) end = row;
    else { strips.push({ ...range, startRow: start, endRow: end }); start = end = row; }
  }
  strips.push({ ...range, startRow: start, endRow: end });
  return strips;
}

/** @param order - Installed row placement. @param window - Visible display rectangle. @param coverage - Source rectangles intersecting a query.
 * @returns Rule coverage positioned and clipped to the displayed pane. */
export function projectGridRuleRanges(order: WorkbookRowProjection | undefined, window: WorkbookRange,
  coverage: (source: WorkbookRange) => readonly WorkbookRange[]): WorkbookRange[] {
  const visible: WorkbookRange[] = [];
  for (const source of order?.sourceAreas(window) ?? [window]) {
    for (const rule of coverage(source)) {
      const section = getIntersectRange(rule, source);
      if (!section) continue;
      const placed = order?.displayAreas({ ...section, sheetId: window.sheetId }) ?? [{ ...section, sheetId: window.sheetId }];
      for (const range of placed) {
        const clipped = getIntersectRange(range, window);
        if (clipped) visible.push({ ...clipped, sheetId: window.sheetId });
      }
    }
  }
  return visible;
}
