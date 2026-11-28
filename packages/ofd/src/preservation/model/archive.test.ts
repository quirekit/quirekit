import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openOFDSource } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";

/** Builds a declared archive without claiming complete archival conformance.
 * @param prefix - Namespace spelling of the standard root.
 * @param empty - Whether the page has no drawing objects.
 * @returns External-style archive bytes with opaque members retained. */
function archiveFixture(prefix: string, empty = false): Uint8Array {
  const tag = prefix ? `${prefix}:` : "";
  return sourceFixture({
    "OFD.xml": `<${tag}OFD xmlns${prefix ? `:${prefix}` : ""}="${namespace}" Version="1.0" DocType="OFD-A"><${tag}DocBody><${tag}DocRoot>/Doc/Document.xml</${tag}DocRoot></${tag}DocBody></${tag}OFD>`,
    ...(empty ? { "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2"/></Content></Page>` } : {})
  });
}

describe("declared OFD-A preservation policy", () => {
  it.each(["", "archive"])("retains bytes and rejects object edits with namespace prefix %j", prefix => {
    const bytes = archiveFixture(prefix), source = openOFDSource(bytes), object = source.objects[0]!;
    expect(source.documentType).toBe("OFD-A");
    expect(source.signatureStatus).toBe("absent");
    expect(object.editable).toBe(false);
    expect(() => source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 15 } }])).toThrow(/OFD-A/);
    expect(source.apply([])).toBe(source);
    expect(source.modified).toBe(false);
    expect(source.save()).toEqual(bytes);
  });

  it("rejects page, metadata and resource changes even when the document has no objects", () => {
    const bytes = archiveFixture("", true), source = openOFDSource(bytes), page = source.pages[0]!;
    expect(source.objects).toHaveLength(0);
    expect(() => source.apply([{ type: "set-page-area", pagePath: page.path,
      physicalBox: { x: 0, y: 0, width: 210, height: 297 }, contentBox: { x: 20, y: 20, width: 170, height: 257 } }])).toThrow(/OFD-A/);
    expect(() => source.apply([{ type: "set-custom-data", documentPath: page.documentPath,
      namespace: "urn:editor", value: "changed" }])).toThrow(/OFD-A/);
    expect(() => source.apply([{ type: "embed-font", documentPath: page.documentPath,
      id: "7", name: "New font", data: new Uint8Array() }])).toThrow(/OFD-A/);
    expect(source.planSave().changedEntries).toEqual([]);
    expect(source.save()).toEqual(bytes);
  });

  it("keeps ordinary OFD editable without relabelling the document or dropping opaque entries", () => {
    const source = openOFDSource(sourceFixture()), object = source.objects[0]!;
    expect(source.documentType).toBe("OFD");
    expect(object.editable).toBe(true);
    const edited = source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 15 } }]);
    expect(openOFDSource(edited.save()).documentType).toBe("OFD");
    expect(edited.readEntry("OFD.xml")).toEqual(source.readEntry("OFD.xml"));
    expect(edited.readEntry("Doc/opaque.xml")).toEqual(source.readEntry("Doc/opaque.xml"));
    expect(edited.releaseArchive()).toBe(edited);
  });

  it.each(["", "archive"])("explicitly creates an editable working revision without rewriting the original (%j)", prefix => {
    const bytes = archiveFixture(prefix), source = openOFDSource(bytes), entries = unzipSync(bytes);
    const working = source.releaseArchive();
    expect(working.documentType).toBe("OFD");
    expect(working.modified).toBe(true);
    expect(working.planSave().changedEntries).toEqual(["OFD.xml"]);
    expect(working.objects.map(object => object.key)).toEqual(source.objects.map(object => object.key));
    expect(working.objects.every(object => object.editable)).toBe(true);
    for (const [path, data] of Object.entries(entries)) {
      expect(working.readEntry(path)).toEqual(path === "OFD.xml" ? strToU8(strFromU8(data).replace('DocType="OFD-A"', 'DocType="OFD"')) : data);
    }
    const object = working.objects[0]!;
    const edited = working.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 15 } }]);
    expect(openOFDSource(edited.save()).objects[0]!.boundary.x).toBe(15);
    expect(openOFDSource(edited.save()).documentType).toBe("OFD");
    expect(working.releaseArchive()).toBe(working);
    expect(source.documentType).toBe("OFD-A");
    expect(source.modified).toBe(false);
    expect(source.save()).toEqual(bytes);
  });

  it.each(["signature", "permission", "validity", "versions", "version"])("does not release an independent %s restriction", kind => {
    const entries = unzipSync(archiveFixture("", true));
    const root = strFromU8(entries["OFD.xml"]!), document = strFromU8(entries["Doc/Document.xml"]!);
    if (kind === "signature") entries["OFD.xml"] = strToU8(root.replace("</DocBody>", "<Signatures>Signs.xml</Signatures></DocBody>"));
    if (kind === "versions") entries["OFD.xml"] = strToU8(root.replace("</DocBody>", "<Versions/></DocBody>"));
    if (kind === "version") entries["OFD.xml"] = strToU8(root.replace('Version="1.0"', 'Version="2.0"'));
    if (kind === "permission" || kind === "validity") entries["Doc/Document.xml"] = strToU8(document.replace("<o:Pages>",
      `<o:Permissions>${kind === "permission" ? "<o:Edit>false</o:Edit>" : "<o:ValidPeriod/>"}</o:Permissions><o:Pages>`));
    const bytes = zipSync(entries), source = openOFDSource(bytes);
    expect(() => source.releaseArchive()).toThrow(/Signature|permission|Versioned|version|Time-dependent/);
    expect(source.save()).toEqual(bytes);
  });

  it("changes only the declared attribute among a BOM, comments, entities and alternate quotes", () => {
    const entries = unzipSync(archiveFixture("archive"));
    const root = "\uFEFF<!-- DocType='OFD-A' -->\r\n" + strFromU8(entries["OFD.xml"]!)
      .replace('DocType="OFD-A"', "DocType = 'OFD&#45;A' data-label='OFD-A'");
    entries["OFD.xml"] = strToU8(root);
    const bytes = zipSync(entries), source = openOFDSource(bytes), working = source.releaseArchive();
    expect(working.readEntry("OFD.xml")).toEqual(strToU8(root.replace("DocType = 'OFD&#45;A'", "DocType = 'OFD'")));
    expect(source.save()).toEqual(bytes);
  });

  it("allows structural editing on an empty page after explicit release", () => {
    const source = openOFDSource(archiveFixture("", true)), working = source.releaseArchive();
    const page = working.pages[0]!;
    const edited = working.apply([{ type: "set-page-area", pagePath: page.path,
      physicalBox: { x: 0, y: 0, width: 210, height: 297 }, contentBox: { x: 20, y: 20, width: 170, height: 257 } }]);
    expect(openOFDSource(edited.save()).getPageArea(page.path)?.contentBox).toEqual({ x: 20, y: 20, width: 170, height: 257 });
    expect(source.documentType).toBe("OFD-A");
  });
});
