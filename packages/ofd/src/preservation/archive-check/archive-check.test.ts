import { describe, expect, it } from "vitest";
import { createOFDArchive } from "../../package/archive";
import { openOFDSource } from "../index";

const ns = "http://www.ofdspec.org/2016";

/** @param options - What the fixture carries. @returns A one-page package. */
function fixture(options: { archived?: boolean; extras?: string; page?: string; annotation?: string } = {}) {
  const entries = new Map<string, string>([
    ["OFD.xml", `<ofd:OFD xmlns:ofd="${ns}" Version="1.0" DocType="${options.archived ? "OFD-A" : "OFD"}"><ofd:DocBody><ofd:DocInfo><ofd:DocID>x</ofd:DocID></ofd:DocInfo><ofd:DocRoot>Doc_0/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>`],
    ["Doc_0/Document.xml", `<ofd:Document xmlns:ofd="${ns}"><ofd:CommonData><ofd:MaxUnitID>20</ofd:MaxUnitID><ofd:PageArea><ofd:PhysicalBox>0 0 210 297</ofd:PhysicalBox></ofd:PageArea></ofd:CommonData><ofd:Pages><ofd:Page ID="1" BaseLoc="Pages/Page_0/Content.xml"/></ofd:Pages>${
      options.annotation ? "<ofd:Annotations>Annots/Annotations.xml</ofd:Annotations>" : ""}${options.extras ?? ""}</ofd:Document>`],
    ["Doc_0/Pages/Page_0/Content.xml", `<ofd:Page xmlns:ofd="${ns}"><ofd:Content><ofd:Layer ID="2">${options.page ?? ""}</ofd:Layer></ofd:Content></ofd:Page>`]
  ]);
  if (options.annotation) {
    entries.set("Doc_0/Annots/Annotations.xml", `<ofd:Annotations xmlns:ofd="${ns}"><ofd:Page PageID="1"><ofd:FileLoc>Page_0/Annotation.xml</ofd:FileLoc></ofd:Page></ofd:Annotations>`);
    entries.set("Doc_0/Annots/Page_0/Annotation.xml", `<ofd:PageAnnot xmlns:ofd="${ns}">${options.annotation}</ofd:PageAnnot>`);
  }
  return openOFDSource(createOFDArchive(entries)).inspectArchive();
}

/** @param check - Check result. @param id - Item. @returns Its status. */
const status = (check: ReturnType<typeof fixture>, id: string) => check.items.find(item => item.id === id)?.status;

describe("GB/T 42133 archive check", () => {
  it("reports a plain OFD as not archived yet, which is expected, and passes what it already meets", () => {
    const check = fixture();
    expect(check.declared).toBe(false);
    expect(check.items.find(item => item.id === "doc-type")).toMatchObject({ clause: "6.2.1 a", status: "not-archived", level: "required" });
    expect(["permissions", "view-preferences", "document-actions", "extensions", "object-actions", "external-actions", "annotations", "signatures",
      "encryption", "unrelated-files", "clips", "text-boundary", "image-interpolation"].map(id => status(check, id))).toEqual(Array(13).fill("pass"));
    expect(status(fixture({ archived: true }), "doc-type")).toBe("pass");
    // Every item names its clause and how archiving handles it; recommendations and external evidence are kept apart.
    expect(check.items.every(item => item.clause && item.handling)).toBe(true);
    expect(new Set(check.items.map(item => item.level))).toEqual(new Set(["required", "recommended", "external"]));
  });

  it("finds permissions, view preferences, link actions and loose annotations", () => {
    const link = `<ofd:PathObject ID="3" Boundary="0 0 10 10"><ofd:Actions><ofd:Action Event="CLICK"><ofd:URI URI="https://example.com"/></ofd:Action></ofd:Actions><ofd:AbbreviatedData>M 0 0 L 10 0</ofd:AbbreviatedData></ofd:PathObject>`;
    const check = fixture({ extras: "<ofd:Permissions><ofd:Edit>false</ofd:Edit></ofd:Permissions><ofd:VPreferences><ofd:PageMode>None</ofd:PageMode></ofd:VPreferences>", page: link,
      annotation: `<ofd:Annot ID="5" Type="Highlight" Creator="x" LastModDate="2026-11-16"><ofd:Appearance Boundary="0 0 10 10"/></ofd:Annot>` });
    expect(["permissions", "view-preferences", "object-actions", "external-actions", "annotations"].map(id => status(check, id))).toEqual(Array(5).fill("fail"));
    expect(check.items.find(item => item.id === "external-actions")!.locations[0]).toContain("URI");
  });

  it("locates existing text, clipping and explicit image interpolation in drawing parts", () => {
    const page = `<ofd:TextObject ID="3" Font="5" Size="4" Boundary="0 0 12 6"><ofd:TextCode X="0" Y="4">文字</ofd:TextCode></ofd:TextObject>`
      + `<ofd:ImageObject ID="4" ResourceID="6" Boundary="0 10 8 8" Interpolate="1"><ofd:Clips><ofd:Clip><ofd:Area><ofd:Path>`
      + `<ofd:AbbreviatedData>M 0 0 L 8 0 L 8 8 L 0 8 C</ofd:AbbreviatedData></ofd:Path></ofd:Area></ofd:Clip></ofd:Clips></ofd:ImageObject>`;
    const check = fixture({ page });
    const path = "Doc_0/Pages/Page_0/Content.xml";
    expect(check.items.find(item => item.id === "clips")).toMatchObject({ status: "unverified", locations: [path] });
    expect(check.items.find(item => item.id === "text-boundary")).toMatchObject({ status: "unverified", locations: [path] });
    expect(check.items.find(item => item.id === "image-interpolation"))
      .toMatchObject({ clause: "6.5 b", status: "fail", locations: [`${path}：图像 4，Interpolate=1`] });
    expect(status(fixture({ page: page.replace('Interpolate="1"', 'Interpolate="0"') }), "image-interpolation")).toBe("pass");
  });
});
