import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { OFDDocument } from "../document";
import { openOFDSource } from "../preservation";

describe("OFD page area", () => {
  it("writes a page's content box after its physical box, where readers find the body area", async () => {
    const document = OFDDocument.create();
    document.addPage({ width: 210, height: 297, contentBox: { x: 25, y: 30, width: 160, height: 237 } });
    document.addPage({ width: 210, height: 297 });
    const bytes = await document.save(), entries = unzipSync(bytes);
    const pages = Object.keys(entries).filter(path => /Pages\/Page_\d+\/Content\.xml$/u.test(path)).sort().map(path => strFromU8(entries[path]!));
    expect(pages[0]).toMatch(/<ofd:PhysicalBox>0 0 210 297<\/ofd:PhysicalBox>\s*<ofd:ContentBox>25 30 160 237<\/ofd:ContentBox>\s*<\/ofd:Area>/u);
    expect(pages[1]).not.toContain("Area");
    const source = openOFDSource(bytes);
    expect(source.getPageArea(source.pages[0]!.path)?.contentBox).toEqual({ x: 25, y: 30, width: 160, height: 237 });
  });

  it("uses the paper most pages share as the document default and writes an area only on pages that differ", async () => {
    const document = OFDDocument.create();
    document.addPage({ width: 297, height: 210 });
    document.addPage({ width: 210, height: 297 });
    document.addPage({ width: 210, height: 297 });
    const bytes = await document.save(), entries = unzipSync(bytes);
    const documentXml = strFromU8(entries[Object.keys(entries).find(path => path.endsWith("Document.xml"))!]!);
    expect(documentXml).toMatch(/<ofd:PageArea>\s*<ofd:PhysicalBox>0 0 210 297<\/ofd:PhysicalBox>/u);
    const pages = Object.keys(entries).filter(path => /Pages\/Page_\d+\/Content\.xml$/u.test(path)).sort().map(path => strFromU8(entries[path]!));
    expect(pages.map(page => page.includes("<ofd:Area>"))).toEqual([true, false, false]);
    const source = openOFDSource(bytes);
    expect(source.pages.map(page => source.getPageArea(page.path)?.physicalBox)).toEqual([
      { x: 0, y: 0, width: 297, height: 210 }, { x: 0, y: 0, width: 210, height: 297 }, { x: 0, y: 0, width: 210, height: 297 }]);
  });
});
