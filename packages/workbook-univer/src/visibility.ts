import { INTERCEPTOR_POINT, type SheetInterceptorService } from "@univerjs/sheets";
import type { WorkbookWorksheetPresentation } from "@quirekit/workbook";

/**
 * @param sheets - Worksheets in this projection. @param filteredRows - Combined row mask for a published worksheet.
 * @param service - Univer's worksheet visibility hook.
 * @param unitId - Workbook for the mounted projection.
 * @returns A row mask for formulas and grid hit testing, with its own disposal.
 */
export function bindUniverFilters(sheets: readonly WorkbookWorksheetPresentation[], filteredRows: (sheet: WorkbookWorksheetPresentation) => readonly number[],
  service: SheetInterceptorService, unitId: string) {
  const masks = new Map<string, Set<number>>();
  let binding: { dispose(): void } | undefined;

  /** @param sheetId - Worksheet using the mask. @param rows - Next filtered rows. @returns Whether geometry changed. */
  function setRows(sheetId: string, rows: readonly number[]): boolean {
    const previous = masks.get(sheetId);
    if ((previous?.size ?? 0) === rows.length && rows.every(row => previous?.has(row))) return false;
    if (rows.length) {
      masks.set(sheetId, new Set(rows));
      binding ??= service.intercept(INTERCEPTOR_POINT.ROW_FILTERED, {
        handler(current, context, next) {
          return context.unitId === unitId && masks.get(context.subUnitId)?.has(context.row) ? true : next(current);
        }
      });
    } else {
      masks.delete(sheetId);
      if (!masks.size) { binding?.dispose(); binding = undefined; }
    }
    return true;
  }
  for (const sheet of sheets) setRows(sheet.id, filteredRows(sheet));
  return {
    setRows,
    /** @param sheetId - Worksheet identity. @returns Its current sparse filter mask for native calculation. */
    rows(sheetId: string): ReadonlySet<number> | undefined { return masks.get(sheetId); },
    /** @param sheetId - Calculation sheet. @param row - Logical row. @returns Whether this filter hides the row. */
    has(sheetId: string, row: number): boolean { return masks.get(sheetId)?.has(row) === true; },
    /** Releases the worksheet registrations. */
    dispose(): void { binding?.dispose(); }
  };
}
