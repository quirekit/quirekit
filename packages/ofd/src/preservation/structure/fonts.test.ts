import { describe, expect, it } from "vitest";
import { OFDDocument, assertOFDPackage } from "../../index";
import { openOFDSource } from "../source";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

/** Creates a small source graph for format-level resource and permission checks.
 * @returns Complete source archive.
 */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Source" });
  document.addPage({ width: 210, height: 297 }).drawText("A", { font, size: 4,
    boundary: { x: 20, y: 30, width: 40, height: 10 }, codes: [{ text: "A", x: 0, y: 4 }] });
  return document.save();
}

describe("source font resources", () => {
  it("distinguishes document fonts from page-local declarations for semantic defaults", async () => {
    const bytes = await fixture(), source = openOFDSource(bytes), object = source.objects[0]!;
    expect(source.hasDocumentFont(object.documentPath, object.text!.fontId!)).toBe(true);
    expect(source.hasDocumentFont(object.documentPath, "999")).toBe(false);
    expect(source.hasDocumentFont("OFD.xml", object.text!.fontId!)).toBe(false);
    const entries = unzipSync(bytes);
    entries[object.pagePath] = strToU8(strFromU8(entries[object.pagePath]!).replace("<ofd:Content>", "<ofd:PageRes>LocalRes.xml</ofd:PageRes><ofd:Content>"));
    const folder = object.pagePath.slice(0, object.pagePath.lastIndexOf("/") + 1);
    entries[`${folder}LocalRes.xml`] = strToU8('<ofd:Res xmlns:ofd="http://www.ofdspec.org/2016" BaseLoc="."><ofd:Fonts><ofd:Font ID="999" FontName="Local"/></ofd:Fonts></ofd:Res>');
    const local = openOFDSource(zipSync(entries));
    expect(local.hasDocumentFont(object.documentPath, "999")).toBe(false);
    expect(local.hasDocumentFont(object.documentPath, object.text!.fontId!)).toBe(true);
  });
  it("embeds a separate native font and verifies all repeated resource links", async () => {
    const original = await fixture(), source = openOFDSource(original), object = source.objects[0]!;
    const id = String(source.nextObjectId(object.documentPath));
    const edited = source.apply([
      { type: "embed-font", documentPath: object.documentPath, id, name: "Fallback", data: Uint8Array.of(0, 1, 0, 0, 1, 2) },
      { type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
        { id: object.id, templateKey: object.key, boundary: object.boundary, size: 4, fontId: id,
          codes: [{ text: "B", x: 0, y: 4 }], glyphs: [7] }
      ] }
    ]);
    assertOFDPackage(edited.save());
    expect(openOFDSource(edited.save()).objects[0]!.text!.fontId).toBe(id);
    const before = unzipSync(original), after = unzipSync(edited.save());
    for (const path of Object.keys(before).filter(path => !edited.planSave().changedEntries.includes(path))) expect(after[path]).toEqual(before[path]);
    expect(source.save()).toEqual(original);
  });

  it("rejects missing references and partial font transactions without changing the source", async () => {
    const source = openOFDSource(await fixture()), object = source.objects[0]!;
    expect(() => source.apply([{ type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
      { id: object.id, templateKey: object.key, boundary: object.boundary, size: 4, fontId: "999",
        codes: [{ text: "B", x: 0, y: 4 }] }
    ] }])).toThrow(/font reference/u);
    expect(() => source.apply([{ type: "embed-font", documentPath: object.documentPath,
      id: String(source.nextObjectId(object.documentPath)), name: "Invalid", data: new Uint8Array() }])).toThrow();
    expect(source.modified).toBe(false);
  });

  it("enforces signed-container restrictions before embedding fonts", async () => {
    const entries = unzipSync(await fixture());
    entries["OFD.xml"] = strToU8(strFromU8(entries["OFD.xml"]!).replace("</ofd:DocBody>", "<ofd:Signatures>Signs.xml</ofd:Signatures></ofd:DocBody>"));
    const source = openOFDSource(zipSync(entries)), object = source.objects[0]!;
    expect(() => source.apply([{ type: "embed-font", documentPath: object.documentPath,
      id: String(source.nextObjectId(object.documentPath)), name: "Blocked", data: Uint8Array.of(0, 1, 0, 0, 1, 2) }])).toThrow(/Signature/u);
    expect(source.modified).toBe(false);
  });
});
