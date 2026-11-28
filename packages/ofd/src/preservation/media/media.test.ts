import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { OFDDocument } from "../../index";
import { readOFDScene } from "../../scene";
import { openOFDSource } from "../source";
import type { OFDSourceDocument } from "../source";
import type { OFDSetPageTemplateChange } from "../page-template/types";
import type { OFDSetDocumentMediaChange } from "./types";

/** A 2×1 PNG. */
const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAFElEQVR42mNkYGD4z8DAwMDEAAUADikBAQhHsNsAAAAASUVORK5CYII=", "base64"));

/** @returns A two-page document. */
async function fixture(): Promise<OFDSourceDocument> {
  const document = OFDDocument.create();
  document.addPage({ width: 210, height: 297 });
  document.addPage({ width: 297, height: 210 });
  return openOFDSource(await document.save());
}

/** @param source - Source. @param id - Resource ID. @param image - Bytes, or null to remove. @returns Media change. */
function media(source: OFDSourceDocument, id: string, image: Uint8Array | null): OFDSetDocumentMediaChange {
  return { type: "set-document-media", documentPath: source.pages[0]!.documentPath, id, image: image && { data: image, format: "PNG" } };
}

/**
 * @param source - Source. @param name - Template name. @param first - First free ID. @param resourceId - Drawn resource.
 * @returns A background template holding one rotated, half-transparent image.
 */
function watermark(source: OFDSourceDocument, name: string, first: number, resourceId: string): OFDSetPageTemplateChange {
  return { type: "set-page-template", documentPath: source.pages[0]!.documentPath, name, zOrder: "Background",
    templateId: String(first), layerId: String(first + 1), paths: [],
    images: [{ id: String(first + 2), boundary: { x: 50, y: 100, width: 100, height: 50 }, resourceId, alpha: 128, ctm: [100, 0, 0, 50, 0, 0] }] };
}

/** @param change - Template change. @returns The same change without its images. */
function withoutImages(change: OFDSetPageTemplateChange): OFDSetPageTemplateChange {
  const { images, ...rest } = change;
  return images ? rest : change;
}

/** @param source - Source. @returns Archive entries as text where XML. */
function entries(source: OFDSourceDocument): Record<string, Uint8Array> {
  return unzipSync(source.save());
}

describe("document media", () => {
  it("adds an image resource that two template pages draw, which the scene paints and the fingerprint covers", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, next = source.nextObjectId(documentPath);
    const resource = String(next);
    const drawn = openOFDSource(source.apply([media(source, resource, png), watermark(source, "水印 A", next + 1, resource),
      watermark(source, "水印 B", next + 4, resource)]).save());
    const files = entries(drawn), media2 = Object.keys(files).filter(path => /Media_\d+\.png$/u.test(path));
    expect(media2).toHaveLength(1);
    expect(files[media2[0]!]).toEqual(png);
    const declaration = Object.entries(files).map(([, bytes]) => strFromU8(bytes)).find(text => text.includes("<ofd:MultiMedia "))!;
    expect(declaration).toMatch(new RegExp(`<ofd:MultiMedia ID="${resource}" Type="Image" Format="PNG"><ofd:MediaFile>Media_${resource}\\.png</ofd:MediaFile>`, "u"));
    expect(drawn.nextObjectId(documentPath)).toBe(next + 7);
    // Both templates paint the image below the page content of every page.
    const scene = readOFDScene(drawn);
    expect(scene.pages.map(page => page.graphics.filter(graphic => graphic.kind === "image").length)).toEqual([2, 2]);
    expect(scene.pages[0]!.graphics.find(graphic => graphic.kind === "image")).toMatchObject({ mime: "image/png", paint: { opacity: 128 / 255 } });
    // The template fingerprint covers the image bytes the resource names.
    const fingerprint = drawn.getPageTemplateFingerprint(documentPath, String(next + 1));
    const other = Uint8Array.from(png), changed = other.length - 20; other[changed] = other[changed]! ^ 1;
    const replaced = openOFDSource(drawn.apply([watermark(drawn, "水印 A", next + 1, String(next + 7)), media(drawn, String(next + 7), other)].reverse()).save());
    expect(replaced.getPageTemplateFingerprint(documentPath, String(next + 1))).not.toBe(fingerprint);
  });

  it("refuses to remove a resource still drawn, and removes the declaration and file once nothing draws it", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, next = source.nextObjectId(documentPath);
    const resource = String(next), change = watermark(source, "水印", next + 1, resource);
    const drawn = openOFDSource(source.apply([media(source, resource, png), change]).save());
    expect(() => drawn.apply([media(drawn, resource, null)])).toThrow(/still referenced/u);
    const cleared = openOFDSource(drawn.apply([{ ...withoutImages(change), paths: null }, media(drawn, resource, null)]).save());
    const files = entries(cleared);
    expect(Object.keys(files).some(path => /Media_\d+\.png$/u.test(path))).toBe(false);
    expect(Object.values(files).map(bytes => strFromU8(bytes)).join("")).not.toContain("MultiMedia");
    expect(() => cleared.apply([media(cleared, resource, null)])).toThrow(/Unknown document media/u);
  });

  it("rejects images whose bytes do not match the format, IDs already in use and templates naming missing media", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, next = source.nextObjectId(documentPath);
    expect(() => source.apply([{ ...media(source, String(next), png), image: { data: png, format: "JPEG" } }])).toThrow(/Invalid document media/u);
    expect(() => source.apply([media(source, String(next - 1), png)])).toThrow(/Invalid document media/u);
    expect(() => source.apply([watermark(source, "水印", next, "999")])).toThrow(/requires a document media resource/u);
    expect(documentPath).toBeTruthy();
  });
});
