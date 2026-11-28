import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { OFDDocument } from "../../document";
import { openOFDSource } from "../../preservation";
import { readOFDScene } from "../index";
import type { OFDSceneGroup } from "../types";

/** @returns A page with body text, a visible highlight, a hidden note and a non-printing stamp. */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create();
  const font = document.embedFont(undefined, { fontName: "Logical Sans" });
  const page = document.addPage({ width: 210, height: 297 });
  page.drawText("正文", { boundary: { x: 20, y: 20, width: 30, height: 10 }, font, size: 5, codes: [{ text: "正文", x: 0, y: 5, deltaX: [5] }] });
  page.addAnnotation({ type: "Highlight", creator: "审阅人", lastModDate: "2026-11-13", boundary: { x: 20, y: 20, width: 30, height: 6 },
    subtype: "Note", remark: "请核对" })
    .drawPath({ boundary: { x: 0, y: 0, width: 30, height: 6 }, fillColor: { value: [255, 230, 0], alpha: 96 },
      commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 30, y: 0 }, { type: "line", x: 30, y: 6 }, { type: "line", x: 0, y: 6 }, { type: "close" }] });
  page.addAnnotation({ type: "Path", creator: "审阅人", lastModDate: "2026-11-13", boundary: { x: 0, y: 0, width: 5, height: 5 }, visible: false })
    .drawPath({ boundary: { x: 0, y: 0, width: 5, height: 5 }, commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 5, y: 5 }] });
  page.addAnnotation({ type: "Stamp", creator: "审阅人", lastModDate: "2026-11-13", boundary: { x: 100, y: 200, width: 40, height: 20 }, print: false })
    .drawText("已审", { boundary: { x: 2, y: 2, width: 30, height: 10 }, font, size: 6, codes: [{ text: "已审", x: 0, y: 6, deltaX: [6] }] });
  return document.save();
}

describe("standard page annotations", () => {
  it("draws visible annotation appearances above the page content, read-only, with their standard flags", async () => {
    const source = openOFDSource(await fixture());
    const scene = readOFDScene(source), page = scene.pages[0]!;
    expect(scene.diagnostics.filter(item => item.message.startsWith("批注"))).toEqual([]);
    // Body text first, then the two visible annotations; the hidden one is not drawn.
    expect(page.graphics.map(graphic => graphic.kind)).toEqual(["text", "group", "group"]);
    const [highlight, stamp] = page.graphics.slice(1) as OFDSceneGroup[];
    expect(highlight!.annotation).toMatchObject({ type: "Highlight", subtype: "Note", creator: "审阅人", remark: "请核对", print: true });
    expect(highlight!.boundary).toEqual({ x: 20, y: 20, width: 30, height: 6 });
    // Appearance objects keep their coordinates relative to the appearance boundary.
    expect(highlight!.children[0]).toMatchObject({ kind: "path", boundary: { x: 0, y: 0, width: 30, height: 6 } });
    expect(stamp!.annotation).toMatchObject({ type: "Stamp", print: false });
    expect(stamp!.children[0]!.kind).toBe("text");
    // Annotations are never editing targets.
    expect(page.graphics.slice(1).every(graphic => graphic.key === undefined)).toBe(true);
    expect(source.objects).toHaveLength(1);
  });

  it("keeps annotation files byte for byte when the page is edited and saved", async () => {
    const bytes = await fixture(), source = openOFDSource(bytes), object = source.objects[0]!;
    const edited = source.apply([{ type: "set-boundary", key: object.key, boundary: { ...object.boundary, x: object.boundary.x + 5 } }]);
    const before = unzipSync(bytes), after = unzipSync(edited.save());
    const annotationEntries = Object.keys(before).filter(path => /Annot/u.test(path));
    expect(annotationEntries.length).toBeGreaterThanOrEqual(2);
    for (const path of annotationEntries) expect(after[path]).toEqual(before[path]);
    expect(readOFDScene(openOFDSource(edited.save())).pages[0]!.graphics.filter(graphic => graphic.kind === "group")).toHaveLength(2);
  });

  it("reads absolute file locations and appearances without a boundary, and reports a damaged annotation without losing the others", async () => {
    const entries = unzipSync(await fixture());
    const index = Object.keys(entries).find(path => path.endsWith("Annotations.xml"))!;
    const pagePath = Object.keys(entries).find(path => /Annots\/Page_0\.xml$/u.test(path))!;
    entries[index] = strToU8(strFromU8(entries[index]!).replace(/<ofd:FileLoc>[^<]*<\/ofd:FileLoc>/u, `<ofd:FileLoc>/${pagePath}</ofd:FileLoc>`));
    const annotations = strFromU8(entries[pagePath]!)
      // The stamp loses its appearance boundary and is drawn in page coordinates.
      .replace(/(<ofd:Annot [^>]*Type="Stamp"[^>]*>(?:(?!<\/ofd:Annot>).)*?<ofd:Appearance) Boundary="[^"]*"/su, "$1")
      // The highlight loses its appearance entirely.
      .replace(/(<ofd:Annot [^>]*Type="Highlight"[^>]*>(?:(?!<\/ofd:Annot>).)*?)<ofd:Appearance.*?<\/ofd:Appearance>/su, "$1");
    entries[pagePath] = strToU8(annotations);
    const scene = readOFDScene(openOFDSource(zipSync(entries)));
    const groups = scene.pages[0]!.graphics.filter(graphic => graphic.kind === "group") as OFDSceneGroup[];
    expect(groups.map(group => group.annotation!.type)).toEqual(["Stamp"]);
    expect(groups[0]!.boundary).toEqual({ x: 0, y: 0, width: 210, height: 297 });
    expect(scene.diagnostics.map(item => item.message).filter(message => message.startsWith("批注"))).toEqual(["批注：批注缺少外观。"]);
  });
});
