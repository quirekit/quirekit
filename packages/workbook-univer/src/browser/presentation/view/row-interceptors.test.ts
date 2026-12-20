import { BooleanNumber, IUniverInstanceService, Univer, UniverInstanceType, type IWorkbookData, type Workbook } from "@univerjs/core";
import { INTERCEPTOR_POINT, SheetInterceptorService, UniverSheetsPlugin } from "@univerjs/sheets";
import { expect, it, vi } from "vitest";
import { createWorkbookRowProjection, parseWorkbookRange } from "@quirekit/workbook";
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

it("keeps a projected blank from falling back to the raw cell at its display position", () => {
  const univer = new Univer();
  try {
    univer.registerPlugin(UniverSheetsPlugin, { override: [
      [SheetInterceptorService, { useClass: GridSheetInterceptorService, deps: [IUniverInstanceService] }]
    ] });
    const book = univer.createUnit<IWorkbookData, Workbook>(UniverInstanceType.UNIVER_SHEET, {
      id: "book", sheetOrder: ["data"], sheets: { data: { id: "data", name: "Data", rowCount: 10,
        columnCount: 5, cellData: { 1: { 0: { v: "Alpha" }, 1: { f: "=1+2", v: 3 } } } } }
    });
    const service = univer.__getInjector().get(SheetInterceptorService) as GridSheetInterceptorService;
    const order = createWorkbookRowProjection("data", [
      { ...parseWorkbookRange("data", "A2:B3"), destinations: [2, 1] }
    ]);
    let active = true;
    service.bindRowProjection(() => active ? order : undefined);
    const sheet = book.getSheetBySheetId("data")!;
    // The native renderer falls back to the raw slot for nullish intercepted cells.
    for (const column of [0, 1]) {
      const original = sheet.getCellRaw(1, column);
      expect(sheet.getCell(1, column) || original).toEqual({});
      expect(sheet.getCell(2, column)).toEqual(original);
      expect(sheet.getCellRaw(2, column) == null).toBe(true);
    }
    active = false;
    expect(sheet.getCell(1, 0)?.v).toBe("Alpha");
    expect(sheet.getCell(1, 1)?.f).toBe("=1+2");
    expect(sheet.getCell(2, 0) == null).toBe(true);
  } finally { univer.dispose(); }
});
