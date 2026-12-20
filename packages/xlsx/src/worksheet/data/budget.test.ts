import { strToU8, unzipSync, zipSync } from "fflate";
import { expect, it, vi } from "vitest";
import { createXlsx, openXlsx } from "../../index";
import { spreadNs } from "../../opc/xml";
import { XlsxReadBudget } from "./budget";

const mib = 1024 * 1024;

it("includes the finished package in the largest transient worksheet preflight during save", () => {
  const budget = new XlsxReadBudget(0, {});
  budget.consume({ kind: "value", value: 1 });
  // Derived spill outputs appear in the worksheet XML but are not retained as authored inputs.
  budget.check(768 * 1024 - 3, 0);
  budget.consume({ kind: "value", value: 2 });
  expect(() => budget.chargePackage(1024, { sheet: new Uint8Array(1) })).toThrow(/单元格和公式/u);
});

it("allows the 100,000-row benchmark and charges formula work across sheets", () => {
  const budget = new XlsxReadBudget(5 * mib, { sheet: new Uint8Array(20 * mib) });
  budget.check(400_012, 100_001);
  budget.check(500_000, 0);
  expect(() => budget.check(500_000, 100_001)).toThrow(/单元格和公式/u);
  for (let index = 0; index < 40_000; index++) budget.consume({ kind: "formula", formula: "=A1" });
  expect(() => budget.check(400_012, 100_001)).toThrow(/单元格和公式/u);
});

it("accounts for actual image parts, including nonstandard paths, without a charge per placement", () => {
  const image = new Uint8Array(10 * mib);
  image.set(Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"), code => code.charCodeAt(0)));
  const data = new Uint8Array(image.length);
  const plain = new XlsxReadBudget(10 * mib, { "xl/media/report.png": data });
  plain.check(740_000, 0);
  const illustrated = new XlsxReadBudget(10 * mib, { "other/raster.bin": image });
  illustrated.check(500_000, 0);
  expect(() => illustrated.check(740_000, 0)).toThrow(/单元格和公式/u);
});

it.each([
  ["filtered", "<x:c><x:f>1+2</x:f><x:v>3</x:v></x:c>", '<x:autoFilter ref="A1:B200"/>'],
  ["compact", "<c><f>1</f></c>", ""]
])("rejects a small compressed workbook before building a dense %s worksheet DOM", (_kind, cell, tail) => {
  const parts = unzipSync(createXlsx({ version: 1, revision: 0, id: "test", name: "Book",
    sheets: [{ id: "sheet", name: "Test", cells: [] }] }));
  const row = "<x:row>" + cell.repeat(1000) + "</x:row>";
  parts["xl/worksheets/sheet1.xml"] = strToU8(`<x:worksheet xmlns:x="${spreadNs}" xmlns="${spreadNs}">
    <x:sheetData>${row.repeat(200)}</x:sheetData>${tail}</x:worksheet>`);
  const bytes = zipSync(parts, { level: 1 });
  expect(bytes.length).toBeLessThan(mib);
  const parsed = vi.fn();
  vi.stubGlobal("DOMParser", class { parseFromString = parsed; });
  try {
    expect(() => openXlsx("Large", bytes)).toThrow(/单元格和公式/u);
    expect(parsed).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});
