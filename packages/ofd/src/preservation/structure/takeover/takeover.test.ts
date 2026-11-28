import { strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { openOFDSource } from "../../index";

const ns = "http://www.ofdspec.org/2016";

/** @param pages - Content of each page. @returns A package of one Document with a public font and the given pages. */
function fixture(pages: readonly string[]): Uint8Array {
  return zipSync({
    "OFD.xml": strToU8(`<ofd:OFD xmlns:ofd="${ns}" Version="1.0"><ofd:DocBody><ofd:DocInfo><ofd:DocID>x</ofd:DocID></ofd:DocInfo><ofd:DocRoot>Doc_0/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>`),
    "Doc_0/Document.xml": strToU8(`<ofd:Document xmlns:ofd="${ns}"><ofd:CommonData><ofd:MaxUnitID>9</ofd:MaxUnitID><ofd:PageArea><ofd:PhysicalBox>0 0 210 297</ofd:PhysicalBox></ofd:PageArea><ofd:PublicRes>PublicRes.xml</ofd:PublicRes></ofd:CommonData><ofd:Pages>${
      pages.map((_page, index) => `<ofd:Page ID="${index + 1}" BaseLoc="Pages/Page_${index}/Content.xml"/>`).join("")}</ofd:Pages></ofd:Document>`),
    "Doc_0/PublicRes.xml": strToU8(`<ofd:Res xmlns:ofd="${ns}" BaseLoc="Res"><ofd:Fonts><ofd:Font ID="3" FontName="SimSun"/></ofd:Fonts></ofd:Res>`),
    ...Object.fromEntries(pages.map((content, index) => [`Doc_0/Pages/Page_${index}/Content.xml`, strToU8(`<ofd:Page xmlns:ofd="${ns}">${content}</ofd:Page>`)]))
  });
}

const anonymous = `<ofd:Content><ofd:Layer Type="Body" ID="4"><ofd:PathObject Boundary="0 0 10 10" Fill="true"><ofd:AbbreviatedData>M 0 0 L 10 0 L 10 10 C</ofd:AbbreviatedData></ofd:PathObject>`
  + `<ofd:TextObject Boundary="10 40 30 6" Font="3" Size="5"><ofd:TextCode X="0" Y="5">红色</ofd:TextCode></ofd:TextObject></ofd:Layer></ofd:Content>`;
const identified = `<ofd:Content><ofd:Layer Type="Body" ID="5"><ofd:PathObject ID="6" Boundary="0 0 10 10"><ofd:AbbreviatedData>M 0 0 L 1 1</ofd:AbbreviatedData></ofd:PathObject></ofd:Layer></ofd:Content>`;

describe("taking over foreign pages", () => {
  it("gives drawings without IDs new IDs above MaxUnitID and keeps every other part byte for byte", () => {
    const bytes = fixture([anonymous, identified]), source = openOFDSource(bytes);
    expect(source.objects.map(object => object.id)).toEqual(["6"]);
    const saved = source.apply([{ type: "identify-objects", documentPath: "Doc_0/Document.xml" }]).save(), reopened = openOFDSource(saved);
    expect(reopened.objects.map(object => [object.id, object.kind, object.editable])).toEqual([["10", "PathObject", true], ["11", "TextObject", true], ["6", "PathObject", true]]);
    expect(new TextDecoder().decode(reopened.readEntry("Doc_0/Document.xml"))).toContain("<ofd:MaxUnitID>11</ofd:MaxUnitID>");
    expect(reopened.nextObjectId("Doc_0/Document.xml")).toBe(12);
    const before = unzipSync(bytes), after = unzipSync(saved);
    for (const path of ["OFD.xml", "Doc_0/PublicRes.xml", "Doc_0/Pages/Page_1/Content.xml"]) expect(after[path]).toEqual(before[path]);
    // Only the new attributes differ on the rewritten page.
    expect(new TextDecoder().decode(after["Doc_0/Pages/Page_0/Content.xml"]).replace(/ ID="1[01]"/gu, "")).toBe(new TextDecoder().decode(before["Doc_0/Pages/Page_0/Content.xml"]));
    expect(() => reopened.apply([{ type: "identify-objects", documentPath: "Doc_0/Document.xml" }])).toThrow(/already has an ID/u);
  });

  it("starts the text of a blank page in its body layer, or in a new one", () => {
    for (const content of [`<ofd:Content><ofd:Layer ID="2" Type="Body"/></ofd:Content>`, ""]) {
      const source = openOFDSource(fixture([content])), pagePath = source.pages[0]!.path;
      const changed = source.apply([{ type: "insert-blank-text", pagePath, boundary: { x: 25.4, y: 25.4, width: 159.2, height: 246.2 }, fontId: "3", size: 4.23 }]);
      const reopened = openOFDSource(changed.save()), [object] = reopened.objects;
      expect(object).toMatchObject({ id: "10", kind: "TextObject", editable: true, boundary: { x: 25.4, y: 25.4 }, text: { codes: [{ text: "", x: 0, y: 4.23 }] } });
      const page = new TextDecoder().decode(reopened.readEntry(pagePath));
      expect(page).toContain(content ? '<ofd:Layer ID="2" Type="Body">' : '<ofd:Layer xmlns:ofd="http://www.ofdspec.org/2016" ID="11" Type="Body">');
    }
    const source = openOFDSource(fixture([""]));
    expect(() => source.apply([{ type: "insert-blank-text", pagePath: source.pages[0]!.path, boundary: { x: 0, y: 0, width: 10, height: 10 }, fontId: "8", size: 4 }])).toThrow(/Invalid blank text/u);
  });
});
