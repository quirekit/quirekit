import { describe, expect, it } from "vitest";
import { OFDDocument, assertOFDPackage } from "../../index";
import { openOFDSource } from "../source";
import type { OFDReplaceTextObjectsChange } from "./types";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

/**
 * Builds native text and unrelated graphics through the public writer.
 * @returns Original complete package.
 */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create();
  const font = document.embedFont(undefined, { fontName: "Logical Sans" });
  const page = document.addPage({ width: 210, height: 297 });
  page.drawText("AB", { boundary: { x: 20, y: 30, width: 80, height: 40 }, font, size: 4,
    codes: [{ text: "AB", x: 0, y: 4, deltaX: [4] }] });
  page.drawPath({ boundary: { x: 10, y: 90, width: 20, height: 10 },
    commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 20, y: 10 }] });
  return document.save();
}

describe("source text structure and custom data", () => {
  it("preserves opaque JSON and CDATA terminators through strict package verification", async () => {
    const source = openOFDSource(await fixture());
    const value = JSON.stringify({ text: '中文<&]]> "'.repeat(100) });
    const result = source.apply([{ type: "set-custom-data", documentPath: source.pages[0]!.documentPath,
      namespace: "https://quirekit.dev/ofd/test", value }]);
    assertOFDPackage(result.save());
    expect(openOFDSource(result.save()).readCustomData(source.pages[0]!.documentPath, "https://quirekit.dev/ofd/test")).toBe(value);
  });

  it("replaces a region with native paragraphs and reopens namespace metadata", async () => {
    const bytes = await fixture();
    const source = openOFDSource(bytes);
    const object = source.objects[0]!;
    const id = String(source.nextObjectId(object.documentPath));
    const change: OFDReplaceTextObjectsChange = { type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
      { id: object.id, templateKey: object.key, boundary: object.boundary, size: 4,
        codes: [{ text: "第一行", x: 0, y: 4, deltaX: [4, 4] }, { text: "第二行", x: 0, y: 10, deltaX: [4, 4] }] },
      { id, templateKey: object.key, boundary: { x: 20, y: 50, width: 80, height: 20 }, size: 6,
        codes: [{ text: "标题", x: 0, y: 6, deltaX: [6] }] }
    ] };
    const edited = source.apply([change, { type: "set-custom-data", documentPath: object.documentPath,
      namespace: "https://quirekit.dev/ofd/test", value: '{"title":"A<&"}' }]);
    expect(source.save()).toEqual(bytes);
    const reopened = openOFDSource(edited.save());
    expect(reopened.objects.filter(item => item.text)).toHaveLength(2);
    expect(reopened.getObject(object.key)!.text!.codes).toHaveLength(2);
    expect(reopened.readCustomData(object.documentPath, "https://quirekit.dev/ofd/test")).toBe('{"title":"A<&"}');
    expect(reopened.nextObjectId(object.documentPath)).toBe(Number(id) + 1);
    expect(reopened.objects.find(item => item.kind === "PathObject")).toEqual(source.objects[1]);
  });

  it("keeps structure, metadata and subsequent field operations atomic", async () => {
    const source = openOFDSource(await fixture());
    const object = source.objects[0]!;
    expect(() => source.apply([{ type: "set-custom-data", documentPath: object.documentPath,
      namespace: "https://quirekit.dev/ofd/test", value: "temporary" },
    { type: "replace-text-objects", anchorKey: object.key, keys: ["missing"], objects: [] }])).toThrow();
    expect(source.modified).toBe(false);
    const first = source.apply([{ type: "set-custom-data", documentPath: object.documentPath,
      namespace: "https://quirekit.dev/ofd/test", value: "one" }]);
    const second = first.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 25 } }]);
    expect(openOFDSource(second.save()).getObject(object.key)!.boundary.x).toBe(25);
    expect(second.readCustomData(object.documentPath, "https://quirekit.dev/ofd/test")).toBe("one");
    expect(first.readCustomData(object.documentPath, "https://quirekit.dev/ofd/test")).toBe("one");
    expect(second.apply([{ type: "set-custom-data", documentPath: object.documentPath,
      namespace: "https://quirekit.dev/ofd/test", value: "one" }])).toBe(second);
  });

  it("removes a validated text group without changing unrelated drawings or accepting an empty insertion", async () => {
    const bytes = await fixture(), source = openOFDSource(bytes), text = source.objects[0]!, drawing = source.objects[1]!;
    const edited = source.apply([{ type: "replace-text-objects", anchorKey: text.key, keys: [text.key], objects: [] }]);
    assertOFDPackage(edited.save());
    const reopened = openOFDSource(edited.save());
    expect(reopened.objects).toEqual([drawing]);
    expect(source.save()).toEqual(bytes);
    expect(() => source.apply([{ type: "replace-text-objects", anchorKey: text.key, keys: [], objects: [] }])).toThrow();
  });

  it("preserves other custom namespaces and their exact data while extending an existing list", async () => {
    const initial = openOFDSource(await fixture());
    const documentPath = initial.objects[0]!.documentPath;
    const foreign = initial.apply([{ type: "set-custom-data", documentPath, namespace: "urn:foreign", value: "foreign<&data" }]);
    const entries = unzipSync(foreign.save());
    const listPath = Object.keys(entries).find(path => path.includes("Tags-"))!;
    const dataPath = Object.keys(entries).find(path => path.includes("Data-"))!;
    expect(strFromU8(entries[listPath]!)).toMatch(/^<ofd:CustomTags xmlns:ofd="[^"]+"><ofd:CustomTag NameSpace="urn:foreign"><ofd:FileLoc>/u);
    expect(strFromU8(entries[documentPath]!)).toMatch(/<ofd:CustomTags>\/[^<]+<\/ofd:CustomTags>/u);
    entries[listPath] = strToU8(strFromU8(entries[listPath]!).replace("</ofd:CustomTags>", "<!-- foreign comment --></ofd:CustomTags>"));
    const source = openOFDSource(zipSync(entries));
    const edited = source.apply([{ type: "set-custom-data", documentPath, namespace: "urn:editor", value: "editor" }]);
    expect(edited.readCustomData(documentPath, "urn:foreign")).toBe("foreign<&data");
    expect(edited.readEntry(dataPath)).toEqual(entries[dataPath]);
    expect(strFromU8(edited.readEntry(listPath)!)).toContain("<!-- foreign comment -->");
    expect(edited.planSave().changedEntries).not.toContain(documentPath);
  });

  it("adds prefixed tags to a list that earlier versions wrote in the default namespace, without rewriting it", async () => {
    const initial = openOFDSource(await fixture()), documentPath = initial.objects[0]!.documentPath;
    const entries = unzipSync(initial.apply([{ type: "set-custom-data", documentPath, namespace: "urn:old", value: "old" }]).save());
    const listPath = Object.keys(entries).find(path => path.includes("Tags-"))!;
    const dataPath = strFromU8(entries[listPath]!).match(/<ofd:FileLoc>\/([^<]+)</u)![1]!;
    const earlier = `<CustomTags xmlns="http://www.ofdspec.org/2016"><CustomTag NameSpace="urn:old"><FileLoc>/${dataPath}</FileLoc></CustomTag></CustomTags>`;
    entries[listPath] = strToU8(earlier);
    const source = openOFDSource(zipSync(entries));
    expect(source.readCustomData(documentPath, "urn:old")).toBe("old");
    const edited = source.apply([{ type: "set-custom-data", documentPath, namespace: "urn:new", value: "new" }]);
    const list = strFromU8(edited.readEntry(listPath)!);
    expect(list.startsWith(earlier.slice(0, -"</CustomTags>".length))).toBe(true);
    expect(list).toContain('<ofd:CustomTag xmlns:ofd="http://www.ofdspec.org/2016" NameSpace="urn:new">');
    expect(openOFDSource(edited.save()).readCustomData(documentPath, "urn:new")).toBe("new");
  });

  it("allocates above resource IDs even when the declared document maximum is stale", async () => {
    const entries = unzipSync(await fixture());
    for (const [path, bytes] of Object.entries(entries)) {
      if (!path.endsWith(".xml")) continue;
      const text = strFromU8(bytes).replace(/(<ofd:MaxUnitID>)\d+(<\/ofd:MaxUnitID>)/u, "$11$2")
        .replace(/(<ofd:Font\b[^>]*\bID=")\d+("[^>]*>)/u, "$1900$2")
        .replace(/\bFont="\d+"/gu, 'Font="900"');
      entries[path] = strToU8(text);
    }
    const source = openOFDSource(zipSync(entries));
    expect(source.nextObjectId(source.objects[0]!.documentPath)).toBe(901);
  });

  it("enforces signed-container permissions for structural and metadata changes", async () => {
    const entries = unzipSync(await fixture());
    entries["OFD.xml"] = strToU8(strFromU8(entries["OFD.xml"]!).replace("</ofd:DocBody>",
      "<ofd:Signatures>Signs.xml</ofd:Signatures></ofd:DocBody>"));
    const source = openOFDSource(zipSync(entries));
    expect(() => source.apply([{ type: "set-custom-data", documentPath: source.objects[0]!.documentPath,
      namespace: "urn:editor", value: "blocked" }])).toThrow(/Signature/);
    expect(source.modified).toBe(false);
  });

  it("retains opaque text annotations by rejecting an unsafe drawing-template conversion", async () => {
    const entries = unzipSync(await fixture());
    const path = Object.keys(entries).find(path => path.includes("/Pages/") && path.endsWith(".xml"))!;
    entries[path] = strToU8(strFromU8(entries[path]!).replace("</ofd:TextCode>", "<!-- private annotation --></ofd:TextCode>"));
    const bytes = zipSync(entries), source = openOFDSource(bytes), object = source.objects[0]!;
    expect(() => source.apply([{ type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
      { id: object.id, templateKey: object.key, size: 4, boundary: object.boundary, codes: [{ text: "Changed", x: 0, y: 4 }] }
    ] }])).toThrow(/dedicated object adapter/);
    expect(source.save()).toEqual(bytes);
  });
});
