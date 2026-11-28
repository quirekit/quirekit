import { expect, it } from "vitest";
import { openOFDSource } from "../../source";
import { namespace, sourceFixture } from "../../test-support/fixture";
import { readOFDScene } from "../../../scene";
import type { OFDNativePath } from "./types";

/** @returns Minimal page with one anchor path and opaque neighbour bytes. */
function fixture() { return openOFDSource(sourceFixture({ "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Area><PhysicalBox>0 0 210 297</PhysicalBox></Area><Content><Layer ID="2"><!--keep--><PathObject ID="3" Boundary="1 2 30 40" Stroke="true" Fill="false" LineWidth="0.2"><StrokeColor Value="0 0 0"/><AbbreviatedData>M 0 0 L 30 40</AbbreviatedData></PathObject></Layer></Content></Page>` })); }

/** @param id - Native ID. @returns Filled and stroked closed curve. */
function shape(id: string): OFDNativePath {
  return { id, boundary: { x: 20, y: 30, width: 40, height: 20 }, fill: "#4B67F2",
    stroke: { color: "#13579B", width: 0.5, dash: [], cap: "Round", join: "Round" },
    commands: [{ type: "move", x: 0, y: 10 }, { type: "cubic", control1X: 0, control1Y: 0, control2X: 40, control2Y: 0, x: 40, y: 10 },
      { type: "quadratic", controlX: 20, controlY: 30, x: 0, y: 10 }, { type: "close" }] };
}

it("inserts, reads, saves and clears filled and stroked paths after an unchanged anchor", () => {
  const source = fixture(), anchor = source.objects[0]!, first = String(source.nextObjectId(anchor.documentPath));
  const outline: OFDNativePath = { ...shape(String(Number(first) + 1)), fill: null, stroke: { color: "#000000", width: 1, dash: [2, 1], cap: "Butt", join: "Miter" } };
  const next = source.apply([{ type: "replace-paths", anchorKey: anchor.key, keys: [], paths: [shape(first), outline] }]);
  const keys = next.objects.slice(1).map(object => object.key);
  expect(next.objects[0]!.key).toBe(anchor.key);
  expect(next.getObjectFingerprint(anchor.key)).toBe(source.getObjectFingerprint(anchor.key));
  expect(next.readEntry("Doc/opaque.xml")).toEqual(source.readEntry("Doc/opaque.xml"));
  expect(next.readPath(keys[0]!)).toEqual(shape(first));
  expect(next.readPath(keys[1]!)).toMatchObject({ fill: null, stroke: { dash: [2, 1] } });
  expect(readOFDScene(next).pages[0]!.graphics[1]!.paint).toMatchObject({ fill: "rgba(75,103,242,1)", stroke: "rgba(19,87,155,1)", lineWidth: 0.5 });
  const reopened = openOFDSource(next.save());
  expect(reopened.readPath(keys[0]!)).toEqual(shape(first));
  // CT_Path orders StrokeColor before FillColor; paths written in the earlier order still read.
  const page = new TextDecoder().decode(next.readEntry(anchor.pagePath));
  expect(page).toMatch(/<ofd:StrokeColor Value="19 87 155"\/><ofd:FillColor Value="75 103 242"\/>/u);
  const earlier = openOFDSource(sourceFixture({ "Doc/Pages/P1.xml": page.replace(/(<ofd:StrokeColor[^>]*\/>)(<ofd:FillColor[^>]*\/>)/u, "$2$1") }));
  expect(earlier.readPath(keys[0]!)).toEqual(shape(first));
  // Replacing reuses identities, so the document maximum is unchanged.
  const recolored = next.apply([{ type: "replace-paths", anchorKey: anchor.key, keys, paths: [{ ...shape(first), fill: "#FFFFFF" }] }]);
  expect(recolored.nextObjectId(anchor.documentPath)).toBe(next.nextObjectId(anchor.documentPath));
  expect(recolored.objects).toHaveLength(2);
  const cleared = recolored.apply([{ type: "replace-paths", anchorKey: anchor.key, keys: [recolored.objects[1]!.key], paths: [] }]);
  expect(cleared.readEntry(anchor.pagePath)).toEqual(source.readEntry(anchor.pagePath));
});

it("rejects invalid ownership, paint and commands atomically", () => {
  const source = fixture(), anchor = source.objects[0]!, id = String(source.nextObjectId(anchor.documentPath)), path = shape(id);
  const base = { type: "replace-paths" as const, anchorKey: anchor.key, keys: [] as string[], paths: [path] };
  for (const change of [{ ...base, keys: [anchor.key] }, { ...base, paths: [path, path] }, { ...base, paths: [{ ...path, id: anchor.id }] },
    { ...base, paths: [{ ...path, fill: '"/>' }] }, { ...base, paths: [{ ...path, stroke: { ...path.stroke!, width: Number.NaN } }] },
    { ...base, paths: [{ ...path, stroke: { ...path.stroke!, cap: "Hack" as "Butt" } }] },
    { ...base, paths: [{ ...path, commands: [{ type: "line" as const, x: 0, y: 0 }, { type: "line" as const, x: 1, y: 1 }] }] },
    { ...base, paths: [{ ...path, commands: [{ type: "move" as const, x: Infinity, y: 0 }, { type: "close" as const }] }] },
    { ...base, paths: [{ ...path, boundary: { ...path.boundary, width: 0 } }] }]) expect(() => source.apply([change])).toThrow();
  const next = source.apply([base]), key = next.objects[1]!.key;
  expect(() => next.apply([{ ...base, keys: [key], paths: [] }, { type: "set-boundary", key, boundary: path.boundary }])).toThrow(/overlaps/u);
  expect(source.modified).toBe(false);
});

it("does not read paths whose paint is inherited or unsupported", () => {
  const source = fixture();
  expect(source.readPath(source.objects[0]!.key)).toMatchObject({ fill: null, stroke: { color: "#000000", width: 0.2 } });
  const inherited = openOFDSource(sourceFixture({ "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Area><PhysicalBox>0 0 210 297</PhysicalBox></Area><Content><Layer ID="2" DrawParam="9"><PathObject ID="3" Boundary="1 2 30 40" Fill="true"><FillColor Value="0 0 0"/><AbbreviatedData>M 0 0 L 30 40</AbbreviatedData></PathObject></Layer></Content></Page>` }));
  expect(inherited.readPath(inherited.objects[0]!.key)).toBeUndefined();
});

it("paints new paths on a page without objects, creating a layer when the page has none, and saves them", () => {
  for (const content of [`<Content><Layer ID="2"></Layer></Content>`, `<Content><Layer ID="2"/></Content>`, ""]) {
    const source = openOFDSource(sourceFixture({ "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Area><PhysicalBox>0 0 210 297</PhysicalBox></Area>${content}</Page>` }));
    expect(source.objects).toHaveLength(0);
    const pagePath = "Doc/Pages/P1.xml", id = String(source.nextObjectId("Doc/Document.xml"));
    expect(() => source.apply([{ type: "replace-paths", pagePath, keys: [], paths: [] }])).toThrow();
    expect(() => source.apply([{ type: "replace-paths", pagePath, anchorKey: "x", keys: [], paths: [shape(id)] }])).toThrow();
    const next = source.apply([{ type: "replace-paths", pagePath, keys: [], paths: [shape(id)] }]);
    expect(next.objects).toHaveLength(1);
    const reopened = openOFDSource(next.save());
    expect(reopened.readPath(reopened.objects[0]!.key)).toEqual(shape(id));
    // A created layer takes the ID after the paths, so later inserts never collide with it.
    expect(reopened.nextObjectId("Doc/Document.xml")).toBeGreaterThan(Number(id));
  }
});

it("paints paths beneath existing content when placed at the back", () => {
  const source = fixture(), pagePath = source.objects[0]!.pagePath, id = String(source.nextObjectId(source.objects[0]!.documentPath));
  const next = source.apply([{ type: "replace-paths", pagePath, placement: "back", keys: [], paths: [shape(id)] }]);
  expect(next.objects.map(object => object.id)).toEqual([id, source.objects[0]!.id]);
  const front = next.apply([{ type: "replace-paths", pagePath, keys: [next.objects[0]!.key], paths: [shape(id)] }]);
  expect(front.objects.map(object => object.id)).toEqual([source.objects[0]!.id, id]);
  expect(() => source.apply([{ type: "replace-paths", pagePath, placement: "side" as "back", keys: [], paths: [shape(id)] }])).toThrow();
});
