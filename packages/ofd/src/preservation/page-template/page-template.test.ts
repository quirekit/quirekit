import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { OFDDocument } from "../../index";
import { readOFDScene } from "../../scene";
import { openOFDSource } from "../source";
import type { OFDSourceDocument } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";
import type { OFDSetPageTemplateChange } from "./types";

/** @returns Two authored pages. */
async function fixture(): Promise<OFDSourceDocument> {
  const document = OFDDocument.create();
  const page = document.addPage({ width: 210, height: 297, contentBox: { x: 20, y: 20, width: 170, height: 257 } });
  page.drawPath({ boundary: { x: 10, y: 90, width: 20, height: 10 }, commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 20, y: 10 }] });
  document.addPage({ width: 210, height: 297, contentBox: { x: 20, y: 20, width: 170, height: 257 } });
  return openOFDSource(await document.save());
}

/** @param source - Source. @param fill - Background colour, or null to remove. @returns Background template change. */
function background(source: OFDSourceDocument, fill: string | null): OFDSetPageTemplateChange {
  const documentPath = source.pages[0]!.documentPath, next = source.nextObjectId(documentPath);
  return { type: "set-page-template", documentPath, name: "QuireKit 页面背景", zOrder: "Background", templateId: String(next), layerId: String(next + 1),
    paths: fill === null ? null : [{ id: String(next + 2), boundary: { x: 0, y: 0, width: 210, height: 297 }, fill,
      commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 210, y: 0 }, { type: "line", x: 210, y: 297 }, { type: "line", x: 0, y: 297 }, { type: "close" }] }] };
}

describe("page templates", () => {
  it("fingerprints a template page's drawings, unchanged by other edits and changed by its own paint", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, change = background(source, "#fff2cc");
    const drawn = openOFDSource(source.apply([change]).save()), fingerprint = drawn.getPageTemplateFingerprint(documentPath, change.templateId);
    expect(fingerprint).toMatch(/^[\da-f]{64}$/u);
    expect(drawn.getPageTemplateFingerprint(documentPath, "999")).toBeUndefined();
    // Page content edits leave it alone; repainting the template's own drawing changes it.
    const page = drawn.objects[0]!;
    const moved = drawn.apply([{ type: "set-boundary", key: page.key, boundary: { ...page.boundary, x: page.boundary.x + 5 } }]);
    expect(moved.getPageTemplateFingerprint(documentPath, change.templateId)).toBe(fingerprint);
    const repainted = drawn.apply([{ ...background(source, "#e2f0d9"), templateId: change.templateId, layerId: change.layerId!, paths: [{ ...change.paths![0]!, fill: "#e2f0d9" }] }]);
    expect(repainted.getPageTemplateFingerprint(documentPath, change.templateId)).not.toBe(fingerprint);
  });

  it("declares a background template that every page references and the scene paints below the content", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, change = background(source, "#fff2cc");
    const next = openOFDSource(source.apply([change]).save());
    expect(next.pageTemplates(documentPath)).toEqual([{ id: change.templateId, name: "QuireKit 页面背景", zOrder: "Background", pages: next.pages.map(page => page.path) }]);
    const scene = readOFDScene(next);
    expect(scene.pages[0]!.graphics[0]).toMatchObject({ kind: "path" });
    expect(next.objects.map(object => object.id)).toEqual(source.objects.map(object => object.id));
    expect(next.nextObjectId(documentPath)).toBe(Number(change.paths![0]!.id) + 1);
  });

  it("still reads and paints references that earlier versions wrote after the page area", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, change = background(source, "#fff2cc");
    const entries = unzipSync(source.apply([change]).save()), path = source.pages[0]!.path;
    const reference = strFromU8(entries[path]!).match(/<ofd:Template [^>]*\/>/u)![0];
    entries[path] = strToU8(strFromU8(entries[path]!).replace(reference, "").replace("</ofd:Area>", `</ofd:Area>${reference}`));
    const misplaced = openOFDSource(zipSync(entries));
    expect(misplaced.pageTemplates(documentPath)[0]!.pages).toContain(path);
    expect(readOFDScene(misplaced).pages[0]!.graphics[0]).toMatchObject({ kind: "path" });
  });

  it("replaces the content in place, keeps other templates and removes everything it added", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, first = source.apply([background(source, "#fff2cc")]);
    const replaced = first.apply([background(first, "#e2f0d9")]);
    expect(replaced.pageTemplates(documentPath)).toHaveLength(1);
    const entries = unzipSync(replaced.save());
    expect(Object.entries(entries).find(([path]) => path.includes("Tpls/"))![1]).toBeDefined();
    expect(strFromU8(Object.entries(entries).find(([path]) => path.includes("Tpls/"))![1])).toContain('<ofd:FillColor Value="226 240 217"/>');
    const removed = replaced.apply([background(replaced, null)]);
    expect(removed.pageTemplates(documentPath)).toEqual([]);
    const original = unzipSync(source.save()), after = unzipSync(removed.save());
    for (const page of source.pages) expect(strFromU8(after[page.path]!)).toBe(strFromU8(original[page.path]!));
    expect(Object.keys(after).some(path => path.includes("Tpls/"))).toBe(false);
  });

  it("is inherited by inserted pages and refused for signed documents", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, decorated = source.apply([background(source, "#fff2cc")]);
    const id = String(decorated.nextObjectId(documentPath));
    const inserted = decorated.apply([{ type: "insert-page", afterPagePath: decorated.pages[0]!.path, id }]);
    expect(inserted.pageTemplates(documentPath)[0]!.pages).toHaveLength(3);
    const signed = openOFDSource(sourceFixture({ "OFD.xml": `<OFD xmlns="${namespace}"><DocBody><DocRoot>Doc/Document.xml</DocRoot><Signatures>Doc/Signs.xml</Signatures></DocBody></OFD>` }));
    expect(() => signed.apply([background(signed, "#fff2cc")])).toThrow(/sign/i);
  });

  it("keeps content and adds only missing references when paths are omitted", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, change = background(source, "#fff2cc"), decorated = source.apply([change]);
    const kept = decorated.apply([{ type: "set-page-template", documentPath, name: change.name, zOrder: "Background", templateId: change.templateId }]);
    expect(kept.save()).toEqual(decorated.save());
    expect(() => source.apply([{ type: "set-page-template", documentPath, name: "缺少", zOrder: "Background", templateId: "999" }])).toThrow();
  });

  it("moves a template below the content when its order changes and keeps named templates beneath it", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath;
    /** @param base - Source. @param zOrder - Paint order. @returns Watermark template change. */
    const watermark = (base: OFDSourceDocument, zOrder: "Background" | "Foreground"): OFDSetPageTemplateChange => {
      const next = base.nextObjectId(documentPath), existing = base.pageTemplates(documentPath).find(template => template.name === "QuireKit 水印");
      return { type: "set-page-template", documentPath, name: "QuireKit 水印", zOrder, templateId: existing?.id ?? String(next), layerId: String(next + 1),
        paths: [{ id: String(next + 2), boundary: { x: 50, y: 100, width: 100, height: 30 }, fill: "#c8c8c8", alpha: 128,
          commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 10, y: 10 }, { type: "close" }] }] };
    };
    /** @param base - Source. @returns Template names referenced by the first page, in paint order. */
    const order = (base: OFDSourceDocument) => {
      const xml = strFromU8(unzipSync(base.save())[base.pages[0]!.path]!), names = new Map(base.pageTemplates(documentPath).map(template => [template.id, template.name]));
      // Page.xsd puts template references before the page area.
      expect(xml.lastIndexOf("<ofd:Template ")).toBeLessThan(xml.indexOf("<ofd:Area"));
      return [...xml.matchAll(/TemplateID="(\d+)" ZOrder="(\w+)"/gu)].map(match => `${names.get(match[1]!)}:${match[2]}`);
    };
    // A document written with a foreground watermark, as earlier versions did.
    const legacy = (() => { const decorated = source.apply([background(source, "#fff2cc")]); return decorated.apply([watermark(decorated, "Foreground")]); })();
    expect(order(legacy)).toEqual(["QuireKit 页面背景:Background", "QuireKit 水印:Foreground"]);
    const moved = openOFDSource(legacy.apply([watermark(legacy, "Background")]).save());
    expect(order(moved)).toEqual(["QuireKit 页面背景:Background", "QuireKit 水印:Background"]);
    expect(moved.pageTemplates(documentPath).map(template => template.zOrder)).toEqual(["Background", "Background"]);
    const content = Object.entries(unzipSync(moved.save())).filter(([path]) => path.includes("Tpls/")).map(([, bytes]) => strFromU8(bytes));
    expect(content.every(xml => xml.includes('Type="Background"'))).toBe(true);
    // Background colour, then watermark, then the page's own drawing.
    expect(readOFDScene(moved).pages[0]!.graphics.map(graphic => graphic.kind === "path" ? graphic.boundary.width : 0)).toEqual([210, 100, 20]);
    // A background added after the watermark still paints beneath it when named.
    const first = source.apply([watermark(source, "Background")]);
    expect(order(first.apply([{ ...background(first, "#fff2cc"), below: ["QuireKit 水印"] }]))).toEqual(["QuireKit 页面背景:Background", "QuireKit 水印:Background"]);
  });

  it("writes foreground paths with transparency and rotation", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, next = source.nextObjectId(documentPath);
    const change: OFDSetPageTemplateChange = { type: "set-page-template", documentPath, name: "QuireKit 水印", zOrder: "Foreground", templateId: String(next), layerId: String(next + 1),
      paths: [{ id: String(next + 2), boundary: { x: 50, y: 100, width: 100, height: 30 }, fill: "#c8c8c8", alpha: 128, ctm: [0.7, -0.7, 0.7, 0.7, 0, 0],
        commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 10, y: 10 }, { type: "close" }] }] };
    const xml = strFromU8(Object.entries(unzipSync(source.apply([change]).save())).find(([path]) => path.includes("Tpls/"))![1]);
    expect(xml).toContain('CTM="0.7 -0.7 0.7 0.7 0 0" Alpha="128"');
    expect(readOFDScene(openOFDSource(source.apply([change]).save())).pages[0]!.graphics.at(-1)).toMatchObject({ kind: "path" });
    expect(() => source.apply([{ ...change, paths: [{ ...change.paths![0]!, alpha: 300 }] }])).toThrow();
  });

  it("references a template from the listed pages only and moves the references when the list changes", async () => {
    const source = await fixture(), documentPath = source.pages[0]!.documentPath, [first, second] = source.pages.map(page => page.path);
    const own = source.apply([{ ...background(source, "#fff2cc"), pages: [second!] }]);
    expect(own.pageTemplates(documentPath)[0]!.pages).toEqual([second]);
    expect(readOFDScene(openOFDSource(own.save())).pages[0]!.graphics.map(graphic => graphic.kind)).toEqual(["path"]);
    const template = own.pageTemplates(documentPath)[0]!;
    const moved = own.apply([{ type: "set-page-template", documentPath, name: "QuireKit 页面背景", zOrder: "Background", templateId: template.id, pages: [first!] }]);
    expect(moved.pageTemplates(documentPath)[0]!.pages).toEqual([first]);
    expect(() => own.apply([{ ...background(own, "#fff2cc"), pages: ["missing"] }])).toThrow();
  });
});
