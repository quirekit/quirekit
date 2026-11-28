import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openOFDSource } from "../source";
import { encodeUTF16Fixture } from "../test-support/encoding";
import { namespace, sourceFixture } from "../test-support/fixture";

/** Namespace early producers declared before the 2016 suffix. */
const legacy = "http://www.ofdspec.org";

/** @param page - Page body after its namespace. @param ns - Namespace declared by every part. @returns Package bytes. */
function fixture(page: string, ns = namespace): Uint8Array {
  return sourceFixture({
    "OFD.xml": `<ofd:OFD xmlns:ofd="${ns}" Version="1.0"><ofd:DocBody><ofd:DocRoot>Doc/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>`,
    "Doc/Document.xml": `<ofd:Document xmlns:ofd="${ns}"><ofd:CommonData><ofd:MaxUnitID>20</ofd:MaxUnitID></ofd:CommonData><ofd:Pages><ofd:Page ID="1" BaseLoc="Pages/P1.xml"/></ofd:Pages></ofd:Document>`,
    "Doc/Pages/P1.xml": `<ofd:Page xmlns:ofd="${ns}"><ofd:Content>${page}</ofd:Content></ofd:Page>`
  });
}

const path = (id: string, boundary?: string) => `<ofd:PathObject ID="${id}"${boundary === undefined ? "" : ` Boundary="${boundary}"`}><ofd:AbbreviatedData>M 0 0 L 5 5</ofd:AbbreviatedData></ofd:PathObject>`;

describe("foreign structure read leniently", () => {
  it("reads the legacy namespace as the standard one and writes the whole edited package back in the standard one", () => {
    const bytes = fixture(`<ofd:Layer ID="2">${path("3", "10 10 20 20")}</ofd:Layer>`, legacy);
    const source = openOFDSource(bytes), object = source.objects[0]!;
    expect(object.editable).toBe(true);
    const saved = unzipSync(source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 15 } }]).save());
    expect(strFromU8(saved["Doc/Pages/P1.xml"]!)).toContain(`<ofd:Page xmlns:ofd="${namespace}">`);
    expect(strFromU8(saved["Doc/Pages/P1.xml"]!)).toContain('Boundary="15 10 20 20"');
    expect(strFromU8(saved["Doc/Document.xml"]!)).toBe(strFromU8(unzipSync(bytes)["Doc/Document.xml"]!).replace(legacy, namespace));
    expect(strFromU8(saved["OFD.xml"]!)).toContain(`<ofd:OFD xmlns:ofd="${namespace}" Version="1.0">`);
    expect(saved["Doc/opaque.xml"]).toEqual(unzipSync(bytes)["Doc/opaque.xml"]);
    expect(openOFDSource(bytes).save()).toEqual(bytes);
  });

  it("keeps drawings without a valid Boundary out of the editable objects instead of refusing the document", () => {
    const source = openOFDSource(fixture(`<ofd:Layer ID="2">${path("3")}${path("4", "10 10 -5 20")}${path("5", "10 10 20 20")}</ofd:Layer>`));
    expect(source.objects.map(object => object.id)).toEqual(["5"]);
    expect(source.objects[0]!.editable).toBe(true);
  });

  it.each([["a reused layer ID", `<ofd:Layer ID="2">${path("3", "0 0 1 1")}</ofd:Layer><ofd:Layer ID="2"/>`],
    ["a zero layer ID", `<ofd:Layer ID="0">${path("3", "0 0 1 1")}</ofd:Layer>`]])("edits a document with %s, keeping the layer IDs as written", (_name, page) => {
    // Layers are found by their place in the page, so their IDs address nothing the editor changes.
    const bytes = fixture(page), source = openOFDSource(bytes), object = source.objects[0]!;
    expect(object.editable).toBe(true);
    expect(source.save()).toEqual(bytes);
    const moved = openOFDSource(source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 1 } }]).save());
    expect(moved.objects[0]!.boundary.x).toBe(1);
    expect(new TextDecoder().decode(moved.readEntry(moved.pages[0]!.path))).toContain(page.includes('ID="0"') ? 'Layer ID="0"' : '<ofd:Layer ID="2"/>');
    expect(moved.nextObjectId(moved.pages[0]!.documentPath)).toBeGreaterThan(3);
  });

  it.each([["a reused object ID", `<ofd:Layer ID="2">${path("3", "0 0 1 1")}${path("3", "2 2 1 1")}</ofd:Layer>`, /Duplicate OFD ID: 3/u],
    ["a layer ID an object also uses", `<ofd:Layer ID="3">${path("3", "0 0 1 1")}</ofd:Layer>`, /Duplicate OFD ID: 3/u],
    ["a zero object ID", `<ofd:Layer ID="2">${path("0", "0 0 1 1")}${path("3", "2 2 1 1")}</ofd:Layer>`, /Invalid OFD ID: 0/u]])("opens a document with %s read-only", (_name, page, reason) => {
    const bytes = fixture(page), source = openOFDSource(bytes), object = source.objects.find(item => item.id === "3")!;
    expect(object.editable).toBe(false);
    expect(object.restrictions.join(" ")).toMatch(reason);
    expect(source.hasValidObjectIds(object.documentPath)).toBe(false);
    expect(source.save()).toEqual(bytes);
  });
});

describe("archives with data before the ZIP", () => {
  it("opens a package behind a stub whose ZIP offsets count from the archive's own start", () => {
    const zip = fixture(`<ofd:Layer ID="2">${path("3", "10 10 20 20")}</ofd:Layer>`);
    const stub = new TextEncoder().encode("PK\u0005\u0006 self-extracting stub prefix\n");
    const prefixed = new Uint8Array(stub.length + zip.length);
    prefixed.set(stub);
    prefixed.set(zip, stub.length);
    const source = openOFDSource(prefixed);
    expect(source.objects.map(object => object.id)).toEqual(["3"]);
    expect(source.save()).toEqual(prefixed);
  });
});

describe("OFD XML character encodings", () => {
  const sample = "中文\u{20000}\u{2ebf0}";
  /** @param text - ASCII XML containing the character sample. @returns The bytes with the sample in GB 18030. */
  const gb = (text: string) => {
    const [before, after] = text.split(sample);
    // U+20000 and U+2EBF0 are in GB 18030's supplementary sequence, including the latter in Amendment 1.
    return new Uint8Array([...strToU8(before!), 0xd6, 0xd0, 0xce, 0xc4, 0x95, 0x32, 0x82, 0x36, 0x99, 0x39, 0xf8, 0x36, ...strToU8(after!)]);
  };
  const page = `<?xml version="1.0" encoding="GB18030"?><ofd:Page xmlns:ofd="${namespace}"><ofd:Content><ofd:Layer ID="2">`
    + `<ofd:TextObject ID="3" Boundary="10 10 40 10" Font="9" Size="5"><ofd:TextCode X="0" Y="5" DeltaX="5 5 5">${sample}</ofd:TextCode></ofd:TextObject></ofd:Layer></ofd:Content></ofd:Page>`;

  it("reads it, keeps it byte for byte when untouched and writes an edited part in UTF-8 with a matching declaration", () => {
    const entries = unzipSync(fixture(""));
    entries["Doc/Pages/P1.xml"] = gb(page);
    const bytes = zipSync(entries), source = openOFDSource(bytes), object = source.objects[0]!;
    expect(object.text?.codes[0]?.text).toBe(sample);
    expect(openOFDSource(bytes).save()).toEqual(bytes);
    const saved = unzipSync(source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 12 } }]).save())["Doc/Pages/P1.xml"]!;
    const text = strFromU8(saved);
    expect(text.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(text).toContain('Boundary="12 10 40 10"');
    expect(text).toContain(`>${sample}</ofd:TextCode>`);
    expect(openOFDSource(source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 12 } }]).save()).objects[0]!.text?.codes[0]?.text).toBe(sample);
  });

  it.each([["UTF-16", true, true], ["UTF-16", false, true], ["UTF-16BE", false, false], ["UTF-16LE", true, false]] as const)(
    "reads %s bytes in the entry and page (littleEndian=%s, BOM=%s), and only re-encodes edited parts",
    (declaration, littleEndian, bom) => {
      const entries = unzipSync(fixture(""));
      entries["OFD.xml"] = encodeUTF16Fixture(`<?xml version="1.0" encoding="${declaration}"?>${strFromU8(entries["OFD.xml"]!)}`, littleEndian, bom);
      entries["Doc/Pages/P1.xml"] = encodeUTF16Fixture(page.replace("GB18030", declaration), littleEndian, bom);
      const bytes = zipSync(entries), source = openOFDSource(bytes), object = source.objects[0]!;
      expect(object.text?.codes[0]?.text).toBe(sample);
      expect(source.save()).toEqual(bytes);
      const saved = source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 12 } }]).save();
      const edited = unzipSync(saved);
      expect(edited["OFD.xml"]).toEqual(entries["OFD.xml"]);
      expect(strFromU8(edited["Doc/Pages/P1.xml"]!)).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/u);
      expect(openOFDSource(saved).objects[0]).toMatchObject({ boundary: { x: 12 }, text: { codes: [{ text: sample }] } });
    }
  );

  it("normalizes a UTF-16 legacy namespace across the package when saving an edit", () => {
    const entries = unzipSync(fixture("", legacy));
    entries["OFD.xml"] = encodeUTF16Fixture(strFromU8(entries["OFD.xml"]!), false, true);
    entries["Doc/Pages/P1.xml"] = encodeUTF16Fixture(page.replace("GB18030", "UTF-16").replace(namespace, legacy), true, true);
    const source = openOFDSource(zipSync(entries)), object = source.objects[0]!;
    const saved = unzipSync(source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 12 } }]).save());
    for (const part of ["OFD.xml", "Doc/Document.xml", "Doc/Pages/P1.xml"]) expect(strFromU8(saved[part]!)).toContain(`xmlns:ofd="${namespace}"`);
  });

  it("rejects conflicting, missing or malformed UTF-16 signatures", () => {
    const entries = unzipSync(fixture(""));
    entries["Doc/Pages/P1.xml"] = encodeUTF16Fixture(page.replace("GB18030", "UTF-16BE"), true, true);
    expect(() => openOFDSource(zipSync(entries))).toThrow(/XML encoding/u);
    entries["Doc/Pages/P1.xml"] = encodeUTF16Fixture(page.replace("GB18030", "UTF-16"), true, false);
    expect(() => openOFDSource(zipSync(entries))).toThrow(/XML encoding/u);
    entries["Doc/Pages/P1.xml"] = encodeUTF16Fixture(page.replace("GB18030", "UTF-16"), false, true).subarray(0, -1);
    expect(() => openOFDSource(zipSync(entries))).toThrow(/XML encoding/u);
  });

  it("still refuses other declared encodings", () => {
    const entries = unzipSync(fixture(""));
    entries["Doc/Pages/P1.xml"] = strToU8(page.replace("GB18030", "Big5").replace(sample, "abcd"));
    expect(() => openOFDSource(zipSync(entries))).toThrow(/Unsupported XML encoding/u);
  });
});
