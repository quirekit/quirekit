import { expect, it } from "vitest";
import { openOFDSource } from "../../source";
import { namespace, sourceFixture } from "../../test-support/fixture";
import type { OFDStrokePath } from "./types";
import { readOFDScene } from "../../../scene";

/** @returns Minimal line context with opaque neighbour bytes. */
function fixture() { return openOFDSource(sourceFixture({ "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Area><PhysicalBox>0 0 210 297</PhysicalBox></Area><Content><Layer ID="2"><!--keep--><PathObject ID="3" Boundary="1 2 30 40" Stroke="true" Fill="false" LineWidth="0.2"><StrokeColor Value="0 0 0"/><AbbreviatedData>M 0 0 L 30 40</AbbreviatedData></PathObject></Layer></Content></Page>` })); }

it("preserves anchors and unrelated bytes while replacing standard strokes after the anchor", () => {
  const source = fixture(), anchor = source.objects[0]!;
  const path: OFDStrokePath = { id: String(source.nextObjectId(anchor.documentPath)), boundary: { x: 1, y: 2, width: 20, height: 10 }, width: 0.5,
    color: "#13579B", dash: [2, 1], commands: [{ type: "move", x: 1, y: 1 }, { type: "line", x: 18, y: 8 }] };
  const next = source.apply([{ type: "replace-strokes", anchorKey: anchor.key, keys: [], paths: [path] }]), key = next.objects[1]!.key;
  expect(next.objects[0]!.key).toBe(anchor.key);
  expect(next.getObjectFingerprint(anchor.key)).toBe(source.getObjectFingerprint(anchor.key));
  expect(next.readEntry("Doc/opaque.xml")).toEqual(source.readEntry("Doc/opaque.xml"));
  expect(next.readStrokePath(key)).toEqual({ ...path, stroke: true });
  expect(readOFDScene(next).pages[0]!.graphics[1]!.paint).toMatchObject({ stroke: "rgba(19,87,155,1)", lineWidth: 0.5, dash: [2, 1] });
  const resized = next.apply([{ type: "replace-strokes", anchorKey: anchor.key, keys: [key], paths: [{ ...path, width: 1 }] }]);
  expect(resized.nextObjectId(anchor.documentPath)).toBe(next.nextObjectId(anchor.documentPath));
  const clear = resized.apply([{ type: "replace-strokes", anchorKey: anchor.key, keys: [key], paths: [] }]);
  expect(clear.readEntry(anchor.pagePath)).toEqual(source.readEntry(anchor.pagePath));
});

it("rejects invalid ownership, injected values and contradictory operations atomically", () => {
  const source = fixture(), anchor = source.objects[0]!;
  const path: OFDStrokePath = { id: String(source.nextObjectId(anchor.documentPath)), boundary: anchor.boundary, color: "#000000", width: 1, dash: [],
    commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 20, y: 20 }] };
  const base = { type: "replace-strokes" as const, anchorKey: anchor.key, keys: [], paths: [path] };
  for (const change of [{ ...base, keys: [anchor.key] }, { ...base, paths: [path, path] }, { ...base, paths: [{ ...path, id: anchor.id }] },
    { ...base, paths: [{ ...path, width: NaN }] }, { ...base, paths: [{ ...path, color: '"/>' }] }, { ...base, paths: [{ ...path, dash: [-1] }] },
    { ...base, paths: [{ ...path, commands: [{ type: "move" as const, x: Infinity, y: 0 }] }] }]) expect(() => source.apply([change])).toThrow();
  const next = source.apply([base]), key = next.objects[1]!.key;
  expect(() => next.apply([{ ...base, keys: [key] }, { type: "set-boundary", key, boundary: path.boundary }])).toThrow(/overlaps/u);
  expect(source.modified).toBe(false);
});
