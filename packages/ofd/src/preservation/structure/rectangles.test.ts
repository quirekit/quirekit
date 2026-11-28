import { expect, it } from "vitest";
import { openOFDSource } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";
import { readOFDScene } from "../../scene";
import type { OFDReplaceRectanglesChange } from "./types";

/** Supplies neighbouring bytes and a second drawing context. @returns Native preservation fixture. */
function fixture() {
  return openOFDSource(sourceFixture({ "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Area><PhysicalBox>0 0 210 297</PhysicalBox></Area><Content><Layer ID="2"><!--keep--><PathObject ID="3" Boundary="0 0 20 20"><AbbreviatedData>M 0 0 L 20 20</AbbreviatedData></PathObject></Layer><Layer ID="4"><PathObject ID="5" Boundary="0 0 20 20"><AbbreviatedData>M 0 0 L 20 20</AbbreviatedData></PathObject></Layer></Content></Page>` }));
}

it("places standard RGB rectangles before their anchor while keeping unrelated entries and object bytes", () => {
  const source = fixture(), anchor = source.objects[0]!;
  const rectangle = { id: "7", boundary: { x: 1, y: 2, width: 20, height: 15 }, color: "#AABBCC" };
  const next = source.apply([{ type: "replace-rectangles", anchorKey: anchor.key, keys: [], rectangles: [rectangle] }]);
  expect(next.objects.map(object => object.id)).toEqual(["7", "3", "5"]);
  expect(next.getObjectFingerprint(anchor.key)).toBe(source.getObjectFingerprint(anchor.key));
  expect(next.readEntry("Doc/opaque.xml")).toEqual(source.readEntry("Doc/opaque.xml"));
  expect(new TextDecoder().decode(next.readEntry(anchor.pagePath))).toContain("<!--keep-->");
  expect(readOFDScene(next).pages[0]!.graphics[0]!.paint.fill).toBe("rgba(170,187,204,1)");
  const key = next.objects[0]!.key, id = next.nextObjectId(anchor.documentPath);
  const resized = next.apply([{ type: "replace-rectangles", anchorKey: anchor.key, keys: [key], rectangles: [{ ...rectangle, boundary: { ...rectangle.boundary, height: 30 } }] }]);
  expect(resized.nextObjectId(anchor.documentPath)).toBe(id);
  expect(resized.getObject(key)!.boundary.height).toBe(30);
  const cleared = resized.apply([{ type: "replace-rectangles", anchorKey: anchor.key, keys: [key], rectangles: [] }]);
  expect(cleared.readEntry(anchor.pagePath)).toEqual(source.readEntry(anchor.pagePath));
  expect(source.modified).toBe(false);
});

it("rejects duplicate IDs, ownership overlap, foreign layers and invalid paint atomically", () => {
  const source = fixture(), anchor = source.objects[0]!, foreign = source.objects[1]!;
  const rectangle = { id: "7", boundary: { x: 1, y: 2, width: 20, height: 15 }, color: "#AABBCC" };
  const base: OFDReplaceRectanglesChange = { type: "replace-rectangles", anchorKey: anchor.key, keys: [], rectangles: [rectangle] };
  for (const change of [{ ...base, keys: [anchor.key] }, { ...base, keys: [foreign.key] }, { ...base, rectangles: [rectangle, rectangle] },
    { ...base, rectangles: [{ ...rectangle, id: "3" }] }, { ...base, rectangles: [{ ...rectangle, color: "transparent" }] },
    { ...base, rectangles: [{ ...rectangle, boundary: { ...rectangle.boundary, width: 0 } }] }]) expect(() => source.apply([change])).toThrow();
  const next = source.apply([base]), key = next.objects[0]!.key;
  expect(() => next.apply([{ ...base, keys: [key] }, { type: "set-boundary", key, boundary: rectangle.boundary }])).toThrow(/overlaps/u);
  expect(source.modified).toBe(false);
});
