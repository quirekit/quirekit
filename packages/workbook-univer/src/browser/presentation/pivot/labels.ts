import type { Injector } from "@univerjs/core";
import { INTERCEPTOR_POINT, InterceptCellContentPriority, SheetInterceptorService } from "@univerjs/sheets";
import { indexWorkbookRanges, readWorkbookPivotExpansionPoints, readWorkbookPivotFieldHeadings, workbookColumns, type WorkbookPivotExpansionPoint,
  type WorkbookPivotTable } from "@quirekit/workbook";
import type { WorkbookGridOptions } from "../../types";

/** Unscaled pixels reserved at the label's trailing edge for the host button. */
export const gridPivotButtonSpace = 18;
const labels = new WeakMap<WorkbookPivotTable, ReturnType<typeof indexLabels>>();

/** @param table - Immutable published report. @returns Label positions indexed once for the life of the report. */
function indexLabels(table: WorkbookPivotTable) {
  const rows = new Map<number, WorkbookPivotExpansionPoint[]>();
  const columns = new Map<number, WorkbookPivotExpansionPoint[]>();
  const cells = new Set<number>();
  for (const point of table.showExpandCollapse === false ? [] : readWorkbookPivotExpansionPoints(table)) {
    if (!point.first) continue;
    const index = point.axis === "row" ? rows : columns;
    const coordinate = point.axis === "row" ? point.row : point.column;
    const bucket = index.get(coordinate);
    if (bucket) bucket.push(point);
    else index.set(coordinate, [point]);
    cells.add(cellKey(point.row, point.column));
  }
  const headings = new Set(readWorkbookPivotFieldHeadings(table).map(({ row, column }) => cellKey(row, column)));
  return { rows, columns, cells, headings };
}

/** @param row - Zero-based worksheet row. @param column - Zero-based worksheet column. @returns Unique grid cell key. */
function cellKey(row: number, column: number): number { return row * workbookColumns + column; }

/** @param table - Report from the workbook at its current revision. @returns One immutable lookup for cells and viewport axes. */
export function gridPivotLabels(table: WorkbookPivotTable): ReturnType<typeof indexLabels> {
  const existing = labels.get(table);
  if (existing) return existing;
  const next = indexLabels(table);
  labels.set(table, next);
  return next;
}

/** @param injector - Native grid. @param options - Workbook and the host's optional button projection.
 * @returns Display-only interceptor for pivot label insets. */
export function bindGridPivotLabelPadding(injector: Injector, { workbook, onPivotButtons, onPivotFieldHeaders }: WorkbookGridOptions) {
  if (!onPivotButtons && !onPivotFieldHeaders) return;
  let catalog: readonly WorkbookPivotTable[] | undefined;
  const scans = new Map<string, ReturnType<typeof indexWorkbookRanges<WorkbookPivotTable>>>();
  return injector.get(SheetInterceptorService).intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
    displayOnly: true, priority: InterceptCellContentPriority.TABLE_STYLE + 0.1,
    handler(cell, location, next) {
      const { unitId, subUnitId, row, col } = location;
      if (!cell || unitId !== workbook.id || !workbook.isOpen()) return next(cell);
      const current = workbook.pivotTables();
      if (!current.length) return next(cell);
      if (catalog !== current) { catalog = current; scans.clear(); }
      let scan = scans.get(subUnitId);
      if (!scan) {
        scan = indexWorkbookRanges(current.filter(({ output, showExpandCollapse }) => output.sheetId === subUnitId && (onPivotFieldHeaders || showExpandCollapse !== false))
          .sort((a, b) => a.output.startRow - b.output.startRow || a.output.startColumn - b.output.startColumn), table => table.output);
        scans.set(subUnitId, scan);
      }
      const hit = scan({ sheetId: subUnitId, startRow: row, endRow: row, startColumn: col, endColumn: col },
        table => {
          const key = cellKey(row, col);
          const { cells, headings } = gridPivotLabels(table);
          return Boolean(onPivotFieldHeaders && headings.has(key) || onPivotButtons && table.showExpandCollapse !== false && cells.has(key));
        });
      if (!hit) return next(cell);
      const style = location.workbook.getStyles().get(cell.s) ?? {};
      return next({ ...cell, s: { ...style, pd: { ...style.pd, r: Math.max(style.pd?.r ?? 0, gridPivotButtonSpace) } } });
    }
  });
}
