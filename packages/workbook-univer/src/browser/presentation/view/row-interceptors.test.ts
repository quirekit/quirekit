import { BooleanNumber, IUniverInstanceService, Univer, UniverInstanceType, type IWorkbookData, type Workbook } from "@univerjs/core";
import { INTERCEPTOR_POINT, SheetInterceptorService, UniverSheetsPlugin } from "@univerjs/sheets";
import { expect, it, vi } from "vitest";
import { bindUniverFilters } from "../../../visibility";
import { GridSheetInterceptorService } from "./row-interceptors";

it("uses the native filter chain only while a row interceptor is registered", () => {
  const univer = new Univer();
  const native = vi.spyOn(SheetInterceptorService.prototype, "fetchThroughInterceptors");
  try {
    univer.registerPlugin(UniverSheetsPlugin, { override: [
      [SheetInterceptorService, { useClass: GridSheetInterceptorService, deps: [IUniverInstanceService] }]
    ] });
    const workbook = univer.createUnit<IWorkbookData, Workbook>(UniverInstanceType.UNIVER_SHEET, {
      id: "book", sheetOrder: ["data"], sheets: { data: { id: "data", name: "Data", rowCount: 10,
        columnCount: 5, rowData: { 3: { hd: BooleanNumber.TRUE } } } }
    });
    const service = univer.__getInjector().get(SheetInterceptorService);
    const sheet = workbook.getSheetBySheetId("data")!;
    const filters = bindUniverFilters([], () => [], service, workbook.getUnitId());
    try {
      expect(sheet.getRowFiltered(2)).toBe(false);
      expect(sheet.getRowVisible(3)).toBe(false);
      expect(native.mock.calls.filter(([name]) => name === INTERCEPTOR_POINT.ROW_FILTERED)).toHaveLength(0);

      filters.setRows("data", [2]);
      expect(sheet.getRowFiltered(2)).toBe(true);
      expect(sheet.getRowFiltered(3)).toBe(false);
      expect(native.mock.calls.filter(([name]) => name === INTERCEPTOR_POINT.ROW_FILTERED)).toHaveLength(1);

      filters.setRows("data", []);
      expect(sheet.getRowFiltered(2)).toBe(false);
      expect(sheet.getRowVisible(3)).toBe(false);
      expect(native.mock.calls.filter(([name]) => name === INTERCEPTOR_POINT.ROW_FILTERED)).toHaveLength(1);
    } finally { filters.dispose(); }
  } finally { univer.dispose(); native.mockRestore(); }
});
