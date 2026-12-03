/// <reference types="node" />

import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookCellFormat, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../index";

const accent: WorkbookCellFormat = {
  bold: true, fontFamily: "Aptos", fontSize: 16, color: "#1F4E78", background: "#CCEEFF",
  horizontal: "center", vertical: "center", wrap: true, numberFormat: "0.00%",
  borders: { bottom: { stroke: "thin", color: "#333333" } }
};
const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "report", name: "统计表",
  sheets: [{ id: "report", name: "统计表", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 0.36 } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=A1*2" } }
  ], formats: [0, 1, 2].map(column => ({ row: 0, column, format: accent })) }]
};

it("writes canonical formats as shared native XLSX styles, including blank cells", () => {
  const file = openXlsx("统计表", createXlsx(seed, { result: () => ({ status: "value", value: 0.72 }) }));
  const { id } = file.snapshot.sheets[0]!;
  const refs = file.appearance.sheets.get(id)!.cellStyles[0]!;
  expect(refs[0]).toBe(refs[1]);
  expect(refs[2]).toBe(refs[1]);
  expect(file.appearance.styles[refs[2]!]).toMatchObject(accent);
  expect(file.snapshot.sheets[0]?.cells).toHaveLength(2);
});

it("isolates changed cells and preserves source attributes, cached formulas and adjacent cells", async () => {
  const source = unzipSync(createXlsx(seed, { result: () => ({ status: "value", value: 0.72 }) }));
  const original = strFromU8(source["xl/styles.xml"]!);
  source["xl/styles.xml"] = strToU8(original.replace("<alignment ", '<alignment textRotation="15" '));
  const file = openXlsx("统计表", zipSync(source));
  const id = file.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    expect(workbook.readFormat({ sheetId: id, row: 0, column: 0 })).toMatchObject({ numberFormat: "0.00%" });
    const edit = workbook.prepare({ operationId: "style", baseRevision: 0, commands: [{
      name: "setCellFormat", target: parseWorkbookRange(id, "A1"), params: {
        bold: false, background: null, wrap: false, numberFormat: "yyyy-mm-dd",
        borders: { left: { stroke: "dotted", color: "#097B60" } }
      }
    }] });
    await workbook.commit(edit.id);
    const bytes = file.write(workbook.snapshot());
    const reopened = openXlsx("统计表", bytes);
    const { cellStyles } = reopened.appearance.sheets.get(id)!;
    const style = reopened.appearance.styles[cellStyles[0]![0]!]!;
    expect(style).toMatchObject({
      bold: false, fontFamily: "Aptos", wrap: false, horizontal: "center", numberFormat: "yyyy-mm-dd",
      borders: { left: { stroke: "dotted", color: "#097B60" }, bottom: { stroke: "thin", color: "#333333" } }
    });
    expect(style.background).toBeUndefined();
    expect(reopened.appearance.styles[cellStyles[0]![1]!]).toMatchObject(accent);
    const parts = unzipSync(bytes);
    expect(strFromU8(parts["xl/styles.xml"]!)).toMatch(/textRotation="15"[^>]*wrapText="0"/u);
    expect(strFromU8(parts["xl/worksheets/sheet1.xml"]!)).toContain("<f>A1*2</f><v>0.72</v>");
  } finally { await workbook.close(); }
});

it("preserves a native shrink-to-fit flag and writes explicit changes through the shared style transaction", async () => {
  const bytes = Uint8Array.from(readFileSync(new URL("../../test/fixtures/text-fit.xlsx", import.meta.url)));
  const file = openXlsx("文字适配", bytes);
  const { id: sheetId } = file.snapshot.sheets[0]!;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  const address = { sheetId, row: 0, column: 0 };
  try {
    expect(workbook.readFormat(address)).toMatchObject({ shrinkToFit: true, fontSize: 16, numberFormat: "0.00" });
    expect(file.write(workbook.snapshot())).toEqual(bytes);
    const candidate = workbook.prepare({ operationId: "clear-shrink", baseRevision: 0, commands: [{
      name: "setCellFormat", target: parseWorkbookRange(sheetId, "A1"), params: { shrinkToFit: false }
    }] });
    await workbook.commit(candidate.id);
    const output = file.write(workbook.snapshot());
    const updated = openXlsx("文字适配", output);
    const source = updated.appearance.sheets.get(sheetId)?.cellStyles[0]!;
    expect(updated.appearance.styles[source[0]!]).toMatchObject({ shrinkToFit: false, fontSize: 16, horizontal: "center", numberFormat: "0.00" });
    expect(updated.appearance.styles[source[1]!]).toMatchObject({ shrinkToFit: true, fontSize: 16 });
    expect(strFromU8(unzipSync(output)["xl/styles.xml"]!)).toContain('shrinkToFit="0"');
    expect(updated.snapshot.sheets[0]?.cells[0]?.input).toEqual({ kind: "value", value: 123456.78 });
    await workbook.undo("restore-shrink");
    expect(workbook.readFormat(address).shrinkToFit).toBe(true);
    expect(file.write(workbook.snapshot())).toEqual(bytes);
  } finally { await workbook.close(); }
});
