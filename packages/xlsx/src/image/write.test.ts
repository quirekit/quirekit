/// <reference types="node" />

import { readFileSync } from "node:fs";
import { createWorkbookImageAsset, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, unzipSync } from "fflate";
import { expect, test } from "vitest";
import { createXlsx, openXlsx } from "../index";

const fixture = unzipSync(Uint8Array.from(readFileSync(new URL("../../test/fixtures/excel-cell-images.xlsx", import.meta.url))));
const png = createWorkbookImageAsset("picture", fixture["xl/media/image1.png"]!);
const jpeg = createWorkbookImageAsset("picture2", fixture["xl/media/image2.jpeg"]!);

test("exports shared PNG and JPEG as native XLSX values and saves later edits using consistent ordinals", () => {
  const initial: WorkbookSnapshot = { version: 1, revision: 0, id: "products", name: "图片", imageAssets: [png, jpeg],
    sheets: [{ id: "sheet", name: "商品", validations: [{ range: parseWorkbookRange("sheet", "B2:B1048576"),
      definition: { type: "image", allowBlank: true, alert: { level: "stop" } } }], cells: [
      { row: 0, column: 1, input: { kind: "value", value: "照片" } },
      { row: 1, column: 1, input: { kind: "image", assetId: png.id, alt: "商品 A" } },
      { row: 2, column: 1, input: { kind: "image", assetId: png.id, alt: "商品 B & <图>" } },
      { row: 3, column: 1, input: { kind: "image", assetId: jpeg.id } }
    ] }] };
  const bytes = createXlsx(initial);
  const parts = unzipSync(bytes);
  expect(Object.keys(parts).filter(path => path.startsWith("xl/media/"))).toHaveLength(2);
  expect(strFromU8(parts["xl/worksheets/sheet1.xml"]!)).toContain('t="e" vm="2"><v>#VALUE!</v>');
  expect(strFromU8(parts["xl/richData/rdrichvalue.xml"]!)).toContain("商品 B &amp; &lt;图&gt;");

  const file = openXlsx("图片", bytes);
  expect(file.restrictions).toEqual([]);
  expect(file.write(file.snapshot)).toEqual(bytes);
  const sheet = file.snapshot.sheets[0]!;
  expect(sheet.validations?.[0]).toMatchObject({
    range: { startRow: 1, endRow: 1_048_575, startColumn: 1, endColumn: 1 },
    definition: { type: "image", allowBlank: true, alert: { level: "stop" } }
  });
  const [header, first, second, third] = sheet.cells;
  expect(first?.input).toMatchObject({ kind: "image", assetId: "xlsx-image-1", alt: "商品 A" });
  expect(second?.input).toMatchObject({ kind: "image", assetId: "xlsx-image-1", alt: "商品 B & <图>" });
  expect(third?.input).toEqual({ kind: "image", assetId: "xlsx-image-2" });
  expect(file.snapshot.imageAssets?.map(asset => asset.data)).toEqual([png.data, jpeg.data]);

  const changed = file.write({ ...file.snapshot, sheets: [{ ...sheet, cells: [header!, { ...third!, row: 1 }, second!] }] });
  const reread = openXlsx("修改", changed);
  expect(reread.restrictions).toEqual([]);
  expect(reread.snapshot.sheets[0]?.cells.slice(1).map(({ input }) => input)).toEqual([
    { kind: "image", assetId: "xlsx-image-1" }, { kind: "image", assetId: "xlsx-image-2", alt: "商品 B & <图>" }
  ]);
  expect(reread.snapshot.imageAssets?.map(asset => asset.data)).toEqual([jpeg.data, png.data]);

  const cleared = file.write({ ...file.snapshot, imageAssets: [], sheets: [{ ...sheet, cells: [header!] }] });
  expect(Object.keys(unzipSync(cleared)).filter(path => /richData|metadata\.xml|xl\/media\//u.test(path))).toEqual([]);
  expect(openXlsx("清空", cleared).restrictions).toEqual([]);
});
