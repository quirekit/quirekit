/// <reference types="node" />

import { readFileSync } from "node:fs";
import { openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, test } from "vitest";
import { createXlsx } from "../create";
import { openXlsx } from "../package/read";

const drawing = "xl/drawings/drawing1.xml";

/** @param targetId - Optional native drawing identity referenced from the start.
 * @returns A worksheet with a WPS-style themed connector. */
function themedConnector(targetId?: number): Uint8Array {
  const source = readFileSync(new URL("../../test/fixtures/native-worksheet-shapes.xlsx", import.meta.url));
  const zip = unzipSync(source);
  const xml = strFromU8(zip[drawing]!);
  const markers = `<xdr:from><xdr:col>2</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>4</xdr:row><xdr:rowOff>28575</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>5</xdr:col><xdr:colOff>9525</xdr:colOff><xdr:row>4</xdr:row><xdr:rowOff>28575</xdr:rowOff></xdr:to>`;
  const binding = targetId === undefined ? "" : `<a:stCxn id="${targetId}" idx="3"/>`;
  const connector = `<xdr:twoCellAnchor>${markers}<xdr:cxnSp>
    <xdr:nvCxnSpPr><xdr:cNvPr id="50" name="Review line"/><xdr:cNvCxnSpPr>${binding}</xdr:cNvCxnSpPr></xdr:nvCxnSpPr>
    <xdr:spPr><a:xfrm flipH="1"/><a:prstGeom prst="bentConnector3"><a:avLst/></a:prstGeom>
      <a:ln><a:headEnd type="none"/><a:tailEnd type="arrow" w="sm" len="lg"/></a:ln></xdr:spPr>
    <xdr:style><a:lnRef idx="2"><a:srgbClr val="305080"/></a:lnRef></xdr:style>
    </xdr:cxnSp><xdr:clientData/></xdr:twoCellAnchor>`;
  zip[drawing] = strToU8(xml.replace(/<\/(?:\w+:)?wsDr>$/u, end => connector + end));
  return zipSync(zip);
}

test("reads a flat themed native connector, preserves its unchanged package and reopens a reversed vertical line", async () => {
  const bytes = themedConnector(), original = openXlsx("Connector", bytes);
  expect(original.restrictions).toEqual([]);
  const line = original.snapshot.shapes!.find(shape => shape.connector)!;
  expect(line).toMatchObject({ preset: "bentConnector3", style: { stroke: "#305080", strokeWidth: 8 / 3, fill: null },
    connector: { flipHorizontal: true, tailEnd: { type: "arrow", width: "sm", length: "lg" } },
    anchor: { from: { row: 4, column: 2, y: 3 }, to: { row: 4, column: 5, y: 3 } } });
  expect(original.write(original.snapshot)).toEqual(bytes);
  const workbook = await openWorkbook(original.snapshot);
  try {
    const target = parseWorkbookRange(line.anchor.sheetId, "F5:F10");
    const next = workbook.prepare({ operationId: "move-native-connector", baseRevision: 0, commands: [{
      name: "updateFloatingShape", target, params: { id: line.id,
        endpoints: { start: { cell: "F10", y: 3 }, end: { cell: "F5", y: 3 } }, style: { stroke: "#405080" } }
    }] });
    await workbook.commit(next.id);
    const saved = original.write(workbook.snapshot());
    const xml = strFromU8(unzipSync(saved)[drawing]!);
    expect(xml).toContain('<a:xfrm flipV="1"><a:off');
    expect(xml).toMatch(/<a:ext cx="0" cy="[1-9]\d*"\/>/u);
    expect(xml).toContain('<a:tailEnd type="arrow" w="sm" len="lg"/>');
    const restored = openXlsx("Reopened", saved);
    expect(restored.restrictions).toEqual([]);
    expect(restored.snapshot.shapes!.find(shape => shape.id === line.id)).toMatchObject({
      anchor: { from: { row: 4, column: 5, y: 3 }, to: { row: 9, column: 5, y: 3 } },
      connector: { flipVertical: true, tailEnd: line.connector?.tailEnd }, style: { stroke: "#405080" }
    });

    const fresh = openXlsx("Fresh", createXlsx(workbook.snapshot()));
    expect(fresh.snapshot.shapes!.find(shape => shape.id === line.id)?.anchor).toEqual(restored.snapshot.shapes!.find(shape => shape.id === line.id)?.anchor);

    await workbook.commit(workbook.prepare({ operationId: "rotate-flat-connector", baseRevision: workbook.revision, commands: [{
      name: "updateFloatingShape", target, params: { id: line.id, rotation: 90 }
    }] }).id);
    const turned = openXlsx("Rotated connector", original.write(workbook.snapshot()));
    expect(turned.restrictions).toEqual([]);
    expect(turned.snapshot.shapes!.find(shape => shape.id === line.id)).toEqual(workbook.shapes().find(shape => shape.id === line.id));
  } finally { await workbook.close(); }
});

test("maps a native connector's forward reference to a stable target and writes it after rotation", async () => {
  const zip = unzipSync(themedConnector(2));
  const xml = strFromU8(zip[drawing]!);
  const connectorFrame = xml.slice(xml.lastIndexOf("<xdr:twoCellAnchor>"), xml.lastIndexOf("</xdr:wsDr>"));
  expect(connectorFrame).toContain("Review line");
  zip[drawing] = strToU8(xml.replace(connectorFrame, "").replace(/(<(?:\w+:)?wsDr\b[^>]*>)/u, root => root + connectorFrame));
  const bytes = zipSync(zip), file = openXlsx("Attached", bytes);
  expect(file.restrictions).toEqual([]);
  expect(file.write(file.snapshot)).toEqual(bytes);
  const attached = file.snapshot.shapes!.find(shape => shape.connector)!;
  const text = file.snapshot.shapes!.find(shape => shape.preset === "textBox")!;
  expect(attached.connector?.startConnection).toEqual({ shapeId: text.id, site: 3 });
  expect(attached.order).toBeLessThan(text.order);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const shapeRange = parseWorkbookRange(text.anchor.sheetId, "B2");
    const proposal = workbook.prepare({ operationId: "turn-bound-textbox", baseRevision: 0,
      commands: [{ name: "updateFloatingShape", target: shapeRange, params: { id: text.id, rotation: 90 } }] });
    await workbook.commit(proposal.id);
    const saved = file.write(workbook.snapshot());
    const native = strFromU8(unzipSync(saved)[drawing]!);
    expect(native).toContain('<a:stCxn id="2" idx="3"/>');
    expect(native).toContain('<a:xfrm rot="5400000">');
    const reopened = openXlsx("Rotated", saved);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.shapes!.find(shape => shape.id === attached.id)?.connector?.startConnection).toEqual({ shapeId: text.id, site: 3 });

    const detach = workbook.prepare({ operationId: "detach-bound-textbox", baseRevision: workbook.revision,
      commands: [{ name: "updateFloatingShape", target: shapeRange, params: { id: attached.id, connector: { startConnection: null } } }] });
    await workbook.commit(detach.id);
    const free = file.write(workbook.snapshot());
    expect(strFromU8(unzipSync(free)[drawing]!)).not.toContain("<a:stCxn");
    expect(openXlsx("Detached", free).snapshot.shapes!.find(shape => shape.id === attached.id)?.connector).toBeDefined();
  } finally { await workbook.close(); }
});

test("previews a missing target without dropping its native binding from the original package", () => {
  const bytes = themedConnector(901), file = openXlsx("Unresolved attachment", bytes);
  expect(file.restrictions).toContain("绘图或图表");
  expect(file.snapshot.shapes?.some(shape => shape.connector)).not.toBe(true);
  expect(file.shapes?.find(shape => shape.connector)).toMatchObject({ preset: "bentConnector3", connector: { flipHorizontal: true } });
  expect(file.write(file.snapshot)).toEqual(bytes);
});

test("reorders native drawing anchors without re-encoding a connector's transform or style", async () => {
  const original = themedConnector(2), file = openXlsx("Layered connector", original);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const line = workbook.shapes().find(shape => shape.connector)!;
    await workbook.commit(workbook.prepare({ operationId: "send-connector-back", baseRevision: 0,
      commands: [{ name: "reorderDrawings", target: parseWorkbookRange(line.anchor.sheetId, "C5"),
        params: { direction: "back", ids: [line.id] } }] }).id);
    const saved = file.write(workbook.snapshot());
    const xml = strFromU8(unzipSync(saved)[drawing]!);
    expect(xml.indexOf('name="Review line"')).toBeLessThan(xml.indexOf("<xdr:sp>"));
    expect(xml).toContain('<a:xfrm flipH="1"/>');
    expect(xml).toContain('<a:stCxn id="2" idx="3"/>');
    expect(xml).toContain('<a:lnRef idx="2"><a:srgbClr val="305080"/></a:lnRef>');
    const reopened = openXlsx("Reordered connector", saved);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.shapes?.[0]).toEqual({ ...line, order: 0 });
  } finally { await workbook.close(); }
});

test("writes coincident connection sites and reopens them as an editable relation", async () => {
  const seed = openXlsx("Bound point", themedConnector());
  const workbook = await openWorkbook(seed.snapshot, { appearance: seed.appearance });
  const target = workbook.shapes().find(shape => shape.preset === "textBox")!;
  const binding = { shapeId: target.id, site: 0 };
  try {
    await workbook.commit(workbook.prepare({
      operationId: "coincident-bound-endpoints", baseRevision: 0, commands: [{
        name: "createFloatingShape", target: parseWorkbookRange(target.anchor.sheetId, "A1"), params: {
          name: "Bound point", preset: "line", connector: { startConnection: binding, endConnection: binding }
        }
      }]
    }).id);
    const line = workbook.shapes().find(shape => shape.name === "Bound point")!;
    expect(line.anchor.from).toEqual(line.anchor.to);
    const saved = seed.write(workbook.snapshot());
    const reopened = openXlsx("Bound point", saved);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.shapes!.find(shape => shape.id === line.id)?.connector).toEqual({ startConnection: binding, endConnection: binding });
  } finally { await workbook.close(); }
});
