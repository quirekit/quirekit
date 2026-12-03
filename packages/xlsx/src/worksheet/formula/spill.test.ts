/// <reference types="node" />

import { readFileSync } from "node:fs";
import { parseWorkbookRange, retainWorkbookFormulaResults, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

/** @param name - Synthetic producer file. @returns Its native XLSX. */
function fixture(name: string): Uint8Array {
  return Uint8Array.from(readFileSync(new URL("../../../test/fixtures/" + name, import.meta.url)));
}

it("loads a producer's array source and removes retired child caches when it shrinks", () => {
  const bytes = fixture("dynamic-array-xlsxwriter.xlsx");
  const file = openXlsx("动态数组", bytes);
  const sheet = file.snapshot.sheets[0]!;
  expect(file.restrictions).toEqual([]);
  expect(sheet.cells.map(({ row, column, input }) => [row, column, input])).toEqual([
    [0, 0, { kind: "formula", formula: "=_xlfn.SEQUENCE(2,2,11,1)" }],
    [0, 4, { kind: "formula", formula: "=SUM(A1:B2)" }]
  ]);
  const next: WorkbookSnapshot = { ...file.snapshot, revision: 1, sheets: [
    { ...sheet, cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=SEQUENCE(1,2,21)" } }, sheet.cells[1]!] }
  ], formulaResults: [
    { sheetId: sheet.id, row: 0, column: 0, result: { status: "value", value: 21 },
      spill: { range: parseWorkbookRange(sheet.id, "A1:B1"), values: [{ status: "value", value: 22 }] } },
    { sheetId: sheet.id, row: 0, column: 4, result: { status: "value", value: 43 } }
  ] };
  const saved = file.write(next);
  const parts = unzipSync(saved);
  const xml = strFromU8(parts["xl/worksheets/sheet1.xml"]!);
  expect(xml).toContain('<c r="A1" cm="1"><f t="array" ref="A1:B1">_xlfn.SEQUENCE(1,2,21)</f><v>21</v></c>');
  expect(xml).toContain('<c r="B1"><v>22</v></c>');
  expect(xml).not.toMatch(/<c r="[AB]2"[^>]*>\s*<v>/u);
  const reopened = openXlsx("重开", saved);
  expect(reopened.restrictions).toEqual([]);
  expect(reopened.snapshot.sheets[0]?.cells).toHaveLength(2);
  const cached = retainWorkbookFormulaResults(reopened.snapshot)!;
  expect(cached.read({ sheetId: reopened.snapshot.sheets[0]!.id, row: 0, column: 1 })).toEqual({ status: "value", value: 22 });

  const removed = reopened.write({ ...reopened.snapshot, revision: 1, formulaResults: undefined, sheets: [
    { ...reopened.snapshot.sheets[0]!, cells: [reopened.snapshot.sheets[0]!.cells[1]!] }
  ] });
  expect(Object.keys(unzipSync(removed))).not.toContain("xl/metadata.xml");
  expect(openXlsx("清除源公式", removed).restrictions).toEqual([]);
});

it("shares one native metadata part with images and round-trips mixed array results", () => {
  const imageFile = openXlsx("图片", fixture("excel-cell-images.xlsx"));
  const source = imageFile.snapshot.sheets[0]!;
  const picture = source.cells.find(({ input }) => input.kind === "image")!;
  const snapshot: WorkbookSnapshot = { ...imageFile.snapshot, sheets: [
    { id: source.id, name: source.name, cells: [picture, { row: 0, column: 5, input: { kind: "formula", formula: '={"001",TRUE;1,NA()}' } }] }
  ], formulaResults: [{ sheetId: source.id, row: 0, column: 5, result: { status: "value", value: "001" },
    spill: { range: parseWorkbookRange(source.id, "F1:G2"), values: [
      { status: "value", value: true }, { status: "value", value: 1 }, { status: "error", code: "#N/A" }
    ] } }] };
  const saved = createXlsx(snapshot);
  const parts = unzipSync(saved);
  const metadata = strFromU8(parts["xl/metadata.xml"]!);
  expect(metadata).toContain('metadataTypes count="2"');
  expect(metadata).toContain("<cellMetadata count=\"1\"><bk><rc t=\"2\" v=\"0\"/></bk></cellMetadata>");
  const reopened = openXlsx("同时有图片", saved);
  expect(reopened.restrictions).toEqual([]);
  expect(reopened.snapshot.sheets[0]!.cells).toHaveLength(2);
  expect(reopened.snapshot.formulaResults?.[0]?.spill?.values).toEqual(snapshot.formulaResults?.[0]?.spill?.values);
  const removed = openXlsx("仅保留图片", reopened.write({ ...reopened.snapshot, revision: 1, formulaResults: undefined,
    sheets: [{ ...reopened.snapshot.sheets[0]!, cells: reopened.snapshot.sheets[0]!.cells.filter(({ input }) => input.kind === "image") }] }));
  expect(removed.restrictions).toEqual([]);
  expect(removed.snapshot.sheets[0]!.cells[0]?.input.kind).toBe("image");
});

it("round-trips the native spill operator in formulas and absolute defined names", () => {
  const source = openXlsx("源区域", fixture("dynamic-array-xlsxwriter.xlsx")).snapshot;
  const sheet = source.sheets[0]!;
  const formula = "=SUM(A1#)+N(\"A1#\")";
  const bytes = createXlsx({ ...source, sheets: [{ ...sheet, cells: [
    sheet.cells[0]!, { row: 0, column: 4, input: { kind: "formula", formula } }
  ] }], definedNames: [{ id: "dynamic-name", name: "结果范围",
    target: { kind: "range", range: parseWorkbookRange(sheet.id, "A1"), spill: true } }]
  });
  const parts = unzipSync(bytes);
  const sheetPath = "xl/worksheets/sheet1.xml";
  const worksheet = strFromU8(parts[sheetPath]!);
  expect(worksheet).toContain('SUM(_xlfn.ANCHORARRAY(A1))+N("A1#")');
  expect(strFromU8(parts["xl/workbook.xml"]!)).toContain("_xlfn.ANCHORARRAY('Results'!$A$1)");
  const reopened = openXlsx("重开结果范围", bytes);
  expect(reopened.restrictions).toEqual([]);
  expect(reopened.snapshot.sheets[0]?.cells[1]?.input).toEqual({ kind: "formula", formula });
  expect(reopened.snapshot.definedNames?.[0]?.target).toEqual({
    kind: "range", range: parseWorkbookRange(reopened.snapshot.sheets[0]!.id, "A1"), spill: true
  });
  expect(reopened.write(reopened.snapshot)).toEqual(bytes);

  parts[sheetPath] = strToU8(worksheet.replace("_xlfn.ANCHORARRAY(A1)", "_xlfn.ANCHORARRAY(OFFSET(A1,0,0))"));
  const unsupported = zipSync(parts);
  const preserved = openXlsx("其他引用", unsupported);
  expect(preserved.restrictions).toContain("工作簿含暂未支持的溢出范围引用");
  expect(preserved.original()).toEqual(unsupported);
});
