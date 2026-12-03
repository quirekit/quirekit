/// <reference types="node" />

import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, test } from "vitest";
import { workbookImagePresentation } from "@quirekit/workbook";
import { openXlsx } from "../package/read";

/** @param name - Small workbook fixture. @returns The untouched archived bytes. */
function fixture(name: string): Uint8Array {
  return Uint8Array.from(readFileSync(new URL("../../test/fixtures/" + name, import.meta.url)));
}

/** @param xlsx - Imported workbook. @param sheet - Sheet position. @param row - Zero-based row.
 * @param column - Zero-based column. @returns The resolved visual value. */
function at(xlsx: ReturnType<typeof openXlsx>, sheet: number, row: number, column: number) {
  const source = xlsx.snapshot.sheets[sheet]!;
  const input = source.cells.find(cell => cell.row === row && cell.column === column)?.input;
  if (input?.kind === "image") {
    const asset = xlsx.snapshot.imageAssets?.find(record => record.id === input.assetId);
    if (asset) return { asset: workbookImagePresentation(asset), alt: input.alt };
  }
  return xlsx.cellImages.get(source.id)?.get(row)?.get(column);
}

test("projects native Excel PNG and JPEG values by metadata index and shares identical media across sheets", () => {
  const bytes = fixture("excel-cell-images.xlsx");
  const xlsx = openXlsx("products", bytes);
  const png = at(xlsx, 0, 1, 1);
  expect(png).toMatchObject({ alt: "Orange and green product", asset: { mimeType: "image/png", width: 120, height: 64 } });
  expect(at(xlsx, 0, 7, 2)).toMatchObject({ alt: "Purple product", asset: { mimeType: "image/jpeg", width: 120, height: 64 } });
  expect(at(xlsx, 1, 3, 2)?.asset.bytes()).toEqual(png?.asset.bytes());
  expect(xlsx.snapshot.imageAssets).toHaveLength(3);
  expect(xlsx.snapshot.sheets[0]?.cells.find(cell => cell.row === 1 && cell.column === 1)?.input)
    .toMatchObject({ kind: "image", alt: "Orange and green product" });
  expect(at(xlsx, 0, 1, 2)).toBeUndefined();
  expect(xlsx.restrictions).toEqual([]);
  expect(xlsx.write(xlsx.snapshot)).toEqual(bytes);

  const image = png!.asset.bytes();
  image.fill(0);
  expect(png?.asset.bytes()[0]).toBe(137);
});

test("resolves the WPS formula through its workbook relationship and preserves the original formula", () => {
  const bytes = fixture("wps-cell-image.xlsx");
  const parts = unzipSync(bytes);
  const originalXml = parts["xl/cellimages.xml"]!;
  delete parts["xl/cellimages.xml"];
  parts["xl/prv/pictures.xml"] = originalXml;
  parts["xl/prv/_rels/pictures.xml.rels"] = strToU8(strFromU8(parts["xl/_rels/cellimages.xml.rels"]!).replace("media/sample.png", "../media/sample.png"));
  delete parts["xl/_rels/cellimages.xml.rels"];
  for (const path of ["xl/_rels/workbook.xml.rels", "[Content_Types].xml"]) {
    parts[path] = strToU8(strFromU8(parts[path]!).replace("cellimages.xml", "prv/pictures.xml"));
  }

  const moved = zipSync(parts);
  const xlsx = openXlsx("products", moved);
  expect(at(xlsx, 0, 1, 1)).toMatchObject({ alt: "合成产品图片", asset: { mimeType: "image/png", width: 30, height: 20 } });
  expect(xlsx.snapshot.sheets[0]?.cells.find(({ row, column }) => row === 1 && column === 1)?.input)
    .toEqual({ kind: "formula", formula: '=_xlfn.DISPIMG("ID_EE00112233445566778899AABBCCDDEE",1)' });
  expect(xlsx.restrictions).toContain("单元格图片");
  expect(xlsx.write(xlsx.snapshot)).toEqual(moved);
});

test("keeps readable cells and retained source when a metadata entry or a media target is invalid", () => {
  const parts = unzipSync(fixture("excel-cell-images.xlsx"));
  const metaPath = "xl/metadata.xml";
  const relsPath = "xl/richData/_rels/richValueRel.xml.rels";
  parts[metaPath] = strToU8(strFromU8(parts[metaPath]!).replace('<xlrd:rvb i="0"/>', '<xlrd:rvb i="1000"/>'));
  parts[relsPath] = strToU8(strFromU8(parts[relsPath]!).replace('Target="../media/image2.jpeg"', 'TargetMode="External" Target="https://example.com/only-local.jpg"'));
  const bytes = zipSync(parts);
  const xlsx = openXlsx("products", bytes);
  expect(at(xlsx, 0, 1, 1)).toBeUndefined();
  expect(at(xlsx, 0, 7, 2)).toBeUndefined();
  expect(at(xlsx, 0, 400, 2)?.alt).toBe("Distant product");
  expect(xlsx.snapshot.sheets[0]?.cells[0]?.input).toEqual({ kind: "value", value: "Frozen product" });
  expect(xlsx.restrictions.length).toBeGreaterThan(0);
  expect(xlsx.write(xlsx.snapshot)).toEqual(bytes);
});

test("declines oversized raster dimensions and duplicate WPS image identifiers without dropping the workbook", () => {
  const source = unzipSync(fixture("wps-cell-image.xlsx"));
  const path = "xl/cellimages.xml";
  const xml = strFromU8(source[path]!);
  const entry = /<etc:cellImage>.*?<\/etc:cellImage>/su.exec(xml)![0];
  const duplicate = { ...source, [path]: strToU8(xml.replace(entry, entry + entry)) };
  expect(openXlsx("duplicates", zipSync(duplicate)).cellImages.size).toBe(0);

  const bytes = source["xl/media/sample.png"]!;
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  header.setUint32(16, 40_000);
  header.setUint32(20, 40_000);
  expect(openXlsx("oversized", zipSync(source)).cellImages.size).toBe(0);
});
