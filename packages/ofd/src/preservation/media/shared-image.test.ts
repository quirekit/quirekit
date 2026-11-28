import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";

/** A 2×1 PNG. */
const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAFElEQVR42mNkYGD4z8DAwMDEAAUADikBAQhHsNsAAAAASUVORK5CYII=", "base64"));

/** @returns Two pages with one text drawing each, and a document image resource. */
async function fixture() {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Sans" });
  for (let page = 0; page < 2; page++) document.addPage({ width: 210, height: 297 }).drawText("anchor", { font, size: 4,
    boundary: { x: 20, y: 20, width: 50, height: 10 }, codes: [{ text: "anchor", x: 0, y: 4, deltaX: [4, 4, 4, 4, 4] }] });
  const source = openOFDSource(await document.save()), documentPath = source.pages[0]!.documentPath, resourceId = String(source.nextObjectId(documentPath));
  return { source: source.apply([{ type: "set-document-media", documentPath, id: resourceId, image: { data: png, format: "PNG" } }]), documentPath, resourceId };
}

describe("images drawing a document resource", () => {
  it("draws one stored picture on several pages without storing it again", async () => {
    const { source, documentPath, resourceId } = await fixture();
    const before = Object.keys(unzipSync(source.save())), next = source.nextObjectId(documentPath);
    const anchors = source.pages.map(page => source.objects.find(object => object.pagePath === page.path)!);
    const placed = source.apply(anchors.map((anchor, index) => ({ type: "insert-image" as const, anchorKey: anchor.key, id: String(next + index),
      boundary: { x: 150, y: 8, width: 30, height: 15 }, resourceId })));
    const files = unzipSync(placed.save());
    expect(Object.keys(files)).toEqual(before);
    const images = placed.objects.filter(object => object.kind === "ImageObject");
    expect(images.map(image => [image.pagePath, image.id])).toEqual(source.pages.map((page, index) => [page.path, String(next + index)]));
    for (const image of images) {
      expect(strFromU8(files[image.pagePath]!)).toContain(`ResourceID="${resourceId}"`);
      expect(placed.readImage(image.key)).toEqual(png);
    }
    expect(placed.nextObjectId(documentPath)).toBe(next + 2);
  });

  it("paints a picture placed by page beneath or above everything else on it", async () => {
    const { source, documentPath, resourceId } = await fixture(), page = source.pages[0]!, next = source.nextObjectId(documentPath);
    const boundary = { x: 30, y: 270, width: 40, height: 6 };
    const placed = source.apply([{ type: "insert-image", pagePath: page.path, placement: "back", id: String(next), boundary, resourceId },
      { type: "insert-image", pagePath: page.path, id: String(next + 1), boundary, resourceId }]);
    const order = placed.objects.filter(object => object.pagePath === page.path).map(object => [object.kind, object.id]);
    expect(order[0]).toEqual(["ImageObject", String(next)]);
    expect(order.at(-1)).toEqual(["ImageObject", String(next + 1)]);
    expect(placed.nextObjectId(documentPath)).toBe(next + 2);
    expect(() => source.apply([{ type: "insert-image", pagePath: page.path, anchorKey: source.objects[0]!.key, id: String(next), boundary, resourceId }]))
      .toThrow(/either an anchor or a page/u);
  });

  it("refuses a resource the document does not declare", async () => {
    const { source, documentPath } = await fixture(), anchor = source.objects[0]!, next = source.nextObjectId(documentPath);
    expect(() => source.apply([{ type: "insert-image", anchorKey: anchor.key, id: String(next), boundary: { x: 1, y: 1, width: 1, height: 1 }, resourceId: "999" }]))
      .toThrow(/existing document image resource/u);
    expect(() => source.apply([{ type: "insert-image", anchorKey: anchor.key, id: String(next), boundary: { x: 1, y: 1, width: 1, height: 1 }, resourceId: String(anchor.id) }]))
      .toThrow(/existing document image resource/u);
  });
});
