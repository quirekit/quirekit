import { describe, expect, it } from "vitest";
import { createOFDArchive } from "../../package/archive";
import { openOFDSource } from "../index";

const ns = "http://www.ofdspec.org/2016";
const documentPath = "Doc/Document.xml";
const boxValues = {
  PhysicalBox: "0 0 100 80",
  ApplicationBox: "1 2 90 70",
  ContentBox: "3 4 60 50",
  BleedBox: "-2 -2 104 84"
};

/** @param values - The boxes declared by one area. @returns Their OFD XML. */
function boxes(values: Partial<typeof boxValues>): string {
  return Object.entries(values).map(([name, value]) => `<${name}>${value}</${name}>`).join("");
}

/** @param values - The boxes declared by the page or template. @returns Its Area XML. */
function area(values: Partial<typeof boxValues> = boxValues): string {
  return `<Area>${boxes(values)}</Area>`;
}

/**
 * @param pages - XML within each physical page.
 * @param defaultBoxes - Boxes in the default PageArea, or empty when it is missing.
 * @param template - XML within the optional registered template.
 * @returns Results from the public archive preflight of the resulting ZIP.
 */
function fixture(pages: readonly string[], defaultBoxes = boxes(boxValues), template?: string) {
  const entries = new Map<string, string>();
  const pageList = pages.map((page, index) => {
    const filename = `Page-${index + 1}.xml`;
    entries.set(`Doc/${filename}`, `<Page xmlns="${ns}">${page}</Page>`);
    return `<Page ID="${index + 1}" BaseLoc="${filename}"/>`;
  }).join("");
  const defaultArea = defaultBoxes ? `<PageArea>${defaultBoxes}</PageArea>` : "";
  const declaration = template === undefined ? "" : '<TemplatePage ID="10" BaseLoc="Template.xml"/>';
  if (template !== undefined) entries.set("Doc/Template.xml", `<Page xmlns="${ns}">${template}</Page>`);
  entries.set("OFD.xml", `<OFD xmlns="${ns}" DocType="OFD" Version="1.0"><DocBody><DocInfo><DocID>x</DocID></DocInfo><DocRoot>${documentPath}</DocRoot></DocBody></OFD>`);
  entries.set(documentPath, `<Document xmlns="${ns}"><CommonData><MaxUnitID>20</MaxUnitID>${defaultArea}${declaration}</CommonData><Pages>${pageList}</Pages></Document>`);
  return new Map(openOFDSource(createOFDArchive(entries)).inspectArchive().items.map(item => [item.id, item]));
}

describe("OFD archive page areas", () => {
  it.each([
    ["PhysicalBox", "1 0 100 80"],
    ["PhysicalBox", "0 0 100.04 80"],
    ["ApplicationBox", "1 3 90 70"],
    ["ContentBox", "4 4 60 50"],
    ["BleedBox", "-2 -3 104 84"]
  ] as const)("counts a changed %s (%s) as a distinct setting", (name, value) => {
    const changed = area({ ...boxValues, [name]: value });
    const check = fixture(["", changed, changed]);
    expect(check.get("default-page-area")).toMatchObject({ clause: "6.2.3 a", level: "required", status: "fail",
      locations: [expect.stringContaining(documentPath)] });
    expect(check.get("page-area-omitted")).toMatchObject({ status: "pass", locations: [] });
  });

  it("admits a document default tied for the most used setting", () => {
    const other = area({ ...boxValues, PhysicalBox: "0 0 200 80" });
    const check = fixture([other, ""]);
    expect(check.get("default-page-area")).toMatchObject({ status: "pass", locations: [] });
  });

  it("counts the whole area inherited from a template without adding document boxes", () => {
    const template = area({ PhysicalBox: boxValues.PhysicalBox });
    const check = fixture(["", '<Template TemplateID="10"/>', '<Template TemplateID="10"/>'], boxes(boxValues), template);
    expect(check.get("default-page-area")?.status).toBe("fail");
    expect(check.get("page-area-omitted")?.status).toBe("pass");
  });

  it("marks matching explicit areas redundant only when inheritance preserves the complete setting", () => {
    const differentTemplate = area({ ...boxValues, ContentBox: "3 5 60 50" });
    const check = fixture([area(), `<Template TemplateID="10"/>${area()}`], boxes(boxValues), differentTemplate);
    expect(check.get("default-page-area")?.status).toBe("pass");
    expect(check.get("page-area-omitted")).toMatchObject({ clause: "6.2.3 b", level: "recommended", status: "fail",
      locations: [expect.stringContaining("Doc/Page-1.xml")] });
  });

  it("compares numeric values and the specified default bleed area", () => {
    const explicit = area({ PhysicalBox: "+0 -0 100.0 8e1", BleedBox: "0 0 100 80" });
    const check = fixture([explicit], boxes({ PhysicalBox: "0 0 100 80" }));
    expect(check.get("default-page-area")?.status).toBe("pass");
    expect(check.get("page-area-omitted")?.status).toBe("fail");
  });

  it("reports unknown defaults when the settings cannot be reconstructed", () => {
    const unavailable = '<Template TemplateID="20"/>';
    const missingTemplate = fixture(["", unavailable]);
    expect(missingTemplate.get("default-page-area")).toMatchObject({ status: "unverified",
      locations: [expect.stringContaining("Doc/Page-2.xml")] });
    const invalidBox = fixture([area({ ...boxValues, ApplicationBox: "broken" })]);
    expect(invalidBox.get("default-page-area")?.status).toBe("unverified");
    expect(invalidBox.get("page-area-omitted")?.status).toBe("unverified");
    const noDefault = fixture([area()], "");
    expect(noDefault.get("default-page-area")).toMatchObject({ status: "unverified",
      locations: [expect.stringContaining(documentPath)] });
  });

  it("retains the explicit area if its alternate template inheritance cannot be checked", () => {
    const check = fixture([`<Template TemplateID="20"/>${area()}`]);
    expect(check.get("default-page-area")?.status).toBe("pass");
    expect(check.get("page-area-omitted")).toMatchObject({ status: "unverified",
      locations: [expect.stringContaining("Doc/Page-1.xml")] });
  });

  it("reports repeated layer IDs as uncertain name evidence", () => {
    const check = fixture(['<Content><Layer ID="7"/><Layer ID="7"/></Content>']);
    expect(check.get("layer-names")).toMatchObject({ clause: "6.2.3 d", status: "unverified",
      detail: expect.stringContaining("重复的图层 ID"), locations: [expect.stringContaining("Doc/Page-1.xml")] });
  });
});
