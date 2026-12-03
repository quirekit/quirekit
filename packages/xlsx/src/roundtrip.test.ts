import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "./index";

const sample: WorkbookSnapshot = { version: 1, revision: 0, id: "reconciliation", name: "回款", dateSystem: "1904", sheets: [
  { id: "orders", name: "订单", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "0007" } },
    { row: 0, column: 1, input: { kind: "value", value: true } },
    { row: 1, column: 0, input: { kind: "value", value: " 公示<&>_x0001_\r\n 复核\u0001 " } }
  ] },
  { id: "summary", name: "汇总", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=IF('订单'!B1,120,0)" } }] }
] };

describe("XLSX exchange", () => {
  it("writes native typed cells and a cross-sheet formula using the original date system", () => {
    const bytes = createXlsx(sample, { result: () => ({ status: "value", value: 120 }) });
    const parts = unzipSync(bytes);
    expect(strFromU8(parts["xl/worksheets/sheet2.xml"]!)).toContain("<v>120</v>");
    const reopened = openXlsx("回款", bytes);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.dateSystem).toBe("1904");
    expect(reopened.snapshot.sheets.map(sheet => sheet.cells)).toEqual(sample.sheets.map(sheet => sheet.cells));
    expect(reopened.write(reopened.snapshot)).toEqual(bytes);
  });

  it("updates existing parts without losing other XML, and refreshes dependencies' caches", () => {
    const parts = unzipSync(createXlsx(sample));
    parts["customXml/item1.xml"] = strToU8("<record><answer>32</answer></record>");
    const worksheet = "xl/worksheets/sheet1.xml";
    parts[worksheet] = strToU8(strFromU8(parts[worksheet]!).replace("<sheetData>", '<sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetData>'));
    const original = zipSync(parts);
    const file = openXlsx("交易", original);
    const snapshot = file.snapshot;
    const [orders, ...other] = snapshot.sheets;
    const updated = {
      ...snapshot, revision: 1, sheets: [
        { ...orders!, cells: orders!.cells.map(cell => cell.column === 1 ? { ...cell, input: { kind: "value" as const, value: false } } : cell) },
        ...other
      ]
    };
    const bytes = file.write(updated, { result: () => ({ status: "value", value: 0 }) });
    const exported = unzipSync(bytes);
    expect(exported["customXml/item1.xml"]).toEqual(parts["customXml/item1.xml"]);
    expect(strFromU8(exported[worksheet]!)).toContain('workbookViewId="0"');
    expect(strFromU8(exported["xl/worksheets/sheet2.xml"]!)).toContain("<v>0</v>");
    expect(openXlsx("交易", bytes).snapshot.sheets[0]?.cells[1]?.input).toEqual({ kind: "value", value: false });
    expect(file.write(snapshot)).toEqual(original);
  });

  it("returns an unchanged protected original and reports its editing limitation", () => {
    const parts = unzipSync(createXlsx(sample));
    const path = "xl/worksheets/sheet1.xml";
    parts[path] = strToU8(strFromU8(parts[path]!).replace("</sheetData>", "</sheetData><sheetProtection/>"));
    const bytes = zipSync(parts);
    const file = openXlsx("锁定", bytes);
    expect(file.restrictions).toContain("工作表保护");
    expect(file.write(file.snapshot)).toEqual(bytes);
    const [orders, ...other] = file.snapshot.sheets;
    expect(() => file.write({ ...file.snapshot, sheets: [{ ...orders!, cells: [] }, ...other] })).toThrow("工作表保护");
  });

  it("distinguishes an empty workbook protection record from configured protection", () => {
    const parts = unzipSync(createXlsx(sample));
    const path = "xl/workbook.xml";
    const document = strFromU8(parts[path]!);
    parts[path] = strToU8(document.replace("<sheets>", "<workbookProtection/><sheets>"));
    expect(openXlsx("普通工作簿", zipSync(parts)).restrictions).toEqual([]);
    parts[path] = strToU8(document.replace("<sheets>", '<workbookProtection lockStructure="1"/><sheets>'));
    expect(openXlsx("保护工作簿", zipSync(parts)).restrictions).toContain("工作簿保护");
  });
});
