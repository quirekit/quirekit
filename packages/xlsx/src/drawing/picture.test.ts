/// <reference types="node" />

import { readFileSync } from "node:fs";
import { openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, test } from "vitest";
import { openXlsx } from "../package/read";

test("projects embedded pictures in source order with the native anchor modes and preserves the original drawing", () => {
  const bytes = Uint8Array.from(readFileSync(new URL("../../test/fixtures/floating-pictures.xlsx", import.meta.url)));
  const source = openXlsx("浮动图片", bytes);
  const pictures = source.pictures!;
  const [sheet] = source.snapshot.sheets;
  expect(sheet?.cells[0]?.input).toEqual({ kind: "value", value: "图片位置" });
  expect(pictures.map(({ order, anchor: { sheetId, from, to } }) => [order, sheetId, from, to])).toEqual([
    [0, sheet?.id, { row: 1, column: 1, x: 4, y: 2 }, { row: 1, column: 1, x: 88, y: 16 }],
    [1, sheet?.id, { row: 6, column: 0, x: 5, y: 2 }, { row: 6, column: 1, x: 20, y: 16 }],
    [3, sheet?.id, { row: 0, column: 0, x: 10, y: 143 }, { row: 0, column: 0, x: 86, y: 157 }],
    [4, sheet?.id, { row: 39, column: 0, x: 4, y: 2 }, { row: 39, column: 0, x: 100, y: 14 }],
    [5, sheet?.id, { row: 0, column: 0, x: 4, y: 164 }, { row: 0, column: 0, x: 100, y: 176 }]
  ]);
  expect(pictures[1]?.picture).toMatchObject({ crop: { left: 0.1, top: 0, right: 0, bottom: 0 }, flipHorizontal: true });
  for (const { picture } of pictures) expect(picture.asset).toBe(pictures[0]?.picture.asset);
  expect(pictures[0]?.picture.asset).toMatchObject({ mimeType: "image/png", width: 30, height: 12 });
  expect(source.restrictions).toContain("绘图或图表");
  expect(source.write(source.snapshot)).toEqual(bytes);
  const edited = { ...source.snapshot, sheets: source.snapshot.sheets.map((item, index) => index === 0
    ? { ...item, cells: [{ row: 0, column: 0, input: { kind: "value" as const, value: "改动" } }] } : item) };
  expect(() => source.write(edited)).toThrow("仅可原样下载");
  expect(source.original()).toEqual(bytes);
});

test("round-trips native XlsxWriter pictures and shares one drawing with an editable chart", async () => {
  const original = new Uint8Array(readFileSync(new URL("../../test/fixtures/native-floating-pictures.xlsx", import.meta.url)));
  const native = unzipSync(original), drawingPart = "xl/drawings/drawing1.xml";
  native[drawingPart] = strToU8(strFromU8(native[drawingPart]!)
    // The native 270° frame swaps the 128 × 72 pixel source around the same center.
    .replace("<xdr:colOff>47625</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>38100</xdr:rowOff>",
      "<xdr:colOff>314325</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>152400</xdr:rowOff>")
    .replace("<xdr:to><xdr:col>3</xdr:col><xdr:colOff>47625</xdr:colOff><xdr:row>4</xdr:row><xdr:rowOff>152400</xdr:rowOff>",
      "<xdr:to><xdr:col>2</xdr:col><xdr:colOff>390525</xdr:colOff><xdr:row>8</xdr:row><xdr:rowOff>38100</xdr:rowOff>")
    .replace("<a:xfrm>", '<a:xfrm rot="-5400000" flipH="1">')
    .replace('y="228600"', 'y="609600"')
    .replace("<a:stretch>", '<a:srcRect l="12500"/><a:stretch>'));
  const bytes = zipSync(native);
  const source = openXlsx("Native", bytes);
  const sheetId = source.snapshot.sheets[0]!.id;
  expect(source.restrictions).toEqual([]);
  expect(source.write(source.snapshot)).toEqual(bytes);
  const [png, jpeg] = source.snapshot.pictures!;
  expect(png).toMatchObject({ name: "Picture 1", alt: "合成测试图片", rotation: 270, flipHorizontal: true, crop: { left: 0.125 }, anchor: {
    from: { row: 3, column: 1, x: 5, y: 4 }, to: { row: 6, column: 3, x: 5, y: 16 } } });
  expect(source.snapshot.imageAssets?.map(media => media.mimeType)).toEqual(["image/png", "image/jpeg"]);
  expect(openXlsx("Independent reader", bytes).snapshot.imageAssets).toEqual(source.snapshot.imageAssets);
  const workbook = await openWorkbook(source.snapshot);
  try {
    const chart = workbook.prepare({ operationId: "chart-after-pictures", baseRevision: 0, commands: [{
      name: "createChart", target: parseWorkbookRange(sheetId, "A1:A3"), params: { type: "column", title: "Alongside pictures" }
    }] });
    await workbook.commit(chart.id);
    const update = workbook.prepare({ operationId: "update-native-picture", baseRevision: 1, commands: [{
      name: "updateFloatingPicture", target: parseWorkbookRange(sheetId, "B4:D7"), params: { id: png!.id, alt: "已移动", rotation: 45.25,
        position: { from: { cell: "C5", x: 3, y: 2 }, to: { cell: "E8", x: 3, y: 14 } } }
    }] });
    await workbook.commit(update.id);
    const output = source.write(workbook.snapshot());
    const parts = unzipSync(output);
    const drawing = strFromU8(parts["xl/drawings/drawing1.xml"]!);
    expect(drawing).toContain('rot="2715000"');
    expect(drawing).toContain("<xdr:from><xdr:col>2</xdr:col><xdr:colOff>295275</xdr:colOff><xdr:row>2</xdr:row><xdr:rowOff>133350</xdr:rowOff>");
    expect(drawing).toContain('<a:ext cx="1219200" cy="685800"/>');
    expect(drawing.lastIndexOf("<xdr:pic>")).toBeLessThan(drawing.indexOf("<xdr:graphicFrame>"));
    expect(parts["xl/media/image1.png"]).toEqual(unzipSync(bytes)["xl/media/image1.png"]);
    const reopened = openXlsx("Edited", output);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pictures).toMatchObject([{ id: png!.id, alt: "已移动", order: 0, rotation: 45.25, flipHorizontal: true, crop: { left: 0.125 },
      anchor: { from: { row: 4, column: 2, x: 3, y: 2 } } }, { id: jpeg!.id, order: 1 }]);
    expect(reopened.snapshot.charts).toMatchObject([{ title: "Alongside pictures", order: 2 }]);
    expect(openXlsx("Second room member", output).write(reopened.snapshot)).toEqual(output);
    const resized = reopened.write({ ...reopened.snapshot, sheets: reopened.snapshot.sheets.map(sheet => ({
      ...sheet, dimensions: { ...sheet.dimensions, rows: [], columns: [{ first: 2, last: 2, size: 16.25 }] }
    })) });
    expect(strFromU8(unzipSync(resized)[drawingPart]!)).not.toBe(drawing);
    expect(openXlsx("Resized columns", resized).snapshot.pictures).toEqual(reopened.snapshot.pictures);
    const originalPicture = reopened.snapshot.pictures![0]!;
    const atOrigin = { ...originalPicture, rotation: 90, anchor: { sheetId,
      from: { row: 0, column: 0, x: 0, y: 0 }, to: { row: 3, column: 2, x: 0, y: 12 } } };
    const nearEdge = reopened.write({ ...reopened.snapshot, pictures: [atOrigin, reopened.snapshot.pictures![1]!] });
    const edgeXml = strFromU8(unzipSync(nearEdge)[drawingPart]!);
    expect(edgeXml).toContain("<xdr:from><xdr:col>0</xdr:col><xdr:colOff>266700</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff>");
    expect(openXlsx("Sheet edge", nearEdge).snapshot.pictures?.[0]).toEqual(atOrigin);
    const withoutPng = reopened.write({ ...reopened.snapshot, pictures: reopened.snapshot.pictures?.slice(1) });
    const remaining = unzipSync(withoutPng);
    expect(remaining["xl/media/image1.png"]).toBeUndefined();
    expect(remaining["xl/media/image2.jpeg"]).toBeDefined();
    expect(openXlsx("Remaining", withoutPng).snapshot.charts).toHaveLength(1);
  } finally { await workbook.close(); }
});
