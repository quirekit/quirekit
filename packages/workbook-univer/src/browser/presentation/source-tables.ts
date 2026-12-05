import type { Injector } from "@univerjs/core";
import { INTERCEPTOR_POINT, InterceptCellContentPriority, SheetInterceptorService } from "@univerjs/sheets";
import type { WorkbookSourceTable } from "@quirekit/workbook";
import type { WorkbookGridOptions } from "../types";
import { gridStyle } from "./styles";

/** @param injector - Native grid services. @param options - Workbook authority. @param indentUnit - Normal-font indentation width.
 * @returns Display interceptor using the currently published table layout. */
export function bindGridSourceTables(injector: Injector, { workbook }: WorkbookGridOptions, indentUnit: number) {
  const hidden = new WeakMap<WorkbookSourceTable, ReadonlySet<number>>();
  return injector.get(SheetInterceptorService).intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
    displayOnly: true, priority: InterceptCellContentPriority.TABLE_STYLE,
    handler(cell, { unitId, subUnitId, row, col }, next) {
      if (unitId !== workbook.id || !workbook.isOpen()) return next(cell);
      const address = { sheetId: subUnitId, row, column: col };
      const table = workbook.structuredTableAt(address);
      if (!table) return next(cell);
      const style = gridStyle(workbook.readFormat(address), indentUnit);
      if (table.filter?.value.range.startRow === row) {
        const buttons = hidden.get(table) ?? new Set(table.filter.hiddenButtons);
        hidden.set(table, buttons);
        if (!buttons.has(col)) style.pd = { ...style.pd, r: (style.pd?.r ?? 2) + 16 };
      }
      // Use the same table format as workbook readers before native number formats and
      // conditional rules paint over it. This also covers physically empty table cells.
      return next({ ...cell, s: style });
    }
  });
}
