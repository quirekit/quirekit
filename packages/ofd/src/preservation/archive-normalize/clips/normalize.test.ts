import { describe, expect, it } from "vitest";
import { loadCachedStandardSchemaFiles } from "../../../conformance/node/cache";
import { inspectOFDConformance } from "../../../conformance/package/inspect";
import { compileStandardArchiveSchemas, compileStandardSchemas } from "../../../conformance/schema/set";
import { zipEntries } from "../../../conformance/test-support/reference";
import { readOFDScene } from "../../../scene";
import { writeSourceArchive } from "../../archive";
import { openOFDSource } from "../../source";
import { normalizeOFDArchiveStructure } from "../normalize";

const pagePath = "Doc_0/Pages/Page_0/Content.xml";
const ns = 'xmlns:ofd="http://www.ofdspec.org/2016"';
const schemaFiles = loadCachedStandardSchemaFiles();
const rectangle = "M 0 0 L 20 0 L 20 10 L 0 10 C";

/** @param drawings - Complete graphics in paint order. @returns A standard one-page package. */
function documentWith(drawings: string): Uint8Array {
  return zipEntries({
    "OFD.xml": `<ofd:OFD ${ns} Version="1.0" DocType="OFD"><ofd:DocBody><ofd:DocInfo>`
      + "<ofd:DocID>0123456789abcdef0123456789abcdef</ofd:DocID><ofd:Title>裁剪核验样本</ofd:Title></ofd:DocInfo>"
      + "<ofd:DocRoot>Doc_0/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>",
    "Doc_0/Document.xml": `<ofd:Document ${ns}><ofd:CommonData><ofd:MaxUnitID>10</ofd:MaxUnitID>`
      + "<ofd:PageArea><ofd:PhysicalBox>0 0 210 297</ofd:PhysicalBox></ofd:PageArea></ofd:CommonData>"
      + '<ofd:Pages><ofd:Page ID="1" BaseLoc="Pages/Page_0/Content.xml"/></ofd:Pages></ofd:Document>',
    [pagePath]: `<ofd:Page ${ns}><ofd:Content><ofd:Layer ID="2">${drawings}</ofd:Layer></ofd:Content></ofd:Page>`
  });
}

/** @param clips - Native CT_Clip elements. @param attributes - Additional object attributes.
 * @returns A filled drawing that extends past its own Boundary in both dimensions.
 */
function drawing(clips: string, attributes = ""): string {
  return `<ofd:PathObject ID="3" Boundary="15 22 20 10" Fill="true" Stroke="false"${attributes}>`
    + (clips ? `<ofd:Clips>${clips}</ofd:Clips>` : "")
    + '<ofd:FillColor Value="240 10 60"/><ofd:AbbreviatedData>M -6 -6 L 28 -6 L 28 28 L -6 28 C</ofd:AbbreviatedData></ofd:PathObject>';
}

/** @param boundary - Path boundary in Area coordinates. @param commands - Exact abbreviated path.
 * @param areaAttributes - Additional Area attributes. @param pathAttributes - Additional Path attributes.
 * @returns Standard clip wrapping that path.
 */
function clip(boundary: string, commands: string, areaAttributes = "", pathAttributes = ' Fill="true" Stroke="false"'): string {
  return `<ofd:Clip><ofd:Area${areaAttributes}><ofd:Path Boundary="${boundary}"${pathAttributes}>`
    + `<ofd:AbbreviatedData>${commands}</ofd:AbbreviatedData></ofd:Path></ofd:Area></ofd:Clip>`;
}

/** @param entries - Candidate's original-coordinate payloads. @returns Native page XML. */
function pageText(entries: ReadonlyMap<string, Uint8Array>): string {
  return new TextDecoder().decode(entries.get(pagePath));
}

describe("archive clipping geometry", () => {
  it.each(["true", "false", "1", "0"])("removes a redundant legacy clip with TransFlag=%s only in unambiguous space", flag => {
    const apply = (boundary: string, transform = "", value = flag) => {
      const xml = drawing(clip(boundary, rectangle), transform).replace("<ofd:Clips>", `<ofd:Clips TransFlag="${value}">`);
      return pageText(normalizeOFDArchiveStructure(documentWith(xml)).entries);
    };
    expect(apply("0 0 20 10")).not.toContain("Clips");
    expect(apply("0 0 20 10", ' CTM="1 0 0 1 0 0"')).not.toContain("Clips");
    expect(apply("0 0 20 10", ' CTM="2 0 0 2 0 0"')).not.toContain("Clips");
    expect(apply("0 0 20 10", ' CTM="0.5 0 0 0.5 0 0"')).toContain("TransFlag");
    expect(apply("0 0 20 10", "", "invalid")).toContain("TransFlag");
    const partial = apply("0.000001 0 20 10");
    expect(partial).toContain("<ofd:Clips");
    expect(partial).not.toContain("TransFlag");
    expect(apply("0.000001 0 20 10", ' CTM="2 0 0 2 0 0"')).toContain("TransFlag");
  });

  it.each([
    [clip("0 0 20 10", rectangle), ""],
    [clip("0 0 20 10", "M 20 10 L 20 0 L 0 0 L 0 10 L 20 10 C", "", ' Fill="1" Stroke="0" Rule="Even-Odd"'), ""],
    [clip("0 0 20 10", rectangle, ' CTM="0.5 0 0 0.5 -0.15 -0.21"'), ' CTM="2 0 0 2 0.3 0.42"'],
    [clip("-1 -1 22 12", "M 0 0 L 22 0 L 22 12 L 0 12 C") + clip("0 0 20 10", rectangle), ""]
  ])("removes only a clip that contains every point in the Boundary", (clipping, attributes) => {
    const bytes = documentWith(drawing(clipping, attributes)), original = bytes.slice();
    const result = normalizeOFDArchiveStructure(bytes);
    expect(result.blockers).toEqual([]);
    expect(result.changes).toEqual([expect.objectContaining({ clause: "6.3.2 a", path: pagePath })]);
    expect(pageText(result.entries)).not.toContain("<ofd:Clips");
    const before = readOFDScene(openOFDSource(bytes)), candidate = writeSourceArchive(result.entries);
    const after = readOFDScene(openOFDSource(candidate));
    expect(after.diagnostics).toEqual([]);
    expect(after.pages[0]?.graphics[0]).toEqual({ ...before.pages[0]?.graphics[0], clips: [] });
    expect(normalizeOFDArchiveStructure(candidate).changes).toEqual([]);
    expect(bytes).toEqual(original);
  });

  it.each([
    clip("0 0 20 10", "M 0 3 L 20 3 L 0 3 C"),
    clip("0 0 20 10", rectangle) + clip("21 0 20 10", rectangle),
    clip("0 0 20 10", rectangle) + clip("2e1 0 20 10", rectangle)
  ])("hides the same drawing after removing a zero-area clip", clipping => {
    const input = documentWith(drawing(clipping, ' Visible="1"'));
    const result = normalizeOFDArchiveStructure(input);
    const after = openOFDSource(writeSourceArchive(result.entries));
    expect(result.blockers).toEqual([]);
    expect(result.changes).toEqual([expect.objectContaining({ clause: "6.3.2 b", path: pagePath })]);
    expect(pageText(result.entries)).toContain('ID="3" Boundary="15 22 20 10" Fill="true" Stroke="false" Visible="false"');
    expect(pageText(result.entries)).not.toContain("<ofd:Clips");
    expect(readOFDScene(openOFDSource(input)).pages[0]?.graphics).toHaveLength(1);
    expect(readOFDScene(after).pages[0]?.graphics).toEqual([]);
  });

  it("preserves a positive partial rectangle and proves its range on reopening", () => {
    const clipping = clip("0 0 19.999999 10", "M 0 0 L 19.999999 0 L 19.999999 10 L 0 10 C");
    const result = normalizeOFDArchiveStructure(documentWith(drawing(clipping)));
    expect(result.changes).toEqual([]);
    expect(pageText(result.entries)).toContain(clipping);
    const source = openOFDSource(writeSourceArchive(result.entries));
    expect(source.inspectArchive().items.find(item => item.id === "clips")).toMatchObject({ status: "pass", level: "required" });
  });

  it.each([
    [clip("0 0 20 10", "M 0 0 L 20 0 L 10 2 L 20 10 L 0 10 C"), ""],
    [clip("0 0 20 10", "M 0 0 L 20 10 L 20 0 L 0 10 C"), ""],
    [clip("0 0 20 10", rectangle, ' CTM="1 0 0 1 0.00000000000000000001 0"'), ""],
    [clip("0 0 20 10", rectangle, ' CTM="1 1 1 1 0 0"'), ""],
    [clip("0 0 20 10", rectangle, "", ' Fill="true" Stroke="true"'), ""],
    [clip("0 0 20 10", rectangle, "", ' Fill="true" Stroke="false" CTM="1 0 0 1 1 0"'), ""],
    [clip("0 0 20 10", rectangle, "", ' Fill="true" Stroke="false" Vendor="opaque"'), ""],
    [clip("0 0 20 10", rectangle), ' CTM="0 1 -1 0 0 0"'],
    [clip("0 0 20 10", rectangle).replace("</ofd:Clip>", '<ofd:Area><ofd:Path Boundary="0 0 20 10" Fill="true" Stroke="false">'
      + `<ofd:AbbreviatedData>${rectangle}</ofd:AbbreviatedData></ofd:Path></ofd:Area></ofd:Clip>`), ""]
  ])("leaves an unproven clip intact for a clause-level report", (clipping, attributes) => {
    const input = documentWith(drawing(clipping, attributes));
    const result = normalizeOFDArchiveStructure(input);
    const source = openOFDSource(writeSourceArchive(result.entries));
    expect(result.changes).toEqual([]);
    expect(pageText(result.entries)).toContain(clipping);
    expect(source.inspectArchive().items.find(item => item.id === "clips")).toMatchObject({ status: "unverified", level: "required" });
  });

  it.skipIf(!schemaFiles)("revalidates the same converted bytes with the projected Appendix A archive schemas", () => {
    const input = documentWith(drawing(clip("0 0 20 10", rectangle) + clip("20 0 20 10", rectangle)));
    expect(inspectOFDConformance(input, compileStandardSchemas(schemaFiles!)).issues).toEqual([]);
    const normalized = normalizeOFDArchiveStructure(input);
    const archive = new Map(normalized.entries);
    archive.set("OFD.xml", normalized.archiveEntry);
    const bytes = writeSourceArchive(archive), final = openOFDSource(bytes);
    expect(inspectOFDConformance(bytes, compileStandardArchiveSchemas(schemaFiles!)).issues).toEqual([]);
    expect(final.documentType).toBe("OFD-A");
    expect(final.inspectArchive().items.find(item => item.id === "clips")).toMatchObject({ status: "pass", level: "required" });
    expect(readOFDScene(final).pages[0]?.graphics).toEqual([]);
  });
});
