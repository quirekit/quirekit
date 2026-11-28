import { describe, expect, it } from "vitest";
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
import { OFDDocument, assertOFDPackage } from "../../index";
import { openOFDSource } from "../source";

const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg=="), character => character.charCodeAt(0));
const white = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII="), character => character.charCodeAt(0));

/** @returns A package containing text, a path and an inserted independent image. */
async function fixture() {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Sans" });
  document.addPage({ width: 210, height: 297, contentBox: { x: 20, y: 20, width: 170, height: 257 } }).drawText("anchor", { font, size: 4, boundary: { x: 20, y: 20, width: 50, height: 10 }, codes: [{ text: "anchor", x: 0, y: 4, deltaX: [4, 4, 4, 4, 4] }] });
  const source = openOFDSource(await document.save()), anchor = source.objects[0]!;
  return source.apply([{ type: "insert-image", anchorKey: anchor.key, id: String(source.nextObjectId(anchor.documentPath)),
    boundary: { x: 20, y: 40, width: 80, height: 40 }, data: png }]);
}

describe("isolated image replacement and content evidence", () => {
  it("replaces bytes without reallocating objects/resources and preserves placement", async () => {
    const source = await fixture(), image = source.objects.find(object => object.kind === "ImageObject")!;
    const evidence = source.getObjectFingerprint(image.key, true);
    const moved = source.apply([{ type: "set-geometry", key: image.key, boundary: { ...image.boundary, x: 35 }, ctm: [0, 80, -40, 0, 40, 0] }]);
    expect(moved.getObjectFingerprint(image.key, true)).toBe(evidence);
    expect(moved.getObjectFingerprint(image.key)).not.toBe(source.getObjectFingerprint(image.key));
    const nextPng = white;
    const edited = moved.apply([{ type: "replace-image", key: image.key, data: nextPng }]);
    expect(edited.getObject(image.key)).toEqual(moved.getObject(image.key));
    expect(edited.readImage(image.key)).toEqual(nextPng);
    expect(edited.getObjectFingerprint(image.key, true)).not.toBe(evidence);
    expect(Object.keys(unzipSync(edited.save()))).toEqual(Object.keys(unzipSync(source.save())));
    assertOFDPackage(edited.save());
    const reopened = openOFDSource(edited.save());
    expect(reopened.getObjectFingerprint(image.key, true)).toBe(edited.getObjectFingerprint(image.key, true));
    expect(source.readImage(image.key)).toEqual(png);
  });

  it("does not invalidate an image when neighbouring text or independent resources change", async () => {
    const source = await fixture(), image = source.objects.find(object => object.kind === "ImageObject")!;
    const anchor = source.objects[0]!;
    const edited = source.apply([{ type: "set-text-code", key: anchor.key, index: 0, code: { x: 0, y: 4, text: "other", deltaX: [4, 4, 4, 4] } },
      { type: "insert-image", anchorKey: anchor.key, id: String(source.nextObjectId(anchor.documentPath)), boundary: { x: 30, y: 100, width: 30, height: 20 }, data: png }]);
    expect(edited.getObjectFingerprint(image.key)).toBe(source.getObjectFingerprint(image.key));
  });

  it("rejects shared resources and keeps the original package intact", async () => {
    const source = await fixture(), image = source.objects.find(object => object.kind === "ImageObject")!;
    const entries = unzipSync(source.save()), page = strFromU8(entries[image.pagePath]!);
    const object = page.match(/<ofd:ImageObject\b[^>]*\/>/u)?.[0];
    // Duplicate the reference, not the asset: replacing one must never change its neighbour.
    if (!object) throw new Error("fixture image missing");
    entries[image.pagePath] = strToU8(page.replace(object, object + object.replace(`ID="${image.id}"`, 'ID="999"')));
    const shared = openOFDSource(zipSync(entries));
    expect(() => shared.apply([{ type: "replace-image", key: image.key, data: png }])).toThrow(/shared|isolated/iu);
    expect(shared.modified).toBe(false);
  });

  it("enforces signed-container restrictions before replacing asset bytes", async () => {
    const source = await fixture(), image = source.objects.find(object => object.kind === "ImageObject")!;
    const entries = unzipSync(source.save());
    entries["OFD.xml"] = strToU8(strFromU8(entries["OFD.xml"]!).replace("</ofd:DocBody>", "<ofd:Signatures>Signs.xml</ofd:Signatures></ofd:DocBody>"));
    const signed = openOFDSource(zipSync(entries));
    expect(() => signed.apply([{ type: "replace-image", key: image.key, data: white }])).toThrow(/Signature/);
    expect(signed.modified).toBe(false); expect(signed.readImage(image.key)).toEqual(png);
  });

  it("declares an inserted image's page resources before the page area, without reordering what the page has", async () => {
    const source = await fixture(), page = strFromU8(unzipSync(source.save())[source.objects[0]!.pagePath]!);
    expect(page.indexOf("<ofd:PageRes")).toBeGreaterThan(-1);
    expect(page.indexOf("<ofd:PageRes")).toBeLessThan(page.indexOf("<ofd:Area"));
    // A page that already lists its area first keeps that order; the new declaration still follows template references.
    const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Sans" });
    document.addPage({ width: 210, height: 297, contentBox: { x: 20, y: 20, width: 170, height: 257 } }).drawText("anchor", { font, size: 4, boundary: { x: 20, y: 20, width: 50, height: 10 }, codes: [{ text: "anchor", x: 0, y: 4, deltaX: [4, 4, 4, 4, 4] }] });
    const entries = unzipSync(await document.save()), path = Object.keys(entries).find(name => name.endsWith("/Content.xml"))!;
    entries[path] = strToU8(strFromU8(entries[path]!).replace(/(<ofd:Area>[\s\S]*?<\/ofd:Area>)/u, "$1<ofd:PageRes>Other.xml</ofd:PageRes>"));
    entries[path.replace("Content.xml", "Other.xml")] = strToU8('<ofd:Res xmlns:ofd="http://www.ofdspec.org/2016" BaseLoc="Res"/>');
    const foreign = openOFDSource(zipSync(entries)), anchor = foreign.objects[0]!;
    const inserted = strFromU8(foreign.apply([{ type: "insert-image", anchorKey: anchor.key, id: String(foreign.nextObjectId(anchor.documentPath)),
      boundary: { x: 20, y: 40, width: 80, height: 40 }, data: png }]).readEntry(path)!);
    expect(inserted).toMatch(/<\/ofd:Area><ofd:PageRes>Other\.xml<\/ofd:PageRes><ofd:PageRes[^>]*>InsertedImage/u);
  });
});
