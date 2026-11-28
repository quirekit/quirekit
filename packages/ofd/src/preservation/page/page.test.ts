import { describe, expect, it } from "vitest";
import { strFromU8 } from "fflate";
import { openOFDSource } from "../source";
import { ofdContentBoxNamespace } from "./content-box";
import { namespace, sourceFixture } from "../test-support/fixture";

/** Produces inherited geometry and opaque page children. @param area - Native page override. @returns Independent source bytes. */
function fixture(area = ""): Uint8Array {
  return sourceFixture({
    "Doc/Document.xml": `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>6</o:MaxUnitID><o:PageArea><o:PhysicalBox>0 0 210 297</o:PhysicalBox><o:ContentBox>20 20 170 257</o:ContentBox></o:PageArea></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages></o:Document>`,
    "Doc/Pages/P1.xml": `<p:Page xmlns:p="${namespace}" xmlns:e="urn:private"><!-- keep -->${area}<p:Content><p:Layer ID="2"><e:Data value="opaque"/></p:Layer></p:Content></p:Page>`
  });
}

describe("native physical and body page areas", () => {
  it("reads inherited rectangles and adds a per-page override, recording the content box outside the page", () => {
    const source = openOFDSource(fixture()), pagePath = source.pages[0]!.path;
    expect(source.getPageArea(pagePath)?.contentBox).toEqual({ x: 20, y: 20, width: 170, height: 257 });
    const edited = source.apply([{ type: "set-page-area", pagePath,
      physicalBox: { x: 0, y: 0, width: 180, height: 250 }, contentBox: { x: 10, y: 12, width: 160, height: 225 } }]);
    expect(edited.planSave().changedEntries).toContain(pagePath);
    const xml = strFromU8(edited.readEntry(pagePath)!);
    expect(xml).toContain('<!-- keep -->');
    expect(xml).toContain('<e:Data value="opaque"/>');
    // Readers such as WPS draw only inside ContentBox, so the page keeps none.
    expect(xml).not.toContain("ContentBox");
    const reopened = openOFDSource(edited.save());
    expect(reopened.getPageArea(pagePath)).toEqual({ physicalBox: { x: 0, y: 0, width: 180, height: 250 }, contentBox: { x: 10, y: 12, width: 160, height: 225 } });
    expect(JSON.parse(reopened.readCustomData(source.pages[0]!.documentPath, ofdContentBoxNamespace)!)).toEqual({ version: 1, pages: { [source.pages[0]!.id]: [10, 12, 160, 225] } });
  });

  it("merges content boxes of several pages in one transaction, passes them to inserted pages and ignores a damaged record", () => {
    const source = openOFDSource(fixture()), page = source.pages[0]!, physicalBox = { x: 0, y: 0, width: 210, height: 297 };
    const edited = source.apply([{ type: "set-page-area", pagePath: page.path, physicalBox, contentBox: { x: 10, y: 10, width: 190, height: 277 } },
      { type: "insert-page", afterPagePath: page.path, id: "900" }]);
    const inserted = edited.pages.find(item => item.id === "900")!;
    expect(edited.getPageArea(inserted.path)?.contentBox).toEqual({ x: 10, y: 10, width: 190, height: 277 });
    const both = edited.apply([{ type: "set-page-area", pagePath: inserted.path, physicalBox, contentBox: { x: 15, y: 10, width: 180, height: 277 } }]);
    expect(both.getPageArea(page.path)?.contentBox).toEqual({ x: 10, y: 10, width: 190, height: 277 });
    expect(both.getPageArea(inserted.path)?.contentBox).toEqual({ x: 15, y: 10, width: 180, height: 277 });
    const damaged = both.apply([{ type: "set-custom-data", documentPath: page.documentPath, namespace: ofdContentBoxNamespace, value: "{" }]);
    expect(damaged.getPageArea(page.path)?.contentBox).toBeUndefined();
  });

  it("retains box lexemes and opaque area data on unchanged assignments", () => {
    const bytes = fixture('<p:Area e:note="private"><p:PhysicalBox> 0.00 0 210.0 297 </p:PhysicalBox><p:ApplicationBox>1 1 208 295</p:ApplicationBox><!-- area comment --><p:ContentBox>20 20.0 170 257</p:ContentBox><e:Data/></p:Area>');
    const source = openOFDSource(bytes), pagePath = source.pages[0]!.path, area = source.getPageArea(pagePath)!;
    const unchanged = source.apply([{ type: "set-page-area", pagePath, physicalBox: area.physicalBox, contentBox: area.contentBox! }]);
    expect(unchanged).toBe(source);
    expect(unchanged.save()).toEqual(bytes);
    const edited = source.apply([{ type: "set-page-area", pagePath, physicalBox: area.physicalBox, contentBox: { ...area.contentBox!, x: 25, width: 165 } }]);
    const xml = strFromU8(edited.readEntry(pagePath)!);
    expect(xml).toContain(' 0.00 0 210.0 297 ');
    expect(xml).toContain('<p:ApplicationBox>1 1 208 295</p:ApplicationBox><!-- area comment --><e:Data/>');
    expect(edited.getPageArea(pagePath)?.contentBox).toEqual({ x: 25, y: 20, width: 165, height: 257 });
  });

  it("rejects duplicate geometry, out-of-paper bodies and signed modifications atomically", () => {
    const source = openOFDSource(fixture()), pagePath = source.pages[0]!.path;
    const change = { type: "set-page-area" as const, pagePath, physicalBox: { x: 0, y: 0, width: 210, height: 297 }, contentBox: { x: 10, y: 10, width: 190, height: 277 } };
    expect(() => source.apply([change, change])).toThrow(/Duplicate/);
    expect(() => source.apply([{ ...change, contentBox: { ...change.contentBox, width: 300 } }])).toThrow(/fit/);
    const signed = openOFDSource(sourceFixture({
      "OFD.xml": `<o:OFD xmlns:o="${namespace}" Version="1.0" DocType="OFD"><o:DocBody><o:DocRoot>/Doc/Document.xml</o:DocRoot><o:Signatures>Signs.xml</o:Signatures></o:DocBody></o:OFD>`
    }));
    expect(() => signed.apply([change])).toThrow(/Signature/);
    expect(source.modified).toBe(false);
    expect(signed.modified).toBe(false);
  });
});

it("inherits a complete template area and does not mix optional document boxes into page overrides", () => {
  const source = openOFDSource(sourceFixture({
    "Doc/Document.xml": `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>7</o:MaxUnitID><o:PageArea><o:PhysicalBox>0 0 210 297</o:PhysicalBox><o:ContentBox>20 20 170 257</o:ContentBox></o:PageArea><o:TemplatePage ID="7" BaseLoc="Template.xml"/></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages></o:Document>`,
    "Doc/Pages/P1.xml": `<p:Page xmlns:p="${namespace}"><p:Template TemplateID="7"/></p:Page>`,
    "Doc/Template.xml": `<p:Page xmlns:p="${namespace}"><p:Area><p:PhysicalBox>0 0 180 250</p:PhysicalBox></p:Area></p:Page>`
  }));
  const pagePath = source.pages[0]!.path;
  expect(source.getPageArea(pagePath)).toEqual({ physicalBox: { x: 0, y: 0, width: 180, height: 250 } });
  const edited = source.apply([{ type: "set-page-area", pagePath, physicalBox: { x: 0, y: 0, width: 190, height: 260 },
    contentBox: { x: 10, y: 10, width: 170, height: 240 } }]);
  const xml = strFromU8(edited.readEntry(pagePath)!);
  expect(xml.indexOf("<p:Template ")).toBeLessThan(xml.indexOf("<p:Area>"));
  const explicit = openOFDSource(fixture('<p:Area><p:PhysicalBox>0 0 100 150</p:PhysicalBox></p:Area>'));
  expect(explicit.getPageArea(pagePath)).toEqual({ physicalBox: { x: 0, y: 0, width: 100, height: 150 } });
});
