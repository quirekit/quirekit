import { describe, expect, it } from "vitest";
import { zipEntries } from "../../conformance/test-support/reference";
import { openOFDSource } from "../source";
import { normalizeOFDArchiveStructure } from "./normalize";

const ns = 'xmlns:ofd="http://www.ofdspec.org/2016"';

/** @returns A minimal OFD with neighboring plain text, an attachment and a second real member. */
function packageBytes(): Uint8Array {
  return zipEntries({
    "OFD.xml": `<ofd:OFD ${ns} Version="1.0" DocType="OFD"><ofd:DocBody><ofd:DocInfo>`
      + "<ofd:DocID>0123456789abcdef0123456789abcdef</ofd:DocID></ofd:DocInfo>"
      + "<ofd:DocRoot>Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>",
    "Document.xml": `<ofd:Document ${ns}><ofd:CommonData><ofd:MaxUnitID>9</ofd:MaxUnitID>`
      + "<ofd:PageArea><ofd:PhysicalBox>0 0 20 20</ofd:PhysicalBox></ofd:PageArea>"
      + '<ofd:PublicRes>Res.xml</ofd:PublicRes></ofd:CommonData><ofd:Pages><ofd:Page ID="1" BaseLoc="P.xml"/></ofd:Pages>'
      + "<ofd:Attachments>Files/Index.xml</ofd:Attachments></ofd:Document>",
    "Res.xml": `<ofd:Res ${ns} BaseLoc="."><ofd:Fonts><ofd:Font ID="2" FontName="A"/></ofd:Fonts></ofd:Res>`,
    "P.xml": `<ofd:Page ${ns}><ofd:Content><ofd:Layer ID="3">`
      + '<ofd:TextObject ID="4" Boundary="0 0 16 6" Font="2" Size="3"><ofd:TextCode X="0" Y="3">A</ofd:TextCode></ofd:TextObject>'
      + '<ofd:TextObject ID="5" Boundary="0 0 16 6" Font="2" Size="3"><ofd:TextCode X="3" Y="3">B</ofd:TextCode></ofd:TextObject>'
      + "</ofd:Layer></ofd:Content></ofd:Page>",
    "Files/Index.xml": `<ofd:Attachments ${ns}><ofd:Attachment ID="note" Name="note.txt" Format="txt">`
      + "<ofd:FileLoc>original.txt</ofd:FileLoc></ofd:Attachment></ofd:Attachments>",
    "Files/original.txt": "original",
    "Files/other.txt": "other"
  });
}

describe("OFD archive projection identities", () => {
  it("requires a transfer to name the exact file resolved from the indexed attachment", () => {
    const bytes = packageBytes();
    const attachments = { items: [{ index: 0, id: "note", path: "Files/other.txt" }], summary: "Transferred" };
    const denied = normalizeOFDArchiveStructure(bytes, { signatures: [], attachments });
    expect(denied.blockers.map(item => item.clause)).toEqual(["6.15.1"]);
    expect(denied.entries.has("Files/original.txt")).toBe(true);
    expect(denied.entries.has("ArchivePages/Summary.txt")).toBe(false);

    const allowed = normalizeOFDArchiveStructure(bytes, {
      signatures: [], attachments: { ...attachments, items: [{ index: 0, id: "note", path: "Files/original.txt" }] }
    });
    expect(allowed.blockers).toEqual([]);
    expect(allowed.entries.has("Files/original.txt")).toBe(false);
    expect(new TextDecoder().decode(allowed.entries.get("ArchivePages/Summary.txt"))).toBe("Transferred");
  });

  it("preserves bound identities when grouping text on one baseline", () => {
    const bytes = packageBytes();
    const target = openOFDSource(bytes).objects[1]!;
    const grouped = normalizeOFDArchiveStructure(bytes, { signatures: [] });
    expect(grouped.blockers).toEqual([]);
    expect(new TextDecoder().decode(grouped.entries.get("P.xml"))).not.toContain('ID="5"');
    const preserved = normalizeOFDArchiveStructure(bytes, { signatures: [], boundPaint: new Set([target.key]) });
    expect(preserved.blockers).toEqual([]);
    expect(new TextDecoder().decode(preserved.entries.get("P.xml"))).toContain('ID="5"');
  });
});
