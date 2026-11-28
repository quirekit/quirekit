import { expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { OFDDocument, assertOFDPackage } from "../../index";
import { openOFDSource } from "../source";
import type { OFDSetGridChange } from "./types";

/** Creates a native grid-like drawing and an unrelated neighbour. @returns Original archive. */
async function fixture() {
  const document = OFDDocument.create(), page = document.addPage({ width: 210, height: 297 });
  page.drawPath({ boundary: { x: 20, y: 30, width: 80, height: 24 }, strokeColor: { value: [68, 85, 102] }, lineWidth: 0.3,
    commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 80, y: 24 }] });
  page.drawPath({ boundary: { x: 150, y: 160, width: 10, height: 10 }, strokeColor: { value: [255, 0, 0] },
    commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 10, y: 10 }] });
  return document.save();
}

/** Supplies positive, non-uniform native tracks. @param key - Original drawing. @returns Grid intent. */
function change(key: string): OFDSetGridChange {
  return { type: "set-grid", key, boundary: { x: 20, y: 30, width: 80, height: 40 }, rowHeights: [12, 28], columnWidths: [30, 50] };
}

it("writes standard paths while retaining paint, IDs, unrelated drawings and archive payloads", async () => {
  const entries = unzipSync(await fixture()); entries["Opaque.bin"] = new Uint8Array([1, 2, 3]);
  const bytes = zipSync(entries), source = openOFDSource(bytes), object = source.objects[0]!;
  const result = source.apply([change(object.key)]), xml = strFromU8(result.readEntry(object.pagePath)!);
  expect(result.getObject(object.key)!.boundary.height).toBe(40);
  expect(xml).toContain('LineWidth="0.3"'); expect(xml).toContain('Value="68 85 102"');
  expect(xml).toContain("M 0 12 L 80 12"); expect(xml).toContain("M 30 0 L 30 40");
  expect(result.objects[1]).toEqual(source.objects[1]); expect(result.readEntry("Opaque.bin")).toEqual(entries["Opaque.bin"]);
  expect(result.planSave().changedEntries).toEqual([object.pagePath]);
  assertOFDPackage(result.save()); expect(source.save()).toEqual(bytes);
});

it("rejects invalid tracks, conflicting writes and transformed paths without partial changes", async () => {
  const bytes = await fixture(), source = openOFDSource(bytes), object = source.objects[0]!, valid = change(object.key);
  for (const invalid of [[0, 40], [-1, 41], [12, 27], [Number.NaN, 40], Array(101).fill(40 / 101)]) {
    expect(() => source.apply([{ ...valid, rowHeights: invalid }])).toThrow();
    expect(source.save()).toEqual(bytes);
  }
  expect(() => source.apply([valid, valid])).toThrow(/Duplicate/);
  expect(() => source.apply([valid, { type: "set-boundary", key: object.key, boundary: object.boundary }])).toThrow(/overlaps/);
  const rotated = source.apply([{ type: "set-geometry", key: object.key, boundary: object.boundary, ctm: [0, 1, -1, 0, 0, 0] }]);
  expect(() => rotated.apply([valid])).toThrow(/untransformed/);
});

it("does not discard annotations or ambiguous path data, and respects signed-container protection", async () => {
  const bytes = await fixture(), source = openOFDSource(bytes), object = source.objects[0]!;
  for (const suffix of ["<!-- retained annotation -->", "<ofd:PrivateData>keep</ofd:PrivateData>"]) {
    const entries = unzipSync(bytes);
    entries[object.pagePath] = strToU8(strFromU8(entries[object.pagePath]!).replace("</ofd:AbbreviatedData>", `${suffix}</ofd:AbbreviatedData>`));
    const annotated = zipSync(entries), opaque = openOFDSource(annotated);
    expect(() => opaque.apply([change(object.key)])).toThrow(); expect(opaque.save()).toEqual(annotated);
  }
  const signed = unzipSync(bytes);
  signed["OFD.xml"] = strToU8(strFromU8(signed["OFD.xml"]!).replace("</ofd:DocBody>", "<ofd:Signatures>Signs.xml</ofd:Signatures></ofd:DocBody>"));
  expect(() => openOFDSource(zipSync(signed)).apply([change(object.key)])).toThrow(/Signature/);
});
