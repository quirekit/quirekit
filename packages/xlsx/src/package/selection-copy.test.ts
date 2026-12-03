import { readFileSync } from "node:fs";
import { createWorkbookImageAsset, openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { unzipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../index";

const sourceId = "orders";
const media = unzipSync(Uint8Array.from(readFileSync(new URL("../../test/fixtures/excel-cell-images.xlsx", import.meta.url))));
const selectedImage = createWorkbookImageAsset("selected-image", media["xl/media/image1.png"]!);
const unselectedImage = createWorkbookImageAsset("unselected-image", media["xl/media/image2.jpeg"]!);
const selection = parseWorkbookRange(sourceId, "B4:E7");
const original: WorkbookSnapshot = {
  version: 1, revision: 0, id: "selection-copy", name: "明细", dateSystem: "1904",
  imageAssets: [selectedImage, unselectedImage],
  formulaResults: [{ sheetId: sourceId, row: 3, column: 2, result: { status: "value", value: 125 },
    spill: { range: parseWorkbookRange(sourceId, "C4:D4"), values: [{ status: "value", value: 250 }] } }],
  sheets: [{ id: sourceId, name: "订单", cells: [
    { row: 0, column: 0, input: { kind: "image", assetId: unselectedImage.id } },
    { row: 3, column: 1, input: { kind: "value", value: "0007" } },
    { row: 3, column: 2, input: { kind: "formula", formula: "=SEQUENCE(1,2,125,125)" } },
    { row: 4, column: 1, input: { kind: "value", value: "随单附录", textRuns: [{ start: 2, end: 4, style: { bold: true } }] } },
    { row: 4, column: 3, input: { kind: "value", value: "回到编号" } },
    { row: 5, column: 1, input: { kind: "image", assetId: selectedImage.id, alt: "附件图" } },
    { row: 6, column: 1, input: { kind: "value", value: true } }
  ], formats: [{ row: 3, column: 2, format: { numberFormat: "0.00", background: "#FFF2CC" } }],
  hyperlinks: [
    { row: 3, column: 4, hyperlink: { display: "说明", target: { kind: "external", href: "https://example.test/guide" } } },
    { row: 4, column: 3, hyperlink: { target: { kind: "worksheet", range: parseWorkbookRange(sourceId, "B4") } } },
    { row: 5, column: 2, hyperlink: { display: "来源表", target: { kind: "worksheet", range: parseWorkbookRange("other", "A1") } } }
  ], dimensions: { rows: [{ first: 3, last: 3, size: 29.5 }, { first: 5, last: 5, hidden: true }],
    columns: [{ first: 2, last: 2, size: 24 }, { first: 4, last: 4, hidden: true }] },
  merges: [parseWorkbookRange(sourceId, "B5:C5")] },
  { id: "other", name: "来源", cells: [{ row: 0, column: 0, input: { kind: "value", value: "选区外内容" } }] }]
};

it("creates a self-contained A1 copy of typed values, geometry and local attachments", async () => {
  const source = await openWorkbook(original, { isEditable: () => false });
  try {
    const action = { kind: "copyWorksheetTables", options: { sources: [{ sheetId: sourceId, range: "B4:E7" }] } } as const;
    const [copy] = source.tableAssemblyCopies(selection, action, [6]);
    expect(copy?.sheets).toHaveLength(1);
    const file = openXlsx("订单选区", createXlsx(copy!));
    const sheet = file.snapshot.sheets[0]!;
    const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
    try {
      /** @param row - Local row. @param column - Local column. @returns The reopened cell. */
      function cell(row: number, column: number) { return book.readCell({ sheetId: sheet.id, row, column }); }
      expect(file.snapshot.dateSystem).toBe("1904");
      expect(cell(0, 0).input).toEqual({ kind: "value", value: "0007" });
      expect(cell(0, 1).input).toEqual({ kind: "value", value: 125 });
      expect(cell(0, 2).input).toEqual({ kind: "value", value: 250 });
      expect(cell(1, 0).input).toMatchObject({ value: "随单附录", textRuns: [{ start: 2, end: 4, style: { bold: true } }] });
      expect(cell(2, 0).input).toMatchObject({ kind: "image", alt: "附件图" });
      expect(file.snapshot.imageAssets?.map(asset => asset.data)).toEqual([selectedImage.data]);
      expect(cell(3, 0).input).toEqual({ kind: "value", value: true });
      expect(book.mergedRanges(sheet.id)).toEqual([parseWorkbookRange(sheet.id, "A2:B2")]);
      expect(book.readFormat({ sheetId: sheet.id, row: 0, column: 1 })).toMatchObject({ numberFormat: "0.00", background: "#FFF2CC" });
      expect(book.readAxisDimension(sheet.id, "row", 0)).toMatchObject({ size: 29.5 });
      expect(book.readAxisDimension(sheet.id, "column", 1)).toMatchObject({ size: 24 });
      expect(book.readAxisDimension(sheet.id, "row", 2).hidden).toBe(true);
      expect(book.readAxisDimension(sheet.id, "row", 3).hidden).toBe(true);
      expect(book.readAxisDimension(sheet.id, "column", 3).hidden).toBe(true);
      expect(cell(0, 3)).toMatchObject({ input: { value: "说明" }, hyperlink: { target: { href: "https://example.test/guide" } } });
      expect(cell(1, 2).hyperlink?.target).toEqual({ kind: "worksheet", range: parseWorkbookRange(sheet.id, "A1") });
      expect(cell(2, 1)).toMatchObject({ input: { kind: "value", value: "来源表" } });
      expect(cell(2, 1).hyperlink).toBeUndefined();
      expect(source.revision).toBe(0);
    } finally { await book.close(); }
  } finally { await source.close(); }
});
