import { expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { OFDDocument } from "../../../document/document";
import { openOFDSource } from "../../source";
import type { OFDAddObjectTagsChange } from "./types";

const namespace = "http://www.nits.org.cn/eGovDoc/2013";

/** @returns Unrelated pages and a title split across two drawings. */
async function sample() {
  const doc = OFDDocument.create(), font = doc.embedFont(undefined, { fontName: "Logical" });
  for (const parts of [["关于", "会议"], ["正文"]]) {
    const page = doc.addPage({ width: 210, height: 297 });
    for (const [i, text] of parts.entries()) {
      page.drawText(text, { font, size: 4, boundary: { x: 20 + 10 * i, y: 10, width: 10, height: 8 },
        codes: [{ text, x: 0, y: 5, deltaX: [4] }] });
    }
  }
  const bytes = await doc.save(), source = openOFDSource(bytes);
  const [a, b, c] = source.objects;
  const documentPath = a!.documentPath;
  const change: OFDAddObjectTagsChange = { type: "add-object-tags", namespace, documentPath,
    root: { name: "电子公文", attributes: { 版本号: "1.0" }, children: [{ name: "公文体", children: [
      { name: "标题", references: [{ pageRef: a!.pageId, objectIds: [a!.id, b!.id] }] },
      { name: "正文", references: [{ pageRef: c!.pageId, objectIds: [c!.id] }] }
    ] }] } };
  return { bytes, source, change, documentPath };
}

it("round-trips both list dialects, follows edited objects and guards their identities", async () => {
  const { bytes, source, change, documentPath } = await sample();
  for (const typeId of [undefined, "od"]) {
    const saved = source.apply([{ ...change, ...(typeId && { typeId }) }]);
    const reopened = openOFDSource(saved.save());
    const tag = reopened.readCustomTags(documentPath)[0]!;
    expect(tag.namespace).toBe(typeId ?? namespace);
    expect(tag.typeId).toBe(typeId);
    expect(reopened.readObjectTags(documentPath, tag.namespace)?.root).toEqual(change.root);
    const first = source.objects[0]!;
    const moved = reopened.apply([{ type: "set-boundary", key: first.key, boundary: { ...first.boundary, x: 15 } }]);
    expect(openOFDSource(moved.save()).readObjectTags(documentPath, tag.namespace)?.root).toEqual(change.root);
    expect(() => moved.apply([{ type: "remove-objects", keys: [first.key] }])).toThrow(/ObjectRef/);
    expect(() => saved.apply([{ ...change, ...(typeId && { typeId }) }])).toThrow();
    expect(() => saved.apply([{ ...change, ...(!typeId && { typeId: "od" }) }])).toThrow();
    const files = unzipSync(saved.save());
    const wrong = strFromU8(files[tag.filePath]!).replace('PageRef="' + first.pageId + '"', 'PageRef="' + source.objects[2]!.pageId + '"');
    files[tag.filePath] = strToU8(wrong);
    const broken = openOFDSource(zipSync(files));
    expect(() => broken.readObjectTags(documentPath, tag.namespace)).toThrow(/ObjectRef/);
  }
  expect(source.save()).toEqual(bytes);
});

it("rejects injected markup, illegal IDs and mixed groups before publishing a new entry", async () => {
  const { source, change, documentPath } = await sample();
  for (const root of [{ ...change.root, name: 'a xmlns="bad"' }, { ...change.root, references: [] },
    { name: "标题", references: [{ pageRef: source.pages[0]!.id, objectIds: ["0"] }] }]) {
    expect(() => source.apply([{ ...change, root }])).toThrow();
  }
  expect(source.readCustomTags(documentPath)).toEqual([]);
});
