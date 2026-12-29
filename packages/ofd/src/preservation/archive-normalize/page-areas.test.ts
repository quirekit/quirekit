import { describe, expect, it } from "vitest";
import { loadCachedStandardSchemas } from "../../conformance/node/cache";
import { inspectOFDConformance } from "../../conformance/package/inspect";
import { referenceEntries, zipEntries } from "../../conformance/test-support/reference";
import { readSourceArchive, writeSourceArchive } from "../archive";
import { openOFDSource } from "../source";
import { normalizeOFDArchiveStructure } from "./normalize";

const ns = 'xmlns:ofd="http://www.ofdspec.org/2016"';
const documentPath = "Doc/Document.xml";
const pagePaths = Array.from({ length: 7 }, (_, index) => `Doc/Page-${index + 1}.xml`);
const oldArea = "<ofd:PhysicalBox>20 10 100 120</ofd:PhysicalBox><ofd:ApplicationBox>21 11 98 118</ofd:ApplicationBox>"
  + "<ofd:ContentBox>22 12 96 116</ofd:ContentBox><ofd:BleedBox>19 9 102 122</ofd:BleedBox>";
const modalArea = "<ofd:PhysicalBox>-5 7 100 120</ofd:PhysicalBox><ofd:ApplicationBox>-4 8 98 118</ofd:ApplicationBox>"
  + "<ofd:ContentBox>-2 10 94 114</ofd:ContentBox>";
const templateArea = oldArea.replace("21 11 98 118", "24 11 92 118");
const templateRef = '<ofd:Template TemplateID="21"/>';
const resourceRef = "<ofd:PageRes>PageRes.xml</ofd:PageRes>";
const image = '<ofd:Content><ofd:Layer ID="32" Type="Background">'
  + '<ofd:ImageObject ID="33" Boundary="0 0 10 10" ResourceID="31"/></ofd:Layer></ofd:Content>';
const schemas = loadCachedStandardSchemas();

/** @param boxes - Native box declarations. @returns A physical page or template's Area. */
function area(boxes: string): string {
  return `<ofd:Area>${boxes}</ofd:Area>`;
}

/**
 * @param pages - Inner XML of the document's physical pages.
 * @returns Standalone native OFD bytes with linked template and page resources.
 */
function fixture(pages: readonly string[]): Uint8Array {
  const entries: Record<string, string | Uint8Array> = {
    "OFD.xml": `<ofd:OFD ${ns} Version="1.0" DocType="OFD"><ofd:DocBody><ofd:DocInfo>`
      + "<ofd:DocID>0123456789abcdef0123456789abcdef</ofd:DocID></ofd:DocInfo>"
      + `<ofd:DocRoot>${documentPath}</ofd:DocRoot></ofd:DocBody></ofd:OFD>`,
    [documentPath]: `<ofd:Document ${ns}><ofd:CommonData><ofd:MaxUnitID>33</ofd:MaxUnitID><ofd:PageArea>${oldArea}</ofd:PageArea>`
      + '<ofd:TemplatePage ID="20" BaseLoc="Blank.xml"/><ofd:TemplatePage ID="21" BaseLoc="Different.xml"/>'
      + '<ofd:TemplatePage ID="22" BaseLoc="Modal.xml"/></ofd:CommonData>'
      + `<ofd:Pages>${pages.map((_, index) => `<ofd:Page ID="${index + 1}" BaseLoc="Page-${index + 1}.xml"/>`).join("")}</ofd:Pages></ofd:Document>`,
    "Doc/Blank.xml": `<ofd:Page ${ns}/>`,
    "Doc/Different.xml": `<ofd:Page ${ns}>${area(templateArea)}</ofd:Page>`,
    "Doc/Modal.xml": `<ofd:Page ${ns}>${area(modalArea)}</ofd:Page>`,
    "Doc/PageRes.xml": `<ofd:Res ${ns} BaseLoc="Assets"><ofd:MultiMedias><ofd:MultiMedia ID="31" Type="Image" Format="PNG">`
      + "<ofd:MediaFile>picture.png</ofd:MediaFile></ofd:MultiMedia></ofd:MultiMedias></ofd:Res>",
    "Doc/Assets/picture.png": referenceEntries()["Doc_0/Res/image.png"]!
  };
  pages.forEach((body, index) => {
    entries[pagePaths[index]!] = body ? `<ofd:Page ${ns}>${body}</ofd:Page>` : `<ofd:Page ${ns}/>`;
  });
  return zipEntries(entries);
}

/** @param entries - Package entries. @param path - Member path. @returns The member text. */
function text(entries: ReadonlyMap<string, Uint8Array>, path: string): string {
  return new TextDecoder().decode(entries.get(path));
}

/** @returns Source with a modal area, two document-inheriting pages and an overriding template. */
function mixedPages(): Uint8Array {
  return fixture([
    "",
    '<ofd:Template TemplateID="20"/>' + resourceRef + image,
    area(modalArea),
    area(modalArea + "<ofd:BleedBox>-5 7 100 120</ofd:BleedBox>"),
    templateRef + area(modalArea),
    templateRef,
    '<ofd:Template TemplateID="22"/>'
  ]);
}

describe("OFD-A page-area normalization", () => {
  it("orders template and page resources ahead of the retained Area without sorting template IDs", () => {
    const refs = templateRef + '<ofd:Template TemplateID="20"/>';
    const body = area(modalArea) + templateRef + resourceRef + '<ofd:Template TemplateID="20"/>' + image;
    const input = fixture([body, area(modalArea) + refs]);
    const result = normalizeOFDArchiveStructure(input);
    expect(result.blockers).toEqual([]);
    expect(text(result.entries, pagePaths[0]!)).toContain(refs + resourceRef + area(modalArea) + image);
    expect(text(result.entries, pagePaths[1]!)).toContain(refs + area(modalArea));
  });

  it("removes only redundant producer crop boxes before computing document, template and page inheritance", () => {
    const boxes = modalArea.replace("-4 8 98 118", "-5 7 100 120");
    const redundant = boxes.replace("<ofd:ContentBox>", "<ofd:CropBox>-5.0 7.00 100 120</ofd:CropBox><ofd:ContentBox>");
    const files = readSourceArchive(fixture([templateRef + area(redundant), templateRef]), {});
    for (const [path, original] of [[documentPath, oldArea], ["Doc/Different.xml", templateArea]] as const) {
      files.set(path, new TextEncoder().encode(text(files, path).replace(original, redundant)));
    }
    const input = writeSourceArchive(files), before = input.slice();
    expect(normalizeOFDArchiveStructure(input).blockers.length).toBeGreaterThan(0);
    const result = normalizeOFDArchiveStructure(input, { signatures: [] });
    expect(result.blockers).toEqual([]);
    expect(result.changes.filter(change => change.message.includes("CropBox"))).toHaveLength(3);
    expect(text(result.entries, documentPath)).toContain(`<ofd:PageArea>${boxes}</ofd:PageArea>`);
    expect(text(result.entries, "Doc/Different.xml")).toContain(area(boxes));
    expect(text(result.entries, pagePaths[0]!)).not.toContain("<ofd:Area>");
    expect(input).toEqual(before);
  });

  it.each([
    "<ofd:CropBox>-5 7 99 120</ofd:CropBox>",
    "<ofd:CropBox>-5 7 100 120</ofd:CropBox>".repeat(2),
    '<ofd:CropBox Mode="hide">-5 7 100 120</ofd:CropBox>',
    "<ofd:CropBox>-5 7 100 120<ofd:More/></ofd:CropBox>",
    "<ofd:CropBox>bad</ofd:CropBox>"
  ])("refuses ambiguous or non-equivalent crop declarations (%#)", crop => {
    const input = fixture([area(modalArea.replace("-4 8 98 118", "-5 7 100 120") + crop)]);
    const result = normalizeOFDArchiveStructure(input, { signatures: [] });
    expect(result.blockers).toContainEqual(expect.objectContaining({ clause: "6.2.3 a", path: pagePaths[0] }));
    expect(result.entries).toEqual(readSourceArchive(input, {}));
  });

  it("changes the default while compensating inherited minority pages and preserving template overrides and references", () => {
    const input = mixedPages(), snapshot = input.slice(), before = readSourceArchive(input, {});
    const result = normalizeOFDArchiveStructure(input), entries = result.entries;
    expect(result.blockers).toEqual([]);
    expect(input).toEqual(snapshot);
    expect(text(entries, documentPath)).toContain(`<ofd:PageArea>${modalArea}</ofd:PageArea>`);
    expect(text(entries, pagePaths[0]!)).toBe(`<ofd:Page ${ns}>${area(oldArea)}</ofd:Page>`);
    expect(text(entries, pagePaths[1]!)).toContain(resourceRef + area(oldArea) + image);
    expect(text(entries, pagePaths[2]!)).not.toContain("<ofd:Area>");
    expect(text(entries, pagePaths[3]!)).not.toContain("<ofd:Area>");
    for (const path of [...pagePaths.slice(4), "Doc/Blank.xml", "Doc/Different.xml", "Doc/Modal.xml", "Doc/PageRes.xml", "Doc/Assets/picture.png"]) {
      expect(entries.get(path)).toEqual(before.get(path));
    }
    expect(result.changes.filter(change => change.clause === "6.2.3 a").map(change => change.path))
      .toEqual([documentPath, ...pagePaths.slice(0, 2)]);
    expect(result.changes.filter(change => change.clause === "6.2.3 b").map(change => change.path)).toEqual(pagePaths.slice(2, 4));

    const ordinary = writeSourceArchive(entries), reopened = openOFDSource(ordinary);
    expect(reopened.documentType).toBe("OFD");
    expect(reopened.inspectArchive().items.find(item => item.id === "default-page-area")?.status).toBe("pass");
    const repeated = normalizeOFDArchiveStructure(ordinary);
    expect(repeated.changes).toEqual([]);
    expect(repeated.entries).toEqual(entries);
  });

  it.skipIf(!schemas)("validates the ordinary compensated copy with the original Appendix A XSD", () => {
    const result = normalizeOFDArchiveStructure(mixedPages());
    expect(result.blockers).toEqual([]);
    expect(inspectOFDConformance(writeSourceArchive(result.entries), schemas!).issues).toEqual([]);
  });

  it("inserts a preserved minority Area before actions removed at the same lexical position", () => {
    const onlyAction = '<ofd:Actions><ofd:Action Event="PO"><ofd:URI URI="https://example.test/"/></ofd:Action></ofd:Actions>';
    const result = normalizeOFDArchiveStructure(fixture([onlyAction, area(modalArea), area(modalArea)]));
    expect(result.blockers).toEqual([]);
    expect(text(result.entries, pagePaths[0]!)).toBe(`<ofd:Page ${ns}>${area(oldArea)}</ofd:Page>`);
  });

  it("retains the original default when tied for most used", () => {
    const result = normalizeOFDArchiveStructure(fixture([area(modalArea), ""]));
    expect(result.blockers).toEqual([]);
    expect(text(result.entries, documentPath)).toContain(`<ofd:PageArea>${oldArea}</ofd:PageArea>`);
    expect(result.changes.some(change => change.clause === "6.2.3 a")).toBe(false);
  });

  it("uses page-tree order when ties do not include the current default", () => {
    const result = normalizeOFDArchiveStructure(fixture([templateRef, area(modalArea), templateRef, area(modalArea), ""]));
    expect(result.blockers).toEqual([]);
    expect(text(result.entries, documentPath)).toContain(`<ofd:PageArea>${templateArea}</ofd:PageArea>`);
    expect(text(result.entries, pagePaths[4]!)).toContain(area(oldArea));
  });

  it("keeps a known explicit area when its alternate template settings conflict", () => {
    const own = templateRef + '<ofd:Template TemplateID="22"/>' + area(modalArea);
    const result = normalizeOFDArchiveStructure(fixture([own]));
    expect(result.blockers).toEqual([]);
    expect(text(result.entries, documentPath)).toContain(`<ofd:PageArea>${modalArea}</ofd:PageArea>`);
    expect(text(result.entries, pagePaths[0]!)).toContain(own);
  });

  it.each([
    templateRef + '<ofd:Template TemplateID="22"/>',
    '<ofd:Template TemplateID="23"/>',
    area(oldArea) + area(modalArea),
    area(modalArea + "<ofd:Rotate>90</ofd:Rotate>"),
    area(modalArea.replace("100 120", "wrong"))
  ])("withholds declaration and preserves all entries when effective area evidence is ambiguous (%#)", (page) => {
    const input = fixture([page]), before = readSourceArchive(input, {});
    const result = normalizeOFDArchiveStructure(input);
    expect(result.blockers).toContainEqual(expect.objectContaining({ clause: "6.2.3 a", path: pagePaths[0] }));
    expect(result.changes).toEqual([]);
    expect(result.entries).toEqual(before);
    expect(result.archiveEntry).toEqual(before.get("OFD.xml"));
  });
});
