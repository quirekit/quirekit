import { describe, expect, it } from "vitest";
import { strFromU8 } from "fflate";
import { OFDDocument, assertOFDPackage } from "../../index";
import { OFDSceneReader, readOFDScene } from "../../scene";
import { openOFDSource } from "../source";
import { ofdContentBoxNamespace } from "./content-box";
import { namespace, sourceFixture } from "../test-support/fixture";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO/a3vQAAAAASUVORK5CYII=", "base64");

/**
 * Builds an authored two-page body with text, a path and an empty second page.
 * @returns Original complete package.
 */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create();
  const font = document.embedFont(undefined, { fontName: "Logical Sans" });
  const page = document.addPage({ width: 210, height: 297 });
  page.drawText("AB", { boundary: { x: 20, y: 30, width: 80, height: 10 }, font, size: 4, codes: [{ text: "AB", x: 0, y: 4, deltaX: [4] }] });
  page.drawText("CD", { boundary: { x: 20, y: 50, width: 80, height: 10 }, font, size: 4, codes: [{ text: "CD", x: 0, y: 4, deltaX: [4] }] });
  page.drawPath({ boundary: { x: 10, y: 90, width: 20, height: 10 }, commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 20, y: 10 }] });
  document.addPage({ width: 210, height: 297 });
  return document.save();
}

describe("native page insertion, removal and object moves", () => {
  it("forgets only the removed page's recorded content area after a save and reopen", async () => {
    const source = openOFDSource(await fixture());
    const [first, last] = source.pages;
    const physicalBox = { x: 0, y: 0, width: 210, height: 297 };
    const contentBox = { x: 25, y: 20, width: 160, height: 257 };
    const edited = source.apply([
      { type: "set-page-area", pagePath: first!.path, physicalBox, contentBox },
      { type: "set-page-area", pagePath: last!.path, physicalBox, contentBox },
      { type: "remove-page", pagePath: last!.path }
    ]);
    const reopened = openOFDSource(edited.save());
    const record = reopened.readCustomData(first!.documentPath, ofdContentBoxNamespace);
    expect(JSON.parse(record!)).toEqual({ version: 1, pages: { [first!.id]: [25, 20, 160, 257] } });
    expect(reopened.getPageArea(first!.path)?.contentBox).toEqual(contentBox);
    expect(source.pages).toHaveLength(2);
  });

  it("keeps an empty page targeted by a drawing on another page", async () => {
    const source = openOFDSource(await fixture());
    const last = source.pages[1]!;
    const linked = source.apply([{
      type: "set-object-actions", key: source.objects[0]!.key,
      actions: [{ type: "goto-page", pageId: last.id, left: 1, top: 5 }]
    }]);
    expect(() => linked.apply([{ type: "remove-page", pagePath: last.path }])).toThrow(/referenced/);
    expect(openOFDSource(linked.save()).pages).toHaveLength(2);
  });

  it("does not copy a page area that only repeats the document default to an inserted page, nor write one for that paper", () => {
    const defaultArea = `<o:PageArea><o:PhysicalBox>0 0 210 297</o:PhysicalBox></o:PageArea>`;
    const bytes = sourceFixture({
      "Doc/Document.xml": `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>6</o:MaxUnitID>${defaultArea}</o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages></o:Document>`,
      "Doc/Pages/P1.xml": `<p:Page xmlns:p="${namespace}"><p:Area><p:PhysicalBox>0 0 210 297</p:PhysicalBox></p:Area><p:Content><p:Layer ID="2"></p:Layer></p:Content></p:Page>`
    });
    const source = openOFDSource(bytes), first = source.pages[0]!;
    const id = String(source.nextObjectId(first.documentPath)), path = source.insertedPagePath(first.documentPath, id);
    const inserted = source.apply([{ type: "insert-page", afterPagePath: first.path, id }]);
    const xml = (edited: typeof source, entry: string) => new TextDecoder().decode(edited.readEntry(entry)!);
    // The source page's own redundant area stays; the new page inherits the default.
    expect(xml(inserted, first.path)).toContain("<p:Area>");
    expect(xml(inserted, path)).not.toContain("Area");
    expect(inserted.getPageArea(path)?.physicalBox).toEqual({ x: 0, y: 0, width: 210, height: 297 });
    const margins = inserted.apply([{ type: "set-page-area", pagePath: path, physicalBox: { x: 0, y: 0, width: 210, height: 297 }, contentBox: { x: 20, y: 25, width: 170, height: 247 } }]);
    expect(xml(margins, path)).not.toContain("Area");
    expect(margins.getPageArea(path)).toEqual({ physicalBox: { x: 0, y: 0, width: 210, height: 297 }, contentBox: { x: 20, y: 25, width: 170, height: 247 } });
    const landscape = margins.apply([{ type: "set-page-area", pagePath: path, physicalBox: { x: 0, y: 0, width: 297, height: 210 }, contentBox: { x: 20, y: 20, width: 257, height: 170 } }]);
    expect(xml(landscape, path)).toContain("<ofd:Area><ofd:PhysicalBox>0 0 297 210</ofd:PhysicalBox></ofd:Area>");
    // Back to the default paper, the copied area goes; the source page's untouched area stays even when only margins change.
    const portrait = landscape.apply([{ type: "set-page-area", pagePath: path, physicalBox: { x: 0, y: 0, width: 210, height: 297 }, contentBox: { x: 20, y: 20, width: 170, height: 257 } },
      { type: "set-page-area", pagePath: first.path, physicalBox: { x: 0, y: 0, width: 210, height: 297 }, contentBox: { x: 30, y: 30, width: 150, height: 237 } }]);
    expect(xml(portrait, path)).not.toContain("Area");
    expect(portrait.getPageArea(path)).toEqual({ physicalBox: { x: 0, y: 0, width: 210, height: 297 }, contentBox: { x: 20, y: 20, width: 170, height: 257 } });
    expect(xml(portrait, first.path)).toContain("<p:Area><p:PhysicalBox>0 0 210 297</p:PhysicalBox></p:Area>");
  });

  it("removes a paper-only page area when the page goes back to the default paper, and keeps an area with other boxes", () => {
    const document = `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>6</o:MaxUnitID><o:PageArea><o:PhysicalBox>0 0 210 297</o:PhysicalBox></o:PageArea></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages></o:Document>`;
    const page = (area: string) => `<p:Page xmlns:p="${namespace}">${area}<p:Content><p:Layer ID="2"></p:Layer></p:Content></p:Page>`;
    const portrait = { type: "set-page-area" as const, physicalBox: { x: 0, y: 0, width: 210, height: 297 }, contentBox: { x: 20, y: 20, width: 170, height: 257 } };
    const paperOnly = openOFDSource(sourceFixture({ "Doc/Document.xml": document, "Doc/Pages/P1.xml": page("<p:Area><p:PhysicalBox>0 0 297 210</p:PhysicalBox></p:Area>") }));
    const dropped = paperOnly.apply([{ ...portrait, pagePath: paperOnly.pages[0]!.path }]);
    expect(strFromU8(dropped.readEntry(paperOnly.pages[0]!.path)!)).not.toContain("Area");
    expect(dropped.getPageArea(paperOnly.pages[0]!.path)).toEqual({ physicalBox: portrait.physicalBox, contentBox: portrait.contentBox });
    const bleed = openOFDSource(sourceFixture({ "Doc/Document.xml": document,
      "Doc/Pages/P1.xml": page("<p:Area><p:PhysicalBox>0 0 297 210</p:PhysicalBox><p:BleedBox>-3 -3 303 216</p:BleedBox></p:Area>") }));
    const kept = bleed.apply([{ ...portrait, pagePath: bleed.pages[0]!.path }]);
    expect(strFromU8(kept.readEntry(bleed.pages[0]!.path)!)).toContain("<p:Area><p:PhysicalBox>0 0 210 297</p:PhysicalBox><p:BleedBox>-3 -3 303 216</p:BleedBox></p:Area>");
  });

  it("inserts a page after its source, inheriting the page-area override and allocating IDs", () => {
    const bytes = sourceFixture({ "Doc/Pages/P1.xml": `<p:Page xmlns:p="${namespace}"><p:Area><p:PhysicalBox>0 0 180 250</p:PhysicalBox><p:ContentBox>10 10 160 230</p:ContentBox></p:Area><p:Content><p:Layer ID="2"><p:PathObject ID="3" Boundary="10 20 30 40"><p:AbbreviatedData>M 0 0 L 5 5</p:AbbreviatedData></p:PathObject></p:Layer></p:Content></p:Page>` });
    const source = openOFDSource(bytes), first = source.pages[0]!;
    const id = String(source.nextObjectId(first.documentPath)), path = source.insertedPagePath(first.documentPath, id);
    const edited = source.apply([{ type: "insert-page", afterPagePath: first.path, id }]);
    expect(edited.pages.map(page => page.path)).toEqual([first.path, path]);
    expect(edited.pages[1]!.id).toBe(id);
    expect(edited.getPageArea(path)).toEqual(source.getPageArea(first.path));
    expect(edited.nextObjectId(first.documentPath)).toBe(Number(id) + 2);
    expect(edited.planSave().changedEntries).toEqual([first.documentPath, path].sort());
    const reopened = openOFDSource(edited.save());
    expect(reopened.pages.map(page => page.path)).toEqual([first.path, path]);
    expect(readOFDScene(reopened).pages[1]!.box).toEqual({ x: 0, y: 0, width: 180, height: 250 });
    expect(source.save()).toEqual(bytes);
  });

  it("moves drawings to another page with retained IDs, order, bytes and a same-transaction position", async () => {
    const source = openOFDSource(await fixture()), [first, second] = source.pages as [typeof source.pages[0], typeof source.pages[0]];
    const [ab, cd] = source.objects.filter(object => object.kind === "TextObject");
    const edited = source.apply([
      { type: "set-boundary", key: cd!.key, boundary: { ...cd!.boundary, y: 20 } },
      { type: "move-objects", keys: [cd!.key, ab!.key], targetPagePath: second!.path }
    ]);
    const moved = edited.objects.filter(object => object.pagePath === second!.path);
    expect(moved.map(object => object.id)).toEqual([cd!.id, ab!.id]);
    expect(moved[0]!.boundary.y).toBe(20);
    expect(moved[1]!.text!.codes).toEqual(ab!.text!.codes);
    expect(edited.objects.filter(object => object.pagePath === first!.path).map(object => object.kind)).toEqual(["PathObject"]);
    const reopened = openOFDSource(edited.save());
    assertOFDPackage(edited.save());
    const scene = readOFDScene(reopened);
    expect(scene.pages[1]!.graphics.map(graphic => graphic.key)).toEqual(moved.map(object => object.key));
    expect(scene.pages[1]!.graphics.every(graphic => graphic.kind === "text")).toBe(true);
    expect(() => source.apply([{ type: "move-objects", keys: [ab!.key, ab!.key], targetPagePath: second!.path }])).toThrow(/Duplicate/);
    expect(() => source.apply([{ type: "move-objects", keys: [ab!.key], targetPagePath: first!.path }])).toThrow(/another page/);
    expect(source.modified).toBe(false);
  });

  it("declares page-local resources of moved drawings for the whole document and inserts after an anchor", async () => {
    const source = openOFDSource(await fixture()), [first, second] = source.pages;
    const path = source.objects.find(object => object.kind === "PathObject")!;
    const imageId = String(source.nextObjectId(first!.documentPath));
    const withImage = source.apply([{ type: "insert-image", anchorKey: path.key, id: imageId, boundary: { x: 40, y: 40, width: 10, height: 10 }, data: png }]);
    const image = withImage.objects.find(object => object.kind === "ImageObject")!;
    const pageId = String(withImage.nextObjectId(first!.documentPath));
    const target = withImage.insertedPagePath(first!.documentPath, pageId);
    const edited = withImage.apply([
      { type: "insert-page", afterPagePath: first!.path, id: pageId },
      { type: "move-objects", keys: [path.key], targetPagePath: target },
      { type: "move-objects", keys: [image.key], targetPagePath: target, afterKey: JSON.stringify([path.documentPath, target, path.id]) }
    ]);
    expect(edited.pages.map(page => page.path)).toEqual([first!.path, target, second!.path]);
    // The moved image's resource file becomes a document resource, named from the Document without leaving its directory.
    expect(strFromU8(edited.readEntry(first!.documentPath)!)).toMatch(/<ofd:DocumentRes>Pages\/Page_0\/InsertedImage-\d+-0\.xml<\/ofd:DocumentRes>/u);
    expect(strFromU8(edited.readEntry(target)!)).not.toContain("PageRes");
    assertOFDPackage(edited.save());
    const scene = readOFDScene(openOFDSource(edited.save()));
    expect(scene.pages[1]!.graphics.map(graphic => graphic.kind)).toEqual(["path", "image"]);
    expect(scene.diagnostics.filter(item => item.pagePath === target)).toEqual([]);
    expect(scene.pages[1]!.graphics[1]!.kind === "image" && scene.pages[1]!.graphics[1]!.data.length).toBeGreaterThan(0);
  });

  it("removes empty pages across consecutive insertions and rejects pages with content or references", async () => {
    const bytes = await fixture(), source = openOFDSource(bytes), [first, second] = source.pages;
    const a = String(source.nextObjectId(first!.documentPath)), b = String(Number(a) + 2);
    const pathA = source.insertedPagePath(first!.documentPath, a), pathB = source.insertedPagePath(first!.documentPath, b);
    const inserted = source.apply([{ type: "insert-page", afterPagePath: first!.path, id: a }, { type: "insert-page", afterPagePath: pathA, id: b }]);
    expect(inserted.pages.map(page => page.path)).toEqual([first!.path, pathA, pathB, second!.path]);
    const removed = inserted.apply([{ type: "remove-page", pagePath: pathA }]);
    expect(removed.pages.map(page => page.path)).toEqual([first!.path, pathB, second!.path]);
    expect(removed.readEntry(pathA)).toBeUndefined();
    const restored = removed.apply([{ type: "remove-page", pagePath: pathB }]);
    expect(restored.changedEntriesSince(source)).toEqual([first!.documentPath]);
    expect(openOFDSource(restored.save()).pages.map(page => page.path)).toEqual([first!.path, second!.path]);
    expect(() => source.apply([{ type: "remove-page", pagePath: first!.path }])).toThrow(/without drawing content/);
    const single = openOFDSource(sourceFixture({ "Doc/Pages/P1.xml": `<p:Page xmlns:p="${namespace}"><p:Content><p:Layer ID="2"/></p:Content></p:Page>` }));
    expect(() => single.apply([{ type: "remove-page", pagePath: single.pages[0]!.path }])).toThrow(/at least one page/);
    expect(source.save()).toEqual(bytes);
  });

  it("rejects removing a page that navigation targets and keeps signed documents unchanged", () => {
    const outlined = openOFDSource(sourceFixture({
      "Doc/Document.xml": `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>9</o:MaxUnitID></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/><o:Page ID="7" BaseLoc="Pages/P2.xml"/></o:Pages><o:Outlines><o:OutlineElem Title="x"><o:Actions><o:Action Event="CLICK"><o:Goto><o:Dest Type="XYZ" PageID="7"/></o:Goto></o:Action></o:Actions></o:OutlineElem></o:Outlines></o:Document>`,
      "Doc/Pages/P2.xml": `<p:Page xmlns:p="${namespace}"/>`
    }));
    expect(() => outlined.apply([{ type: "remove-page", pagePath: outlined.pages[1]!.path }])).toThrow(/referenced/);
    const signed = openOFDSource(sourceFixture({
      "OFD.xml": `<o:OFD xmlns:o="${namespace}" Version="1.0" DocType="OFD"><o:DocBody><o:DocRoot>/Doc/Document.xml</o:DocRoot><o:Signatures>Signs.xml</o:Signatures></o:DocBody></o:OFD>`
    }));
    expect(() => signed.apply([{ type: "insert-page", afterPagePath: signed.pages[0]!.path, id: "100" }])).toThrow(/Signature/);
    expect(signed.modified).toBe(false);
  });

  it("copies prefixed drawings with the namespace bindings they need on the target page", () => {
    const source = openOFDSource(sourceFixture()), first = source.pages[0]!;
    const object = source.objects.find(entry => entry.kind === "PathObject")!;
    const id = String(source.nextObjectId(first.documentPath)), target = source.insertedPagePath(first.documentPath, id);
    const edited = source.apply([{ type: "insert-page", afterPagePath: first.path, id }, { type: "move-objects", keys: [object.key], targetPagePath: target }]);
    const xml = strFromU8(edited.readEntry(target)!);
    expect(xml).toContain(`<p:PathObject ID="3" Boundary='10.00 20 30.123456789 40' e:note="a &gt; b" xmlns:p="${namespace}" xmlns:e="urn:example">`);
    expect(xml).toContain('<e:Data><![CDATA[<p:PathObject ID="99"/>]]></e:Data>');
    expect(openOFDSource(edited.save()).objects.find(entry => entry.id === "3")!.pagePath).toBe(target);
  });

  it("re-derives inserted, moved and removed pages through a retained scene reader", async () => {
    const source = openOFDSource(await fixture()), reader = new OFDSceneReader(), [first, second] = source.pages;
    reader.read(source);
    const id = String(source.nextObjectId(first!.documentPath)), target = source.insertedPagePath(first!.documentPath, id);
    const text = source.objects.find(object => object.kind === "TextObject")!;
    const moved = source.apply([{ type: "insert-page", afterPagePath: first!.path, id }, { type: "move-objects", keys: [text.key], targetPagePath: target }]);
    const scene = reader.read(moved);
    expect(scene.pages.map(page => page.graphics.length)).toEqual([2, 1, 0]);
    expect(scene.pages[1]!.graphics[0]!.key).toBe(JSON.stringify([text.documentPath, target, text.id]));
    const removed = moved.apply([{ type: "remove-page", pagePath: second!.path }]);
    expect(reader.read(removed).pages.map(page => page.graphics.length)).toEqual([2, 1]);
    expect(reader.read(source).pages.map(page => page.graphics.length)).toEqual([3, 0]);
  });

  it("removes editable drawings while keeping neighbours", async () => {
    const source = openOFDSource(await fixture()), [ab, cd] = source.objects.filter(object => object.kind === "TextObject");
    const edited = source.apply([{ type: "remove-objects", keys: [ab!.key] }]);
    expect(edited.getObject(ab!.key)).toBeUndefined();
    expect(edited.getObject(cd!.key)).toEqual(cd);
    expect(openOFDSource(edited.save()).objects).toHaveLength(source.objects.length - 1);
    expect(() => source.apply([{ type: "remove-objects", keys: [ab!.key] }, { type: "replace-text-objects", anchorKey: ab!.key, keys: [ab!.key], objects: [] }])).toThrow(/Duplicate/);
  });
});
