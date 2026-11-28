import { describe, expect, it } from "vitest";
import { openOFDSource } from "../source";
import { sourceFixture, namespace } from "../test-support/fixture";
import type { OFDReplaceTextObjectsChange, OFDTextObjectAction } from "./types";

/** Source with an unrelated bookmark that must survive edits. @returns Original source. */
function fixture() {
  return openOFDSource(sourceFixture({
    "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>20</MaxUnitID><PageArea><PhysicalBox>0 0 210 297</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages><Bookmarks><Bookmark Name="foreign"><Dest Type="Fit" PageID="1"/></Bookmark></Bookmarks></Document>`,
    "Doc/Res.xml": `<Res xmlns="${namespace}" BaseLoc="."><Fonts><Font ID="10" FontName="Logical"/></Fonts></Res>`,
    "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2"><TextObject ID="3" Boundary="0 0 50 20" Font="10" Size="4"><TextCode X="0" Y="4" DeltaX="4">AB</TextCode></TextObject></Layer></Content></Page>`
  }));
}

/** @param source - Fixture. @param actions - Click actions. @returns Replacement of the only text object. */
function change(source: ReturnType<typeof fixture>, actions?: readonly OFDTextObjectAction[]): OFDReplaceTextObjectsChange {
  const object = source.objects[0]!;
  return { type: "replace-text-objects", anchorKey: object.key, keys: [object.key],
    objects: [{ id: object.id, templateKey: object.key, boundary: object.boundary, size: 4, codes: object.text!.codes, ...(actions ? { actions } : {}) }] };
}

describe("text actions and bookmarks", () => {
  it("writes click actions first, keeps the object editable and replaces template actions", () => {
    const source = fixture(), linked = source.apply([change(source, [{ type: "uri", uri: "https://example.com/?a=1&b=\"2\"" }])]);
    const page = new TextDecoder().decode(linked.readEntry(source.objects[0]!.pagePath));
    expect(page).toContain('<Actions><Action Event="CLICK"><URI URI="https://example.com/?a=1&amp;b=&quot;2&quot;"/></Action></Actions><TextCode');
    expect(linked.objects[0]!.text!.editable).toBe(true);
    expect(linked.objects[0]!.text!.appearance).toBe(source.objects[0]!.text!.appearance);
    const jump = linked.apply([change(linked, [{ type: "goto-bookmark", bookmark: "intro" }])]);
    expect(new TextDecoder().decode(jump.readEntry(source.objects[0]!.pagePath))).toContain('<Goto><Bookmark Name="intro"/></Goto>');
    // A jump to the top of the first page is a standard XYZ destination and reads back as written.
    const top = jump.apply([change(jump, [{ type: "goto-page", pageId: "1", left: 0, top: 0 }])]);
    expect(new TextDecoder().decode(top.readEntry(source.objects[0]!.pagePath))).toContain('<Goto><Dest Type="XYZ" PageID="1" Left="0" Top="0"/></Goto>');
    expect(openOFDSource(top.save()).readTextActions(source.objects[0]!.key)).toEqual([{ type: "goto-page", pageId: "1", left: 0, top: 0 }]);
    expect(() => source.apply([change(source, [{ type: "goto-page", pageId: "x", left: 0, top: 0 }])])).toThrow();
    const plain = openOFDSource(jump.apply([change(jump)]).save());
    expect(new TextDecoder().decode(plain.readEntry(source.objects[0]!.pagePath))).not.toContain("Actions");
    expect(() => source.apply([change(source, [{ type: "uri", uri: "" }])])).toThrow();
  });

  it("keeps actions first when the same replacement inserts or replaces fill colour", () => {
    const source = fixture(), base = change(source, [{ type: "uri", uri: "https://a.example" }]);
    const coloured = source.apply([{ ...base, objects: [{ ...base.objects[0]!, style: { color: "#ff0000" } }] }]);
    const recoloured = coloured.apply([{ ...change(coloured, [{ type: "uri", uri: "https://b.example" }]), objects: [{ ...change(coloured, [{ type: "uri", uri: "https://b.example" }]).objects[0]!, style: { color: "#00ff00" } }] }]);
    expect(new TextDecoder().decode(recoloured.readEntry(source.objects[0]!.pagePath))).toMatch(/<TextObject[^>]*><Actions>.*b\.example.*<\/Actions><FillColor Value="0 255 0"\/><TextCode/u);
  });

  it("upserts and removes named bookmarks while keeping others and reopening", () => {
    const source = fixture();
    const added = openOFDSource(source.apply([{ type: "update-bookmarks", documentPath: "Doc/Document.xml", upsert: [{ name: "intro", pageId: "1", left: 10, top: 20 }], remove: [] }]).save());
    const document = () => new TextDecoder().decode(added.readEntry("Doc/Document.xml"));
    expect(document()).toContain('<Bookmark Name="foreign"><Dest Type="Fit" PageID="1"/></Bookmark><Bookmark Name="intro"><Dest Type="XYZ" PageID="1" Left="10" Top="20"/></Bookmark>');
    const moved = added.apply([{ type: "update-bookmarks", documentPath: "Doc/Document.xml", upsert: [{ name: "intro", pageId: "1", left: 5, top: 6 }], remove: ["foreign"] }]);
    expect(new TextDecoder().decode(moved.readEntry("Doc/Document.xml"))).toMatch(/<Bookmarks><Bookmark Name="intro"><Dest Type="XYZ" PageID="1" Left="5" Top="6"\/><\/Bookmark><\/Bookmarks>/u);
    expect(() => source.apply([{ type: "update-bookmarks", documentPath: "Doc/Document.xml", upsert: [{ name: "x", pageId: "99", left: 0, top: 0 }], remove: [] }])).toThrow();
    expect(source.modified).toBe(false);
  });

  it("retargets jumps to anchors kept out of the bookmark list without listing them", () => {
    const source = fixture(), key = source.objects[0]!.key, documentPath = "Doc/Document.xml";
    // An older save listed the generated anchor; the jump names it.
    const listed = source.apply([change(source, [{ type: "goto-bookmark", bookmark: "_qk_toc_1" }]),
      { type: "update-bookmarks", documentPath, upsert: [{ name: "_qk_toc_1", pageId: "1", left: 1, top: 2 }], remove: [] }]);
    const kept = listed.apply([{ type: "update-bookmarks", documentPath, upsert: [], remove: [], targets: [{ name: "_qk_toc_1", pageId: "1", left: 7, top: 8 }],
      links: [{ key, bookmark: "_qk_toc_1" }] }]);
    const document = new TextDecoder().decode(kept.readEntry(documentPath)), page = new TextDecoder().decode(kept.readEntry(source.objects[0]!.pagePath));
    expect(document).not.toContain("_qk_toc_1");
    expect(document).toContain('<Bookmark Name="foreign">');
    expect(page).toContain('<Dest Type="XYZ" PageID="1" Left="7" Top="8"/>');
    expect(page).not.toContain("_qk_toc_1");
  });

  it("writes link jumps as explicit destinations that follow their bookmark", () => {
    const source = fixture(), key = source.objects[0]!.key, documentPath = "Doc/Document.xml";
    const page = (value: ReturnType<typeof fixture>) => new TextDecoder().decode(value.readEntry(source.objects[0]!.pagePath));
    const linked = source.apply([change(source, [{ type: "goto-bookmark", bookmark: "intro" }]),
      { type: "update-bookmarks", documentPath, upsert: [{ name: "intro", pageId: "1", left: 10, top: 20 }], remove: [], links: [{ key, bookmark: "intro" }] }]);
    expect(page(linked)).toContain('<Goto><Dest Type="XYZ" PageID="1" Left="10" Top="20"/></Goto>');
    expect(page(linked)).not.toContain("<Bookmark");
    // The jump points at the bookmark's old destination, so it moves with it; the bookmark name stays with the caller.
    const moved = openOFDSource(linked.save()).apply([{ type: "update-bookmarks", documentPath, upsert: [{ name: "intro", pageId: "1", left: 5, top: 6 }], remove: [], links: [{ key, bookmark: "intro" }] }]);
    expect(page(moved)).toContain('<Goto><Dest Type="XYZ" PageID="1" Left="5" Top="6"/></Goto>');
    expect(moved.readTextActions(key)).toEqual([{ type: "goto-page", pageId: "1", left: 5, top: 6 }]);
    // A jump elsewhere is left alone, and an untouched bookmark supplies its own destination.
    const elsewhere = moved.apply([change(moved, [{ type: "goto-page", pageId: "1", left: 0, top: 0 }])]);
    expect(page(elsewhere.apply([{ type: "update-bookmarks", documentPath, upsert: [{ name: "intro", pageId: "1", left: 1, top: 2 }], remove: [], links: [{ key, bookmark: "intro" }] }])))
      .toContain('<Dest Type="XYZ" PageID="1" Left="0" Top="0"/>');
    const foreign = source.apply([change(source, [{ type: "goto-bookmark", bookmark: "foreign" }]),
      { type: "update-bookmarks", documentPath, upsert: [], remove: [], links: [{ key, bookmark: "foreign" }] }]);
    expect(page(foreign)).toContain('<Goto><Dest Type="Fit" PageID="1"/></Goto>');
    expect(() => source.apply([{ type: "update-bookmarks", documentPath, upsert: [], remove: [], links: [{ key: "missing", bookmark: "foreign" }] }])).toThrow();
  });

  it("reads destination coordinates that earlier versions wrote as child elements", () => {
    const documentPath = "Doc/Document.xml", source = openOFDSource(sourceFixture({
      [documentPath]: `<Document xmlns="${namespace}"><CommonData><MaxUnitID>20</MaxUnitID><PageArea><PhysicalBox>0 0 210 297</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages><Bookmarks><Bookmark Name="intro"><Dest Type="XYZ" PageID="1"><Left>10</Left><Top>20</Top></Dest></Bookmark></Bookmarks></Document>`,
      "Doc/Res.xml": `<Res xmlns="${namespace}" BaseLoc="."><Fonts><Font ID="10" FontName="Logical"/></Fonts></Res>`,
      "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2"><TextObject ID="3" Boundary="0 0 50 20" Font="10" Size="4"><Actions><Action Event="CLICK"><Goto><Dest Type="XYZ" PageID="1"><Left>10</Left><Top>20</Top></Dest></Goto></Action></Actions><TextCode X="0" Y="4" DeltaX="4">AB</TextCode></TextObject></Layer></Content></Page>`
    }));
    const key = source.objects[0]!.key;
    expect(source.readTextActions(key)).toEqual([{ type: "goto-page", pageId: "1", left: 10, top: 20 }]);
    const moved = source.apply([{ type: "update-bookmarks", documentPath, upsert: [{ name: "intro", pageId: "1", left: 5, top: 6 }], remove: [], links: [{ key, bookmark: "intro" }] }]);
    expect(moved.readTextActions(key)).toEqual([{ type: "goto-page", pageId: "1", left: 5, top: 6 }]);
  });

  it("reads click actions that earlier versions wrote after the text", () => {
    const source = openOFDSource(sourceFixture({
      "Doc/Res.xml": `<Res xmlns="${namespace}" BaseLoc="."><Fonts><Font ID="10" FontName="Logical"/></Fonts></Res>`,
      "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2"><TextObject ID="3" Boundary="0 0 50 20" Font="10" Size="4"><TextCode X="0" Y="4" DeltaX="4">AB</TextCode><Actions><Action Event="CLICK"><URI URI="https://a.example"/></Action></Actions></TextObject></Layer></Content></Page>`
    }));
    expect(source.readTextActions(source.objects[0]!.key)).toEqual([{ type: "uri", uri: "https://a.example" }]);
  });

  it("writes jumps to a removed bookmark as the destination it had, so nothing points at a missing name", () => {
    const documentPath = "Doc/Document.xml", source = openOFDSource(sourceFixture({
      [documentPath]: `<Document xmlns="${namespace}"><CommonData><MaxUnitID>20</MaxUnitID><PageArea><PhysicalBox>0 0 210 297</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages><Outlines><OutlineElem Title="开头"><Actions><Action Event="CLICK"><Goto><Bookmark Name="intro"/></Goto></Action></Actions></OutlineElem></Outlines><Actions><Action Event="DO"><Goto><Bookmark Name="intro"/></Goto></Action></Actions><Bookmarks><Bookmark Name="intro"><Dest Type="XYZ" PageID="1" Left="10" Top="20"/></Bookmark><Bookmark Name="kept"><Dest Type="Fit" PageID="1"/></Bookmark></Bookmarks></Document>`,
      "Doc/Res.xml": `<Res xmlns="${namespace}" BaseLoc="."><Fonts><Font ID="10" FontName="Logical"/></Fonts></Res>`,
      "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2"><TextObject ID="3" Boundary="0 0 50 20" Font="10" Size="4"><Actions><Action Event="CLICK"><Goto><Bookmark Name="intro"/></Goto></Action><Action Event="CLICK"><Goto><Bookmark Name="kept"/></Goto></Action></Actions><TextCode X="0" Y="4" DeltaX="4">AB</TextCode></TextObject></Layer></Content></Page>`
    }));
    const removed = source.apply([{ type: "update-bookmarks", documentPath, upsert: [], remove: ["intro"] }]);
    const document = new TextDecoder().decode(removed.readEntry(documentPath)), page = new TextDecoder().decode(removed.readEntry("Doc/Pages/P1.xml"));
    expect(document).not.toContain('Name="intro"');
    expect(document.match(/<Goto><Dest Type="XYZ" PageID="1" Left="10" Top="20"\/><\/Goto>/gu)).toHaveLength(2);
    expect(page).toContain('<Goto><Dest Type="XYZ" PageID="1" Left="10" Top="20"/></Goto>');
    // Jumps to bookmarks that stay are untouched.
    expect(page).toContain('<Goto><Bookmark Name="kept"/></Goto>');
  });
});
