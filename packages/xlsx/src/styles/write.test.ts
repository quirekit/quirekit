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

it("retains center across selection on populated and blank cells as an independent native style", async () => {
  const parts = unzipSync(createXlsx(seed));
  parts["xl/styles.xml"] = strToU8(strFromU8(parts["xl/styles.xml"]!).replace('horizontal="center"', 'horizontal="centerContinuous"'));
  const file = openXlsx("统计表", zipSync(parts));
  const { id: sheetId } = file.snapshot.sheets[0]!;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const range = parseWorkbookRange(sheetId, "A1:C1");
    expect(workbook.readAlignment(range).horizontal).toBe("centerContinuous");
    const reset = workbook.prepare({ operationId: "reset-center", baseRevision: 0, commands: [
      { name: "setCellFormat", target: range, params: { horizontal: "center" } }
    ] });
    await workbook.commit(reset.id);
    expect(workbook.readAlignment(range).horizontal).toBe("center");
    const apply = workbook.prepare({ operationId: "center-across", baseRevision: workbook.revision, commands: [
      { name: "setCellFormat", target: range, params: { horizontal: "centerContinuous" } }
    ] });
    await workbook.commit(apply.id);
    const reopened = openXlsx("统计表", file.write(workbook.snapshot()));
    const sheet = reopened.snapshot.sheets[0]!;
    const styles = reopened.appearance.sheets.get(sheet.id)!;
    expect(styles.merges).toEqual([]);
    expect(sheet.cells).toEqual(file.snapshot.sheets[0]!.cells);
    expect(Object.values(styles.cellStyles[0]!).map(id => reopened.appearance.styles[id]?.horizontal))
      .toEqual(["centerContinuous", "centerContinuous", "centerContinuous"]);
    await workbook.undo("undo-center-across");
    expect(workbook.readAlignment(range).horizontal).toBe("center");
    await workbook.undo("undo-reset-center");
    expect(workbook.readAlignment(range).horizontal).toBe("centerContinuous");
  } finally { await workbook.close(); }
});

it("reads and edits native fill alignment without replacing the input or formula", async () => {
  const parts = unzipSync(createXlsx(seed));
  parts["xl/styles.xml"] = strToU8(strFromU8(parts["xl/styles.xml"]!).replace('horizontal="center"', 'horizontal="fill"'));
  const file = openXlsx("填充对齐", zipSync(parts));
  const { id: sheetId } = file.snapshot.sheets[0]!;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const range = parseWorkbookRange(sheetId, "A1:C1");
    expect(workbook.readAlignment(range).horizontal).toBe("fill");
    const other = parseWorkbookRange(sheetId, "A1");
    await workbook.commit(workbook.prepare({ operationId: "left-align", baseRevision: 0,
      commands: [{ name: "setCellFormat", target: other, params: { horizontal: "left" } }] }).id);
    expect(workbook.readAlignment(range).horizontal).toBe("mixed");
    await workbook.commit(workbook.prepare({ operationId: "fill-align", baseRevision: workbook.revision,
      commands: [{ name: "setCellFormat", target: range, params: { horizontal: "fill" } }] }).id);
    const saved = openXlsx("填充对齐", file.write(workbook.snapshot()));
    const sheet = saved.snapshot.sheets[0]!;
    expect(sheet.cells).toEqual(file.snapshot.sheets[0]!.cells);
    const refs = saved.appearance.sheets.get(sheet.id)!.cellStyles[0]!;
    expect(Object.values(refs).map(id => saved.appearance.styles[id]?.horizontal)).toEqual(["fill", "fill", "fill"]);
    await workbook.undo("undo-fill");
    expect(workbook.readAlignment(range).horizontal).toBe("mixed");
  } finally { await workbook.close(); }
});

it("retains both native vertical distribution modes independently of font, horizontal alignment, and input", async () => {
  const parts = unzipSync(createXlsx(seed, { result: () => ({ status: "value", value: 0.72 }) }));
  parts["xl/styles.xml"] = strToU8(strFromU8(parts["xl/styles.xml"]!).replace('vertical="center"', 'vertical="justify"'));
  const file = openXlsx("统计表", zipSync(parts));
  const { id: sheetId } = file.snapshot.sheets[0]!;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  const entire = parseWorkbookRange(sheetId, "A1:C1");
  try {
    expect(workbook.readAlignment(entire)).toMatchObject({ horizontal: "center", vertical: "justify" });
    const change = workbook.prepare({ operationId: "distribute", baseRevision: 0, commands: [
      { name: "setCellFormat", target: parseWorkbookRange(sheetId, "B1:C1"), params: { vertical: "distributed" } }
    ] });
    await workbook.commit(change.id);
    expect(workbook.readAlignment(entire)).toMatchObject({ horizontal: "center", vertical: "mixed" });
    const saved = openXlsx("统计表", file.write(workbook.snapshot()));
    const sheet = saved.snapshot.sheets[0]!;
    const refs = saved.appearance.sheets.get(sheet.id)!.cellStyles[0]!;
    const styles = Object.values(refs).map(ref => saved.appearance.styles[ref]);
    expect(styles).toMatchObject(["justify", "distributed", "distributed"].map(vertical => ({ ...accent, vertical })));
    expect(sheet.cells).toEqual(file.snapshot.sheets[0]!.cells);
    await workbook.undo("undo-distribute");
    expect(workbook.readAlignment(entire).vertical).toBe("justify");
  } finally { await workbook.close(); }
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
