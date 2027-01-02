import { afterEach, describe, expect, it, vi } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { OFDDocument } from "../document";
import { openOFDSource } from "../preservation";
import { readOFDScene } from "./read/document";
import { OFDSceneReader } from "./reader";
import * as graphics from "./read/graphics";
import * as xml from "../preservation/xml/parse";

/** Creates independent pages with shared resources and one template owner. @returns Native archive. */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Logical" });
  const template = document.addTemplatePage({ width: 210, height: 297 });
  template.drawPath({ boundary: { x: 5, y: 5, width: 5, height: 5 }, commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 5, y: 5 }] });
  for (let index = 0; index < 3; index++) {
    const page = document.addPage({ width: 210, height: 297 });
    if (index === 0) page.addTemplate(template);
    page.drawText("AB", { font, size: 4, boundary: { x: 20, y: 30, width: 40, height: 8 },
      codes: [{ text: "AB", x: 0, y: 4, deltaX: [4] }] });
  }
  return document.save();
}

afterEach(() => vi.restoreAllMocks());

describe("retained source scenes", () => {
  it("rebuilds the changed page once and retains pages across metadata-only changes", async () => {
    const source = openOFDSource(await fixture()), reader = new OFDSceneReader(), first = source.objects[0]!;
    const initial = reader.read(source), read = vi.spyOn(graphics, "readSceneGraphics");
    const moved = source.apply([{ type: "set-boundary", key: first.key, boundary: { ...first.boundary, x: 22 } }]);
    const changed = reader.read(moved);
    expect(read).toHaveBeenCalledTimes(2);
    expect(changed.pages[0]).not.toBe(initial.pages[0]);
    expect(changed.pages[1]).toBe(initial.pages[1]);
    expect(changed).toEqual(readOFDScene(moved));
    const metadata = moved.apply([{ type: "set-custom-data", documentPath: first.documentPath, namespace: "urn:test", value: "metadata" }]);
    read.mockClear();
    const unchanged = reader.read(metadata);
    expect(read).not.toHaveBeenCalled();
    unchanged.pages.forEach((page, index) => expect(page).toBe(changed.pages[index]));
    expect(unchanged).toEqual(readOFDScene(metadata));
    expect(reader.read(metadata)).toBe(unchanged);
  });

  it("refreshes current fonts and native page geometry with a full-read oracle", async () => {
    const source = openOFDSource(await fixture()), reader = new OFDSceneReader(), first = source.objects[0]!;
    const initial = reader.read(source), id = String(source.nextObjectId(first.documentPath));
    const embedded = source.apply([{ type: "embed-font", documentPath: first.documentPath, id, name: "Fallback", data: Uint8Array.of(0, 1, 0, 0, 1, 2) }]);
    const parse = vi.spyOn(xml, "parseSourceXml");
    const fonts = reader.read(embedded);
    // New font declarations invalidate the scene but leave every page XML payload unchanged.
    const parsed = parse.mock.calls.map(([, path]) => path);
    expect(parsed).toContain(first.documentPath);
    for (const page of source.pages) expect(parsed).not.toContain(page.path);
    expect(fonts.pages.every(page => page.fonts?.get(id)?.name === "Fallback")).toBe(true);
    fonts.pages.forEach((page, index) => expect(page).not.toBe(initial.pages[index]));
    expect(fonts).toEqual(readOFDScene(embedded));
    const resized = embedded.apply([{ type: "set-page-area", pagePath: first.pagePath,
      physicalBox: { x: 0, y: 0, width: 220, height: 300 }, contentBox: { x: 10, y: 10, width: 200, height: 280 } }]);
    const layout = reader.read(resized);
    expect(layout.pages[0]!.box.width).toBe(220);
    expect(layout.pages[1]).toBe(fonts.pages[1]);
    expect(layout.pages[0]!.fonts!.get(id)!.data).toBe(fonts.pages[1]!.fonts!.get(id)!.data);
    expect(layout).toEqual(readOFDScene(resized));
    const undone = reader.read(source);
    expect(undone).toEqual(initial);
  });

  it("tracks templates across new packages, page order and removal", async () => {
    const original = await fixture(), source = openOFDSource(original), reader = new OFDSceneReader();
    const initial = reader.read(source), entries = unzipSync(original);
    const template = Object.keys(entries).find(path => /Template.*Content\.xml$/u.test(path))!;
    expect(template).toBeTruthy();
    entries[template] = strToU8(strFromU8(entries[template]!).replace('Boundary="5 5 5 5"', 'Boundary="6 5 5 5"'));
    const replaced = openOFDSource(zipSync(entries)), updated = reader.read(replaced);
    expect(updated.pages[0]).not.toBe(initial.pages[0]);
    expect(updated.pages[1]).toBe(initial.pages[1]);
    expect(updated).toEqual(readOFDScene(replaced));
    const path = source.pages[0]!.documentPath, xml = strFromU8(entries[path]!);
    const pages = xml.match(/<ofd:Page ID="\d+" BaseLoc="[^"]+"\s*\/>/gu)!;
    expect(pages).toHaveLength(3);
    entries[path] = strToU8(xml.replace(/<ofd:Pages>[\s\S]*?<\/ofd:Pages>/u, `<ofd:Pages>${pages[2]}${pages[0]}</ofd:Pages>`));
    entries["OFD.xml"] = strToU8(strFromU8(entries["OFD.xml"]!).replace("</ofd:DocBody>", "<ofd:Signatures>Signs.xml</ofd:Signatures></ofd:DocBody>"));
    const reordered = openOFDSource(zipSync(entries)), final = reader.read(reordered);
    expect(final.pages).toEqual([updated.pages[2], updated.pages[0]]);
    // Root signature declarations now participate in drawing dependencies, even when an appearance is missing.
    expect(final.pages[0]).not.toBe(updated.pages[2]);
    expect(final.diagnostics.some(item => item.message.includes("签章外观") && item.message.includes("Signs.xml"))).toBe(true);
    expect(final).toEqual(readOFDScene(reordered));
    expect(reordered.objects.every(object => !object.editable)).toBe(true);
  });

  it("keeps the previous valid snapshot after a failed resource read and releases retained scenes", async () => {
    const original = await fixture(), source = openOFDSource(original), reader = new OFDSceneReader();
    const initial = reader.read(source), entries = unzipSync(original);
    const resource = Object.keys(entries).find(path => path.endsWith("PublicRes.xml"))!;
    entries[resource] = strToU8("<Res xmlns=\"urn:not-ofd\"/>");
    const invalid = openOFDSource(zipSync(entries));
    expect(invalid.changedEntriesSince(source)).toContain(resource);
    expect(() => reader.read(invalid)).toThrow(/预览资源的命名空间无效/u);
    expect(reader.read(source)).toBe(initial);
    reader.clear();
    expect(reader.read(source)).toEqual(initial);
    expect(reader.read(source)).not.toBe(initial);
  });

  it("includes retained pages when enforcing the total graphic limit", async () => {
    const source = openOFDSource(await fixture()), reader = new OFDSceneReader();
    const read = graphics.readSceneGraphics;
    const spy = vi.spyOn(graphics, "readSceneGraphics").mockImplementation((...args) => {
      const output = read(...args);
      args[1].graphicCount = 20_000;
      return output;
    });
    reader.read(source);
    const first = source.objects[0]!, moved = source.apply([{ type: "set-boundary", key: first.key, boundary: { ...first.boundary, x: 21 } }]);
    spy.mockImplementation((...args) => { const output = read(...args); args[1].graphicCount = 70_000; return output; });
    expect(() => reader.read(moved)).toThrow(/图元超过/u);
  });

  it("keeps oversized page sets readable without retaining a cross-version scene cache", async () => {
    const document = OFDDocument.create();
    for (let index = 0; index < 2_001; index++) document.addPage({ width: 10, height: 10 });
    const source = openOFDSource(await document.save()), reader = new OFDSceneReader();
    const first = reader.read(source), second = reader.read(source);
    expect(second.pages).toHaveLength(2_001);
    expect(second.pages[0]).not.toBe(first.pages[0]);
    expect(second).toEqual(first);
  });
});
