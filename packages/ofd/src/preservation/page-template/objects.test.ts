import { describe, expect, it } from "vitest";
import { openOFDSource } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";

const documentPath = "Doc/Document.xml";

describe("page template objects", () => {
  it("lists the drawings of every template page, nested ones included, and leaves page drawings out", () => {
    const source = openOFDSource(sourceFixture({
      [documentPath]: `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>20</o:MaxUnitID>`
        + `<o:TemplatePage ID="10" Name="水印" BaseLoc="Tpls/T10.xml"/><o:TemplatePage ID="11" BaseLoc="Tpls/T11.xml"/></o:CommonData>`
        + `<o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages></o:Document>`,
      "Doc/Tpls/T10.xml": `<o:Page xmlns:o="${namespace}" xmlns:e="urn:example"><o:Content><o:Layer ID="12"><o:PathObject ID="13" Boundary="0 0 5 5"/>`
        + `<o:PageBlock ID="14"><o:TextObject ID="15" Boundary="0 0 5 5" Font="1" Size="3"/></o:PageBlock><e:PathObject ID="99"/></o:Layer></o:Content></o:Page>`,
      "Doc/Tpls/T11.xml": `<o:Page xmlns:o="${namespace}"><o:Content><o:Layer ID="16"><o:ImageObject ID="17" Boundary="0 0 5 5" ResourceID="6"/></o:Layer></o:Content></o:Page>`
    }));
    expect(source.pageTemplateObjects(documentPath)).toEqual([
      { templateId: "10", templateName: "水印", templatePath: "Doc/Tpls/T10.xml", id: "13", kind: "PathObject" },
      { templateId: "10", templateName: "水印", templatePath: "Doc/Tpls/T10.xml", id: "15", kind: "TextObject" },
      { templateId: "11", templateName: undefined, templatePath: "Doc/Tpls/T11.xml", id: "17", kind: "ImageObject" }
    ]);
    // Page drawings stay in `objects`, template drawings only here.
    expect(source.objects.map(object => object.id)).not.toContain("13");
  });

  it("lists nothing for a document without template pages", () => {
    expect(openOFDSource(sourceFixture()).pageTemplateObjects(documentPath)).toEqual([]);
  });
});
