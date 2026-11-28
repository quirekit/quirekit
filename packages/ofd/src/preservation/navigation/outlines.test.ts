import { describe, expect, it } from "vitest";
import { openOFDSource } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";

/** @param content - Outline XML. @param bookmarks - Optional document bookmarks. @returns Source bytes with two pages and no private semantics. */
function fixture(content: string, bookmarks = ""): Uint8Array {
  return sourceFixture({ "Doc/Document.xml": `<o:Document xmlns:o="${namespace}" xmlns:foreign="urn:foreign"><o:CommonData><o:MaxUnitID>20</o:MaxUnitID></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/><o:Page ID="9" BaseLoc="Pages/P2.xml"/></o:Pages><o:Outlines>${content}</o:Outlines>${bookmarks}</o:Document>`,
    "Doc/Pages/P2.xml": `<Page xmlns="${namespace}"><Content><Layer ID="10"/></Content></Page>` });
}
/** @param destination - Goto contents. @returns Outline click action XML. */
function action(destination: string): string { return `<o:Actions><o:Action Event="CLICK"><o:Goto>${destination}</o:Goto></o:Action></o:Actions>`; }

describe("native source outlines", () => {
  it("reads the actual tree, resolves page coordinates and caches immutable results without changing bytes", () => {
    const bytes = fixture(`<o:OutlineElem Title="文字 &amp; 格式" Count="0" Expanded="0">${action('<o:Dest Type="XYZ" PageID="9" Left="12" Top="24" Zoom="0"/>')}<o:OutlineElem Title="子项">${action('<o:Dest Type="Fit" PageID="1"/>')}</o:OutlineElem></o:OutlineElem><foreign:OutlineElem Title="not OFD"/>`);
    const source = openOFDSource(bytes), outlines = source.readOutlines("Doc/Document.xml");
    expect(outlines).toEqual([{ title: "文字 & 格式", expanded: false, destination: { type: "XYZ", pageId: "9", pagePath: "Doc/Pages/P2.xml", left: 12, top: 24, zoom: 0 },
      children: [{ title: "子项", expanded: true, destination: { type: "Fit", pageId: "1", pagePath: "Doc/Pages/P1.xml", left: 0, top: 0 }, children: [] }] }]);
    expect(source.readOutlines("Doc/Document.xml")).toBe(outlines);
    expect(Object.isFrozen(outlines)).toBe(true);
    expect(Object.isFrozen(outlines[0]!.destination)).toBe(true);
    expect(Object.isFrozen(outlines[0]!.children)).toBe(true);
    expect(source.modified).toBe(false);
    expect(source.save()).toEqual(bytes);
  });

  it("resolves named bookmarks, all destination types, and legacy child coordinates", () => {
    const source = openOFDSource(fixture([
      '<o:Dest Type="FitH" PageID="9" Top="23"/>', '<o:Dest Type="FitV" PageID="1" Left="8"/>',
      '<o:Dest Type="FitR" PageID="9" Left="2" Top="3" Right="102" Bottom="53"/>', '<o:Bookmark Name="intro"/>'
    ].map((dest, index) => `<o:OutlineElem Title="${index}">${action(dest)}</o:OutlineElem>`).join(""),
    '<o:Bookmarks><o:Bookmark Name="intro"><o:Dest Type="XYZ" PageID="9"><o:Left>14</o:Left><o:Top>36</o:Top><o:Zoom>1.5</o:Zoom></o:Dest></o:Bookmark></o:Bookmarks>'));
    expect(source.readOutlines("Doc/Document.xml").map(item => item.destination)).toEqual([
      { type: "FitH", pageId: "9", pagePath: "Doc/Pages/P2.xml", left: 0, top: 23 },
      { type: "FitV", pageId: "1", pagePath: "Doc/Pages/P1.xml", left: 8, top: 0 },
      { type: "FitR", pageId: "9", pagePath: "Doc/Pages/P2.xml", left: 2, top: 3, right: 102, bottom: 53 },
      { type: "XYZ", pageId: "9", pagePath: "Doc/Pages/P2.xml", left: 14, top: 36, zoom: 1.5 }
    ]);
    const changed = source.apply([{ type: "update-bookmarks", documentPath: "Doc/Document.xml", upsert: [{ name: "intro", pageId: "1", left: 5, top: 6 }], remove: [] }]);
    expect(changed.readOutlines("Doc/Document.xml")[3]!.destination).toMatchObject({ pageId: "1", left: 5, top: 6 });
    expect(source.readOutlines("Doc/Document.xml")[3]!.destination).toMatchObject({ pageId: "9", left: 14, top: 36 });
  });

  it("keeps unavailable entries and their children without guessing a first-page destination", () => {
    const source = openOFDSource(fixture([
      '<o:OutlineElem Title="group"><o:OutlineElem Title="child"/></o:OutlineElem>',
      `<o:OutlineElem Title="page">${action('<o:Dest Type="XYZ" PageID="999"/>')}</o:OutlineElem>`,
      `<o:OutlineElem Title="invalid">${action('<o:Dest Type="XYZ" PageID="1" Top="NaN"/>')}</o:OutlineElem>`,
      `<o:OutlineElem Title="rect">${action('<o:Dest Type="FitR" PageID="1"/>')}</o:OutlineElem>`,
      `<o:OutlineElem Title="bookmark">${action('<o:Bookmark Name="duplicate"/>')}</o:OutlineElem>`,
      '<o:OutlineElem Title="external"><o:Actions><o:Action Event="CLICK"><o:URI URI="https://example.com/"/></o:Action></o:Actions></o:OutlineElem>',
      `<o:OutlineElem Title="zoom">${action('<o:Dest Type="XYZ" PageID="1" Zoom="-1"/>')}</o:OutlineElem>`
    ].join(""), '<o:Bookmarks><o:Bookmark Name="duplicate"><o:Dest Type="Fit" PageID="1"/></o:Bookmark><o:Bookmark Name="duplicate"><o:Dest Type="Fit" PageID="9"/></o:Bookmark></o:Bookmarks>'));
    const outlines = source.readOutlines("Doc/Document.xml");
    expect(outlines.map(item => item.unavailable)).toEqual(["no-target", "invalid-target", "invalid-target", "invalid-target", "invalid-target", "unsupported-action", "invalid-target"]);
    expect(outlines.every(item => item.destination === undefined)).toBe(true);
    expect(outlines[0]!.children[0]!.title).toBe("child");
    expect(source.readOutlines("missing.xml")).toEqual([]);
  });

  it("resolves page IDs only inside the owning document and ignores another namespace", () => {
    const source = openOFDSource(sourceFixture({
      "OFD.xml": `<OFD xmlns="${namespace}" Version="1.0" DocType="OFD"><DocBody><DocRoot>Doc/Document.xml</DocRoot></DocBody><DocBody><DocRoot>Other/Document.xml</DocRoot></DocBody></OFD>`,
      "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>6</MaxUnitID></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages><Outlines><OutlineElem Title="local"><Actions><Action Event="CLICK"><Goto><Dest Type="Fit" PageID="1"/></Goto></Action></Actions></OutlineElem></Outlines></Document>`,
      "Other/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>6</MaxUnitID></CommonData><Pages><Page ID="1" BaseLoc="Page.xml"/></Pages><Outlines><OutlineElem Title="other"><Actions><Action Event="CLICK"><Goto><Dest Type="Fit" PageID="1"/></Goto></Action></Actions></OutlineElem></Outlines></Document>`,
      "Other/Page.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2"/></Content></Page>`
    }));
    expect(source.readOutlines("Doc/Document.xml")[0]!.destination?.pagePath).toBe("Doc/Pages/P1.xml");
    expect(source.readOutlines("Other/Document.xml")[0]!.destination?.pagePath).toBe("Other/Page.xml");
  });
});
