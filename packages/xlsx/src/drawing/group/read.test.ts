import { readFileSync } from "node:fs";
import { openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, test } from "vitest";
import { openXlsx } from "../../package/read";
import { createXlsxDrawingLayout } from "../placement/axes";

/** @returns A native drawing with a mirrored group, a rotated subgroup and an independent picture. */
function nestedDrawing(): Uint8Array {
  const source = readFileSync(new URL("../../../test/fixtures/native-floating-pictures.xlsx", import.meta.url));
  const parts = unzipSync(source), path = "xl/drawings/drawing1.xml";
  const xml = strFromU8(parts[path]!);
  const group = '<xdr:grpSp><xdr:nvGrpSpPr><xdr:cNvPr id="4" name="Parent"/><xdr:cNvGrpSpPr/></xdr:nvGrpSpPr>'
    + '<xdr:grpSpPr><a:xfrm flipH="1"><a:off x="657225" y="228600"/><a:ext cx="952500" cy="762000"/>'
    + '<a:chOff x="10" y="20"/><a:chExt cx="100" cy="40"/></a:xfrm></xdr:grpSpPr>';
  const nested = '<xdr:grpSp><xdr:nvGrpSpPr><xdr:cNvPr id="5" name="Subgroup"/><xdr:cNvGrpSpPr/></xdr:nvGrpSpPr>'
    + '<xdr:grpSpPr><a:xfrm rot="5400000"><a:off x="30" y="25"/><a:ext cx="40" cy="20"/>'
    + '<a:chOff x="0" y="0"/><a:chExt cx="20" cy="20"/></a:xfrm></xdr:grpSpPr>'
    + '<xdr:sp><xdr:nvSpPr><xdr:cNvPr id="6" name="Nested rectangle"/><xdr:cNvSpPr/></xdr:nvSpPr>'
    + '<xdr:spPr><a:xfrm><a:off x="5" y="3"/><a:ext cx="8" cy="6"/></a:xfrm>'
    + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="DC143C"/></a:solidFill></xdr:spPr></xdr:sp></xdr:grpSp>';
  parts[path] = strToU8(xml.replace(/<xdr:pic>.*?<\/xdr:pic>/u, picture => group + picture.replace(
    /<a:xfrm>.*?<\/a:xfrm>/u, '<a:xfrm><a:off x="20" y="30"/><a:ext cx="20" cy="10"/></a:xfrm>'
  ) + nested + '</xdr:grpSp>'));
  return zipSync(parts);
}

test("projects group children from their native coordinate spaces and preserves the source package", () => {
  const bytes = nestedDrawing(), file = openXlsx("Grouped pictures", bytes);
  expect(file.restrictions).not.toEqual([]);
  expect(file.pictures).toHaveLength(1);
  expect(file.pictures?.[0]?.order).toBe(1);
  expect(file.groups).toHaveLength(1);
  const [group] = file.groups!;
  expect(group).toMatchObject({ name: "Parent", order: 0, width: 100, height: 80,
    anchor: { from: { row: 1, column: 1, x: 5, y: 4 } } });
  expect(group?.members).toMatchObject([
    { kind: "picture", width: 20, height: 20, transform: [-1, 0, 0, 1, 90, 20], picture: { alt: "合成测试图片" } },
    { kind: "shape", width: 32, height: 6, transform: [0, 1, 1, 0, 53, 10], shape: { name: "Nested rectangle", style: { fill: "#DC143C" } } }
  ]);
  expect(file.write(file.snapshot)).toEqual(bytes);
});

/** @param pictureRotation - Native rotation of the mirrored inner picture.
 * @returns A source group with quarter-turned root markers and differently scaled child axes. */
function quarterTurnedDrawing(pictureRotation: number): Uint8Array {
  const source = readFileSync(new URL("../../../test/fixtures/native-floating-pictures.xlsx", import.meta.url));
  const parts = unzipSync(source), path = "xl/drawings/drawing1.xml";
  const xml = strFromU8(parts[path]!);
  const root = '<xdr:grpSp><xdr:nvGrpSpPr><xdr:cNvPr id="4" name="Quarter-turn"/><xdr:cNvGrpSpPr/></xdr:nvGrpSpPr>'
    + '<xdr:grpSpPr><a:xfrm rot="5400000"><a:off x="857250" y="857250"/><a:ext cx="952500" cy="762000"/>'
    + '<a:chOff x="10" y="20"/><a:chExt cx="100" cy="40"/></a:xfrm></xdr:grpSpPr>';
  const inner = '<xdr:grpSp><xdr:nvGrpSpPr><xdr:cNvPr id="5" name="Mirrored"/><xdr:cNvGrpSpPr/></xdr:nvGrpSpPr>'
    + '<xdr:grpSpPr><a:xfrm rot="5400000" flipH="1"><a:off x="20" y="30"/><a:ext cx="20" cy="10"/>'
    + '<a:chOff x="0" y="0"/><a:chExt cx="20" cy="10"/></a:xfrm></xdr:grpSpPr>';
  const shape = '<xdr:sp><xdr:nvSpPr><xdr:cNvPr id="6" name="Turned rectangle"/><xdr:cNvSpPr/></xdr:nvSpPr>'
    + '<xdr:spPr><a:xfrm><a:off x="60" y="50"/><a:ext cx="10" cy="5"/></a:xfrm>'
    + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="DC143C"/></a:solidFill></xdr:spPr></xdr:sp>';
  parts[path] = strToU8(xml.replace(/<xdr:twoCellAnchor>.*?<\/xdr:twoCellAnchor>/u, anchor => anchor
    .replace(/<xdr:from>.*?<\/xdr:to>/u, '<xdr:from><xdr:col>0</xdr:col><xdr:colOff>952500</xdr:colOff>'
      + '<xdr:row>0</xdr:row><xdr:rowOff>762000</xdr:rowOff></xdr:from><xdr:to><xdr:col>0</xdr:col><xdr:colOff>1714500</xdr:colOff>'
      + '<xdr:row>0</xdr:row><xdr:rowOff>1714500</xdr:rowOff></xdr:to>')
    .replace(/<xdr:pic>.*?<\/xdr:pic>/u, picture => root + inner + picture.replace(/<a:xfrm>.*?<\/a:xfrm>/u,
      `<a:xfrm flipH="1" rot="${pictureRotation}"><a:off x="0" y="0"/><a:ext cx="20" cy="10"/></a:xfrm>`
    ) + "</xdr:grpSp>" + shape + "</xdr:grpSp>")));
  return zipSync(parts);
}

test("recovers the frame before rotating a two-cell group and composes a nested mirror", async () => {
  const bytes = quarterTurnedDrawing(0), file = openXlsx("Quarter-turned group", bytes);
  expect(file.restrictions).toEqual([]);
  expect(file.groups).toBeUndefined();
  expect(file.write(file.snapshot)).toEqual(bytes);
  const sheetId = file.snapshot.sheets[0]!.id;
  const axes = createXlsxDrawingLayout(file.appearance.sheets.get(sheetId)!)();
  const picture = file.snapshot.pictures!.find(member => member.name === "Picture 1")!;
  const shape = file.snapshot.shapes![0]!;
  expect(picture).toMatchObject({ rotation: 180, groupPath: [{ name: "Quarter-turn" }, { name: "Mirrored" }] });
  expect(picture.flipHorizontal).toBeUndefined();
  expect(axes.bounds(picture.anchor)).toEqual({ x: 1238250, y: 904875, width: 381000, height: 95250 });
  expect(shape).toMatchObject({ name: "Turned rectangle", rotation: 90, groupPath: [{ name: "Quarter-turn" }] });
  expect(axes.bounds(shape.anchor)).toEqual({ x: 1047750, y: 1238250, width: 95250, height: 95250 });

  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const target = parseWorkbookRange(sheetId, "A1:E10");
    const draft = book.prepare({ operationId: "release-turned-group", baseRevision: book.revision, commands: [
      { name: "ungroupDrawings", target, params: { ids: [picture.groupPath![0]!.id] } }
    ] });
    await book.commit(draft.id);
    const reopened = openXlsx("Released group", file.write(book.snapshot()));
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pictures!.find(member => member.id === picture.id)).toEqual({ ...picture, groupPath: picture.groupPath!.slice(1) });
    expect(reopened.snapshot.shapes![0]).toMatchObject({ id: shape.id, rotation: 90, anchor: shape.anchor });
    expect(reopened.snapshot.shapes![0]!.groupPath).toBeUndefined();
  } finally { await book.close(); }
});

test("preserves a sheared member and the rest of its drawing in the original file", () => {
  const bytes = quarterTurnedDrawing(2700000), file = openXlsx("Sheared group", bytes);
  expect(file.restrictions.length).toBeGreaterThan(0);
  expect(file.groups?.[0]?.members).toHaveLength(2);
  expect(file.snapshot.shapes ?? []).toHaveLength(0);
  expect(file.snapshot.pictures ?? []).toHaveLength(0);
  expect(file.write(file.snapshot)).toEqual(bytes);
});
