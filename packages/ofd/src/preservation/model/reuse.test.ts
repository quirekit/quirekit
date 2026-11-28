import { afterEach, describe, expect, it, vi } from "vitest";
import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";
import * as parsing from "../xml/parse";
import * as indexing from "./objects";
import { readSourceBase } from "./read";

/** Builds multiple independent pages with native editable text. @returns Complete original bytes. */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Logical" });
  for (let index = 0; index < 3; index++) {
    const page = document.addPage({ width: 210, height: 297 });
    for (const [offset, text] of ["AB", "CD"].entries()) page.drawText(text, { font, size: 4,
      boundary: { x: 20, y: 30 + offset * 10, width: 40, height: 8 }, codes: [{ text, x: 0, y: 4, deltaX: [4] }] });
  }
  return document.save();
}

afterEach(() => vi.restoreAllMocks());

describe("immutable source graph reuse", () => {
  it("parses and indexes only the structurally changed page across candidate preparation", async () => {
    const original = await fixture(), source = openOFDSource(original), object = source.objects[0]!;
    const parse = vi.spyOn(parsing, "parseSourceXml"), index = vi.spyOn(indexing, "indexSourceObjects");
    const edited = source.apply([{ type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
      { id: object.id, templateKey: object.key, size: 4, boundary: object.boundary, codes: [{ text: "EF", x: 0, y: 4, deltaX: [4] }] }
    ] }, { type: "set-custom-data", documentPath: object.documentPath, namespace: "urn:test", value: "metadata" }]);
    const pagePaths = new Set(source.pages.map(page => page.path));
    expect(parse.mock.calls.filter(([, path]) => pagePaths.has(path)).map(([, path]) => path)).toEqual([object.pagePath]);
    expect(index.mock.calls.map(([, page]) => page.path)).toEqual([object.pagePath]);
    expect(edited.getObject(source.objects[2]!.key)).toBe(source.objects[2]);
    expect(openOFDSource(edited.save()).getObject(object.key)!.text!.codes[0]!.text).toBe("EF");
    expect(source.save()).toEqual(original);
  });

  it("reads each new same-page XML and retains independent earlier revision entries", async () => {
    const original = await fixture(), source = openOFDSource(original), first = source.objects[0]!, second = source.objects[1]!;
    const changes = [first, second].map((object, index) => ({ type: "replace-text-objects" as const,
      anchorKey: object.key, keys: [object.key], objects: [{ id: object.id, templateKey: object.key,
        size: 4, boundary: object.boundary, codes: [{ text: index === 0 ? "FIRST" : "SECOND", x: 0, y: 4, deltaX: Array(index === 0 ? 4 : 5).fill(4) }] }] }));
    const entries = new Map<string, Uint8Array>(Object.entries(unzipSync(original))), graph = readSourceBase(original, entries);
    entries.set(first.pagePath, strToU8(strFromU8(entries.get(first.pagePath)!).replace("AB", "ZZ")));
    expect(strFromU8(graph.entries.get(first.pagePath)!)).toContain("AB");
    const edited = source.apply(changes), reopened = openOFDSource(edited.save());
    expect(reopened.getObject(first.key)!.text!.codes[0]!.text).toBe("FIRST");
    expect(reopened.getObject(second.key)!.text!.codes[0]!.text).toBe("SECOND");
    expect(source.save()).toEqual(original);
  });

  it.each(["edit", "period", "signature", "page-id"])("revalidates %s changes against the full reader", async change => {
    const original = await fixture(), entries = new Map<string, Uint8Array>(Object.entries(unzipSync(original)));
    const previous = readSourceBase(original, entries), page = previous.pages[0]!;
    const document = strFromU8(entries.get(page.documentPath)!);
    if (change === "edit") entries.set(page.documentPath, strToU8(document.replace("</ofd:Document>",
      "<ofd:Permissions><ofd:Edit>false</ofd:Edit></ofd:Permissions></ofd:Document>")));
    if (change === "period") entries.set(page.documentPath, strToU8(document.replace("</ofd:Document>",
      "<ofd:Permissions><ofd:ValidPeriod/></ofd:Permissions></ofd:Document>")));
    if (change === "signature") entries.set("OFD.xml", strToU8(strFromU8(entries.get("OFD.xml")!)
      .replace("</ofd:DocBody>", "<ofd:Signatures>Signs.xml</ofd:Signatures></ofd:DocBody>")));
    if (change === "page-id") entries.set(page.documentPath, strToU8(document.replace(`<ofd:Page ID="${page.id}"`, '<ofd:Page ID="999"')));
    const retained = readSourceBase(original, entries, previous), full = readSourceBase(original, entries);
    expect([...retained.objects]).toEqual([...full.objects]);
    expect(retained.documents).toEqual(full.documents);
    expect(retained.pages).toEqual(full.pages);
    expect(retained.signatureStatus).toBe(full.signatureStatus);
    const object = [...retained.objects.values()][0]!.object;
    expect(object).not.toBe([...previous.objects.values()][0]!.object);
    expect(object.editable).toBe(change === "page-id");
    expect(retained.xml.get(page.path)).toBe(previous.xml.get(page.path));
    const restored = readSourceBase(original, previous.entries, retained);
    expect([...restored.objects]).toEqual([...previous.objects]);
    expect([...restored.objects.values()][0]!.object.editable).toBe(true);
  });

  it("keeps cross-page ID and missing-reference validation when other pages are retained", async () => {
    const original = await fixture(), entries = new Map<string, Uint8Array>(Object.entries(unzipSync(original)));
    const previous = readSourceBase(original, entries), objects = [...previous.objects.values()];
    const first = objects[0]!.object, other = objects[2]!.object;
    entries.set(first.pagePath, strToU8(strFromU8(entries.get(first.pagePath)!).replace(`ID="${first.id}"`, `ID="${other.id}"`)));
    expect(() => readSourceBase(original, entries, previous)).toThrow(/Duplicate OFD ID/u);
    entries.set(first.pagePath, previous.entries.get(first.pagePath)!);
    entries.delete(other.pagePath);
    expect(() => readSourceBase(original, entries, previous)).toThrow(/Missing OFD entry/u);
    expect(previous.entries.has(other.pagePath)).toBe(true);
  });

  it("materializes pending field changes before structural writes and keeps the original revision", async () => {
    const original = await fixture(), source = openOFDSource(original), first = source.objects[0]!, second = source.objects[1]!;
    const boundary = { ...second.boundary, x: 24 };
    const moved = source.apply([{ type: "set-boundary", key: second.key, boundary }]);
    const edited = moved.apply([{ type: "replace-text-objects", anchorKey: first.key, keys: [first.key], objects: [
      { id: first.id, templateKey: first.key, boundary: first.boundary, size: 4, codes: [{ text: "EF", x: 0, y: 4, deltaX: [4] }] }
    ] }, { type: "set-custom-data", documentPath: first.documentPath, namespace: "urn:test", value: "metadata" }]);
    const reopened = openOFDSource(edited.save());
    expect(reopened.objects).toEqual(edited.objects);
    expect(reopened.getObject(second.key)!.boundary).toEqual(boundary);
    expect(reopened.readCustomData(first.documentPath, "urn:test")).toBe("metadata");
    expect(edited.getObject(source.objects[2]!.key)).toBe(source.objects[2]);
    expect(moved.getObject(first.key)!.text!.codes[0]!.text).toBe("AB");
    expect(source.save()).toEqual(original);
  });

  it("reports exact effective entry differences for fields, inverses and independently opened packages", async () => {
    const original = await fixture(), source = openOFDSource(original), first = source.objects[0]!;
    const moved = source.apply([{ type: "set-boundary", key: first.key, boundary: { ...first.boundary, x: 22 } }]);
    expect(moved.changedEntriesSince(source)).toEqual([first.pagePath]);
    expect(source.changedEntriesSince(moved)).toEqual([first.pagePath]);
    const restored = moved.apply([{ type: "set-boundary", key: first.key, boundary: first.boundary }]);
    expect(restored.changedEntriesSince(source)).toEqual([]);
    expect(openOFDSource(original).changedEntriesSince(source)).toEqual([]);
    const entries = unzipSync(original);
    entries["opaque.bin"] = Uint8Array.of(1, 2, 3);
    const extended = openOFDSource(zipSync(entries));
    expect(extended.changedEntriesSince(source)).toEqual(["opaque.bin"]);
    expect(source.changedEntriesSince(extended)).toEqual(["opaque.bin"]);
    expect(source.save()).toEqual(original);
  });
});
