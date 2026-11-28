import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { OFDDocument } from "../../../document";
import { readOFDScene } from "../../../scene";
import type { OFDSceneGroup } from "../../../scene";
import { openOFDSource } from "../../index";
import type { OFDOwnedAnnotation } from "./types";

/** @param annotated - Whether the first page carries a third-party stamp. @returns Two-page package. */
async function fixture(annotated: boolean): Promise<Uint8Array> {
  const document = OFDDocument.create();
  const font = document.embedFont(undefined, { fontName: "Logical Sans" });
  const pages = [0, 1].map(() => {
    const page = document.addPage({ width: 210, height: 297 });
    page.drawText("正文", { boundary: { x: 20, y: 20, width: 30, height: 10 }, font, size: 5, codes: [{ text: "正文", x: 0, y: 5, deltaX: [5] }] });
    return page;
  });
  if (annotated) pages[0]!.addAnnotation({ type: "Stamp", creator: "他人", lastModDate: "2026-01-02", boundary: { x: 100, y: 100, width: 20, height: 20 }, subtype: "Other" })
    .drawPath({ boundary: { x: 0, y: 0, width: 20, height: 20 }, commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 20, y: 20 }] });
  return document.save();
}

/** @param pageId - Native page. @param remark - Plain text. @returns One owned highlight with two fills. */
function highlight(pageId: string, remark: string): OFDOwnedAnnotation {
  return { pageId, type: "Highlight", creator: "审阅人", lastModDate: "2026-11-13", visible: true, print: false, remark,
    parameters: { "qk.thread": "t1" }, boundary: { x: 20, y: 20, width: 30, height: 12 },
    fills: [{ boundary: { x: 0, y: 0, width: 30, height: 6 }, color: [255, 214, 0], alpha: 96 }, { boundary: { x: 0, y: 6, width: 10, height: 6 }, color: [255, 214, 0], alpha: 96 }] };
}

describe("owned page annotations", () => {
  it("creates the index, page file, IDs and Document reference for a document without annotations", async () => {
    const source = openOFDSource(await fixture(false)), documentPath = source.pages[0]!.documentPath, pageId = source.pages[1]!.id;
    const next = source.apply([{ type: "set-owned-annotations", documentPath, subtype: "QuireKit.Comment", annotations: [highlight(pageId, "请核对 <数据> & 单位")] }]);
    expect(next.readAnnotations(documentPath)).toEqual([expect.objectContaining({ pageId, type: "Highlight", subtype: "QuireKit.Comment", creator: "审阅人",
      visible: true, print: false, remark: "请核对 <数据> & 单位", parameters: { "qk.thread": "t1" }, boundary: { x: 20, y: 20, width: 30, height: 12 } })]);
    // The appearance is drawn on the second page, in appearance-local coordinates.
    const group = readOFDScene(openOFDSource(next.save())).pages[1]!.graphics.at(-1) as OFDSceneGroup;
    expect(group.annotation).toMatchObject({ type: "Highlight", print: false });
    expect(group.children.map(child => [child.kind, child.boundary])).toEqual([["path", { x: 0, y: 0, width: 30, height: 6 }], ["path", { x: 0, y: 6, width: 10, height: 6 }]]);
    // New IDs are above the old maximum and declared.
    const entries = unzipSync(next.save()), document = strFromU8(entries[documentPath]!);
    const maximum = Number(/<ofd:MaxUnitID>(\d+)<\/ofd:MaxUnitID>/u.exec(document)![1]);
    const ids = Object.entries(entries).filter(([path]) => path.includes("Annots/")).flatMap(([, bytes]) => [...strFromU8(bytes).matchAll(/ ID="(\d+)"/gu)].map(match => Number(match[1])));
    expect(ids).toHaveLength(3);
    expect(Math.max(...ids)).toBe(maximum);
    expect(new Set(ids).size).toBe(3);
  });

  it("replaces only its own subtype, keeps other annotations byte for byte and drops pages left empty", async () => {
    const bytes = await fixture(true), source = openOFDSource(bytes), documentPath = source.pages[0]!.documentPath;
    const [first, second] = source.pages.map(page => page.id) as [string, string];
    const original = Object.entries(unzipSync(bytes)).find(([path]) => /Annots\/Page/u.test(path))!;
    const stamp = /<ofd:Annot .*?<\/ofd:Annot>/su.exec(strFromU8(original[1]))![0];
    const set = (annotations: readonly OFDOwnedAnnotation[], from = source) => from.apply([{ type: "set-owned-annotations", documentPath, subtype: "QuireKit.Comment", annotations }]);
    const once = set([highlight(first, "一"), highlight(second, "二")]);
    const twice = set([highlight(first, "改")], once);
    expect(twice.readAnnotations(documentPath).map(item => [item.pageId, item.subtype, item.remark])).toEqual([[first, "Other", undefined], [first, "QuireKit.Comment", "改"]]);
    expect(strFromU8(unzipSync(twice.save())[original[0]]!)).toContain(stamp);
    // Removing every owned annotation restores the third-party file exactly; the second page's file is gone.
    const cleared = set([], twice), entries = unzipSync(cleared.save());
    expect(entries[original[0]]).toEqual(original[1]);
    expect(cleared.readAnnotations(documentPath).map(item => item.pageId)).toEqual([first]);
    expect(Object.keys(entries).filter(path => /Annots\/Page/u.test(path))).toEqual([original[0]]);
  });

  it("writes new annotation files in the ofd prefix and references them before attachments", async () => {
    const document = OFDDocument.create();
    document.addPage({ width: 210, height: 297 });
    document.addAttachment(new TextEncoder().encode("附件"), { name: "a.txt", format: "txt" });
    const source = openOFDSource(await document.save()), documentPath = source.pages[0]!.documentPath;
    const next = source.apply([{ type: "set-owned-annotations", documentPath, subtype: "QuireKit.Comment", annotations: [highlight(source.pages[0]!.id, "一")] }]);
    const entries = Object.entries(unzipSync(next.save())).map(([path, bytes]) => [path, strFromU8(bytes)] as const);
    const files = entries.filter(([path]) => path.includes("Annots/")).map(([, text]) => text);
    expect(files.map(text => /^<([\w:]+)/u.exec(text)![1]).sort()).toEqual(["ofd:Annotations", "ofd:PageAnnot"]);
    expect(files.every(text => !/<(?!ofd:|\/ofd:)\w/u.test(text))).toBe(true);
    // Document.xsd orders Annotations, CustomTags, Attachments, Extensions.
    const xml = entries.find(([path]) => path === documentPath)![1];
    expect(xml.indexOf("<ofd:Annotations>")).toBeGreaterThan(0);
    expect(xml.indexOf("<ofd:Annotations>")).toBeLessThan(xml.indexOf("<ofd:Attachments>"));
  });

  it("rejects malformed annotations and unknown pages", async () => {
    const source = openOFDSource(await fixture(false)), documentPath = source.pages[0]!.documentPath;
    const apply = (annotation: OFDOwnedAnnotation) => () => source.apply([{ type: "set-owned-annotations", documentPath, subtype: "QuireKit.Comment", annotations: [annotation] }]);
    expect(apply(highlight("999", "x"))).toThrow(/Invalid owned annotation/u);
    expect(apply({ ...highlight(source.pages[0]!.id, "x"), lastModDate: "2026-11-13T10:00" })).toThrow(/Invalid owned annotation/u);
    expect(apply({ ...highlight(source.pages[0]!.id, "x"), fills: [{ boundary: { x: 0, y: 0, width: 1, height: 1 }, color: [300, 0, 0], alpha: 1 }] })).toThrow(/Invalid owned annotation/u);
  });
});
