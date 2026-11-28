import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { openOFDSource } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";

/** @param tail - XML after Pages. @returns Source bytes with two pages. */
function fixture(tail = ""): Uint8Array {
  return sourceFixture({ "Doc/Document.xml": `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>20</o:MaxUnitID></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/><o:Page ID="9" BaseLoc="Pages/P2.xml"/></o:Pages>${tail}</o:Document>`,
    "Doc/Pages/P2.xml": `<Page xmlns="${namespace}"><Content><Layer ID="10"/></Content></Page>` });
}
/** @param bytes - Package. @returns Document.xml text. */
const documentXml = (bytes: Uint8Array) => strFromU8(unzipSync(bytes)["Doc/Document.xml"]!);
const tree = [{ title: "第一章 & 总则", destination: { pageId: "1", left: 25, top: 30 }, children: [{ title: "1.1 范围", destination: { pageId: "9", left: 25, top: 40 } }] },
  { title: "第二章", destination: { pageId: "9", left: 25, top: 120 } }];

describe("writing native outlines", () => {
  it("writes the tree after Pages with click jumps to XYZ destinations, and reads it back", () => {
    const source = openOFDSource(fixture('<o:Bookmarks><o:Bookmark Name="b"><o:Dest Type="XYZ" PageID="1" Left="0" Top="0"/></o:Bookmark></o:Bookmarks>'));
    const changed = source.apply([{ type: "set-outlines", documentPath: "Doc/Document.xml", outlines: tree }]);
    expect(changed.readOutlines("Doc/Document.xml").map(item => [item.title, item.destination?.pageId, item.destination?.top, item.children.map(child => child.title)]))
      .toEqual([["第一章 & 总则", "1", 30, ["1.1 范围"]], ["第二章", "9", 120, []]]);
    const xml = documentXml(changed.save());
    expect(xml.indexOf("<o:Outlines>")).toBeGreaterThan(xml.indexOf("</o:Pages>"));
    expect(xml.indexOf("<o:Outlines>")).toBeLessThan(xml.indexOf("<o:Bookmarks>"));
    expect(xml).toContain('<o:OutlineElem Title="第一章 &amp; 总则" Count="1"><o:Actions><o:Action Event="CLICK"><o:Goto><o:Dest Type="XYZ" PageID="1" Left="25" Top="30"/>');
    expect(xml).toContain('<o:Bookmark Name="b">');
  });

  it("replaces an existing tree, keeps the rest of the Document byte for byte, and removes the tree when it is empty", () => {
    const source = openOFDSource(fixture('<o:Outlines><o:OutlineElem Title="旧"/></o:Outlines>'));
    const before = documentXml(source.save());
    const replaced = source.apply([{ type: "set-outlines", documentPath: "Doc/Document.xml", outlines: [tree[1]!] }]);
    const after = documentXml(replaced.save());
    expect(after.replace(/<o:Outlines>.*<\/o:Outlines>/u, "")).toBe(before.replace(/<o:Outlines>.*<\/o:Outlines>/u, ""));
    expect(replaced.readOutlines("Doc/Document.xml").map(item => item.title)).toEqual(["第二章"]);
    const removed = replaced.apply([{ type: "set-outlines", documentPath: "Doc/Document.xml", outlines: [] }]);
    expect(documentXml(removed.save())).not.toContain("Outlines");
    expect(removed.readOutlines("Doc/Document.xml")).toEqual([]);
  });

  it("refuses targets outside the Document and titles with control characters", () => {
    const source = openOFDSource(fixture());
    expect(() => source.apply([{ type: "set-outlines", documentPath: "Doc/Document.xml", outlines: [{ title: "x", destination: { pageId: "404", left: 0, top: 0 } }] }])).toThrow();
    expect(() => source.apply([{ type: "set-outlines", documentPath: "Doc/Document.xml", outlines: [{ title: "a\u0001b" }] }])).toThrow();
  });
});
