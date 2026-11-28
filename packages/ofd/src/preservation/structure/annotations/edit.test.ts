import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { OFDDocument } from "../../../document";
import { readOFDScene } from "../../../scene";
import type { OFDSceneGroup } from "../../../scene";
import { openOFDSource } from "../../index";
import type { OFDNewAnnotation } from "./types";
import { loadCachedStandardSchemas } from "../../../conformance/node/cache";
import { inspectOFDConformance } from "../../../conformance/package/inspect";

const schemas = loadCachedStandardSchemas();

/** @param annotated - Whether the first page carries a third-party stamp.
 * @param allowed - Whether the file permits annotation changes.
 * @returns Two-page package.
 */
async function fixture(annotated: boolean, allowed = true): Promise<Uint8Array> {
  const document = OFDDocument.create();
  if (!allowed) document.setPermissions({ annotate: false });
  const pages = [0, 1].map(() => document.addPage({ width: 210, height: 297 }));
  if (annotated) pages[0]!.addAnnotation({ type: "Stamp", creator: "他人", lastModDate: "2026-01-02", boundary: { x: 100, y: 100, width: 20, height: 20 }, subtype: "Other" })
    .drawPath({ boundary: { x: 0, y: 0, width: 20, height: 20 }, commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 20, y: 20 }] });
  return document.save();
}

/** @param pageId - Native page. @returns A two-line highlight drawn below the text it marks. */
function highlight(pageId: string): OFDNewAnnotation {
  const rectangle = (y: number, width: number) => ({ boundary: { x: 0, y, width, height: 6 }, fill: { color: [255, 230, 0] as const, alpha: 96 },
    commands: [{ type: "move" as const, x: 0, y: 0 }, { type: "line" as const, x: width, y: 0 }, { type: "line" as const, x: width, y: 6 }, { type: "line" as const, x: 0, y: 6 }, { type: "close" as const }] });
  return { pageId, type: "Highlight", subtype: "Highlight", creator: "审阅人", lastModDate: "2026-11-16", remark: "核对 <数据>",
    appearance: { boundary: { x: 20, y: 20, width: 30, height: 12 }, paths: [rectangle(0, 30), rectangle(6, 10)] } };
}

describe("editing standard annotations", () => {
  it("enforces Annot=false for updates, removals and subtype replacement, even with an annotation-level override", async () => {
    const bytes = await fixture(true, false);
    const source = openOFDSource(bytes);
    const page = source.pages[0]!;
    const documentPath = page.documentPath;
    const annotation = source.readAnnotations(documentPath)[0]!;
    expect(source.permissions(documentPath)).toMatchObject({ edit: true, annot: false });

    expect(() => source.apply([{ type: "edit-annotations", documentPath, add: [highlight(page.id)] }])).toThrow(/Annot permission/u);
    expect(() => source.apply([{ type: "edit-annotations", documentPath, override: true,
      update: [{ id: annotation.id, remark: "changed", lastModDate: "2026-11-20" }] }])).toThrow(/Annot permission/u);
    expect(() => source.apply([{ type: "edit-annotations", documentPath, override: true, remove: [annotation.id] }])).toThrow(/Annot permission/u);
    expect(() => source.apply([{ type: "set-owned-annotations", documentPath, subtype: "Other", annotations: [] }])).toThrow(/Annot permission/u);
    expect(source.apply([{ type: "set-owned-annotations", documentPath, subtype: "Absent", annotations: [] }])).toBe(source);
    expect(source.save()).toEqual(bytes);
  });

  it("adds an annotation where none exist, drawn translucent, and declares its IDs", async () => {
    const source = openOFDSource(await fixture(false)), documentPath = source.pages[0]!.documentPath, pageId = source.pages[1]!.id;
    const next = source.apply([{ type: "edit-annotations", documentPath, add: [highlight(pageId)] }]);
    const [added] = next.readAnnotations(documentPath);
    expect(added).toMatchObject({ pageId, type: "Highlight", subtype: "Highlight", creator: "审阅人", remark: "核对 <数据>", readOnly: false, visible: true, print: true });
    const group = readOFDScene(openOFDSource(next.save())).pages[1]!.graphics.at(-1) as OFDSceneGroup;
    expect(group.children.map(child => [child.kind, child.paint.fill])).toEqual([["path", "rgba(255,230,0,0.3764705882352941)"], ["path", "rgba(255,230,0,0.3764705882352941)"]]);
    const files = unzipSync(next.save()), document = strFromU8(files[documentPath]!);
    expect(Number(/<ofd:MaxUnitID>(\d+)/u.exec(document)![1])).toBeGreaterThanOrEqual(Number(added!.id) + 2);
  });

  it("changes a remark, parameters, visibility and the appearance in place and keeps other annotations byte for byte", async () => {
    const source = openOFDSource(await fixture(true)), documentPath = source.pages[0]!.documentPath, [stamp] = source.readAnnotations(documentPath);
    const added = source.apply([{ type: "edit-annotations", documentPath, add: [highlight(source.pages[0]!.id)] }]);
    const mine = added.readAnnotations(documentPath).find(item => item.subtype === "Highlight")!;
    const before = strFromU8(unzipSync(added.save())[Object.keys(unzipSync(added.save())).find(path => /Annots\/Page/u.test(path))!]!);
    const changed = added.apply([{ type: "edit-annotations", documentPath, update: [{ id: mine.id, remark: "已核对", parameters: { color: "red" }, visible: false,
      appearance: { boundary: { x: 20, y: 40, width: 30, height: 6 }, paths: [{ ...highlight("").appearance.paths[0]!, fill: { color: [255, 0, 0], alpha: 128 } }] } }] }]);
    const updated = changed.readAnnotations(documentPath).find(item => item.id === mine.id)!;
    expect(updated).toMatchObject({ remark: "已核对", parameters: { color: "red" }, visible: false, boundary: { x: 20, y: 40, width: 30, height: 6 } });
    const after = strFromU8(unzipSync(changed.save())[Object.keys(unzipSync(changed.save())).find(path => /Annots\/Page/u.test(path))!]!);
    const stampXml = /<ofd:Annot ID="[^"]+" Type="Stamp"[\s\S]*?<\/ofd:Annot>/u.exec(before)![0];
    expect(after).toContain(stampXml);
    expect(changed.readAnnotations(documentPath).find(item => item.id === stamp!.id)).toEqual(stamp);
  });

  it("writes text appearances in a font of the document and refuses fonts the document lacks", async () => {
    const document = OFDDocument.create();
    document.embedFont(undefined, { fontName: "Logical Sans" });
    document.addPage({ width: 210, height: 297 });
    const bytes = await document.save(), source = openOFDSource(bytes), documentPath = source.pages[0]!.documentPath;
    const fontId = /<ofd:Font ID="(\d+)"/u.exec(Object.entries(unzipSync(bytes)).filter(([path]) => path.endsWith(".xml")).map(([, data]) => strFromU8(data)).join(""))![1]!;
    const text = (font: string): OFDNewAnnotation => ({ pageId: source.pages[0]!.id, type: "Path", subtype: "FreeText", creator: "审阅人", lastModDate: "2026-11-16", remark: "请核对",
      appearance: { boundary: { x: 20, y: 20, width: 40, height: 8 }, paths: [], texts: [{ boundary: { x: 0, y: 0, width: 40, height: 8 }, font, size: 5,
        fill: { color: [229, 72, 77], alpha: 255 }, codes: [{ text: "请核对", x: 0, y: 5, deltaX: [5, 5] }] }] } });
    const added = source.apply([{ type: "edit-annotations", documentPath, add: [text(fontId)] }]);
    const group = readOFDScene(openOFDSource(added.save())).pages[0]!.graphics.at(-1) as OFDSceneGroup;
    expect(group.children.map(child => child.kind)).toEqual(["text"]);
    expect(group.children[0]).toMatchObject({ size: 5, paint: { fill: "rgba(229,72,77,1)" }, codes: [{ text: "请核对" }] });
    expect(() => source.apply([{ type: "edit-annotations", documentPath, add: [text("999")] }])).toThrow(/Invalid new annotation/u);
  });

  it("inserts a remark and parameters in the standard order where an annotation had neither", async () => {
    const source = openOFDSource(await fixture(false)), documentPath = source.pages[0]!.documentPath;
    const added = source.apply([{ type: "edit-annotations", documentPath, add: [{ ...highlight(source.pages[0]!.id), remark: undefined } as never] }]);
    const [mine] = added.readAnnotations(documentPath);
    const changed = added.apply([{ type: "edit-annotations", documentPath, update: [{ id: mine!.id, remark: "备注", parameters: { a: "1" } }] }]);
    const xml = strFromU8(unzipSync(changed.save())[Object.keys(unzipSync(changed.save())).find(path => /Annots\/Page/u.test(path))!]!);
    expect(xml).toMatch(/<ofd:Remark>备注<\/ofd:Remark><ofd:Parameters><ofd:Parameter Name="a">1<\/ofd:Parameter><\/ofd:Parameters><ofd:Appearance /u);
  });

  it("refuses read-only annotations unless the host overrides, then lifts the mark", async () => {
    const source = openOFDSource(await fixture(true)), documentPath = source.pages[0]!.documentPath, [stamp] = source.readAnnotations(documentPath);
    expect(stamp!.readOnly).toBe(true);
    expect(() => source.apply([{ type: "edit-annotations", documentPath, update: [{ id: stamp!.id, remark: "改" }] }])).toThrow(/read-only/u);
    const changed = source.apply([{ type: "edit-annotations", documentPath, update: [{ id: stamp!.id, remark: "改" }], override: true }]);
    expect(changed.readAnnotations(documentPath)[0]).toMatchObject({ remark: "改", readOnly: false });
  });

  it("removes annotations, dropping a page file and its index entry once empty", async () => {
    const source = openOFDSource(await fixture(false)), documentPath = source.pages[0]!.documentPath;
    const added = source.apply([{ type: "edit-annotations", documentPath, add: [highlight(source.pages[0]!.id), highlight(source.pages[1]!.id)] }]);
    const [first, second] = added.readAnnotations(documentPath);
    const one = added.apply([{ type: "edit-annotations", documentPath, remove: [first!.id] }]);
    expect(one.readAnnotations(documentPath).map(item => item.id)).toEqual([second!.id]);
    const pageFiles = (bytes: Uint8Array) => Object.keys(unzipSync(bytes)).filter(path => /Annots\/Page/u.test(path));
    expect(pageFiles(one.save())).toHaveLength(1);
    const none = one.apply([{ type: "edit-annotations", documentPath, remove: [second!.id] }]);
    expect(none.readAnnotations(documentPath)).toEqual([]);
    expect(pageFiles(none.save())).toEqual([]);
    expect(() => none.apply([{ type: "edit-annotations", documentPath, remove: ["999"] }])).toThrow(/Unknown annotation/u);
  });

  it("rejects malformed annotations and additions the document's permissions forbid", async () => {
    const source = openOFDSource(await fixture(false)), documentPath = source.pages[0]!.documentPath, pageId = source.pages[0]!.id;
    expect(() => source.apply([{ type: "edit-annotations", documentPath, add: [{ ...highlight(pageId), type: "FreeText" as never }] }])).toThrow(/Invalid new annotation/u);
    expect(() => source.apply([{ type: "edit-annotations", documentPath, add: [{ ...highlight(pageId), lastModDate: "2026-11-16 10:00:00" }] }])).toThrow(/Invalid new annotation/u);
    const document = OFDDocument.create().setPermissions({ annotate: false });
    document.addPage({ width: 210, height: 297 });
    const locked = openOFDSource(await document.save());
    expect(() => locked.apply([{ type: "edit-annotations", documentPath: locked.pages[0]!.documentPath, add: [highlight(locked.pages[0]!.id)] }])).toThrow(/Annot permission/u);
  });

  it.skipIf(!schemas)("writes annotations that pass the standard schema and clause checks", async () => {
    const source = openOFDSource(await fixture(true)), documentPath = source.pages[0]!.documentPath;
    const added = source.apply([{ type: "edit-annotations", documentPath, add: [highlight(source.pages[0]!.id), highlight(source.pages[1]!.id)] }]);
    const [stamp, mine] = added.readAnnotations(documentPath);
    const changed = added.apply([{ type: "edit-annotations", documentPath, update: [{ id: mine!.id, remark: "改" }, { id: stamp!.id, visible: false }], override: true }]);
    expect(inspectOFDConformance(changed.save(), schemas!).issues.map(issue => `${issue.rule} ${issue.context}`)).toEqual([]);
  });
});
