import { type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const book: WorkbookSnapshot = { version: 1, revision: 0, id: "ledger", name: "Ledger",
  sheets: [{ id: "sheet", name: "Orders", cells: [] }] };

it("saves cached formulas without repeating default numeric types or changing text, styles and original bytes", () => {
  const parts = unzipSync(createXlsx(book));
  const path = "xl/worksheets/sheet1.xml";
  parts[path] = strToU8(`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>
    <row r="1"><c r="A1" t="inlineStr"><is><t>0007</t></is></c><c r="B1" t="n"><v>2</v></c>
    <c r="C1" s="0" t="n"><v>31</v></c><c r="D1"><f>B1*C1</f><v/></c></row></sheetData></worksheet>`);
  const bytes = zipSync(parts);
  const source = openXlsx("Orders", bytes);
  const sheet = source.snapshot.sheets[0]!;
  const cells = sheet.cells.map(cell => cell.column === 1 ? { ...cell, input: { kind: "value" as const, value: 75 } } : cell);
  const saved = source.write({ ...source.snapshot, revision: 1, sheets: [{ ...sheet, cells }] },
    { checkOpenCapacity: true, result: () => ({ status: "value", value: 2325 }) });
  const xml = strFromU8(unzipSync(saved)[path]!);
  expect(xml).not.toContain('t="n"');
  expect(xml).toContain('s="0"');
  expect(xml).toContain("<f>B1*C1</f><v>2325</v>");
  expect(openXlsx("Reopened", saved).snapshot.sheets[0]?.cells).toEqual(cells);
  expect(source.write(source.snapshot)).toEqual(bytes);
});

it("rejects an added worksheet that would exceed the archive entry limit on reopen", () => {
  const parts = unzipSync(createXlsx(book));
  for (let i = Object.keys(parts).length; i < 4096; i++) parts["customXml/record" + i + ".bin"] = new Uint8Array(0);
  const original = zipSync(parts, { level: 0 });
  const source = openXlsx("Orders", original);
  const next = { ...source.snapshot, revision: 1, sheets: [...source.snapshot.sheets, { id: "next", name: "Next", cells: [] }] };
  expect(() => source.write(next, { checkOpenCapacity: true })).toThrow(/4096/u);
  expect(source.write(source.snapshot, { checkOpenCapacity: true })).toEqual(original);
});
