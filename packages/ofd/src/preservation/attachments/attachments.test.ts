import { describe, expect, it } from "vitest";
import { strFromU8 } from "fflate";
import { OFDDocument } from "../../document/document";
import { openOFDSource } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";

describe("document attachments", () => {
  it.each([
    ["2024-02-29T23:59:59.000000001-03:30", "2024-03-01T03:30:00Z"],
    ["2026-01-01T00:00:00+14:00", "2026-01-01T12:00:00.1200"],
    ["2026-12-31T24:00:00.000Z", "2027-01-01T00:00:00Z"]
  ])("keeps attachment time precision and offsets when reopening %s", async (creationDate, modificationDate) => {
    const document = OFDDocument.create();
    document.addPage({ width: 210, height: 297 });
    document.addAttachment(Uint8Array.of(1), { name: "time.bin", creationDate, modificationDate });
    expect(openOFDSource(await document.save()).attachments).toMatchObject([{ creationDate, modificationDate }]);
  });

  it("expands dates without assigning a timezone or inventing an absent modification time", async () => {
    const document = OFDDocument.create();
    document.addPage({ width: 210, height: 297 });
    document.addAttachment(Uint8Array.of(1), { name: "day.bin", creationDate: "2024-02-29" });
    const [attachment] = openOFDSource(await document.save()).attachments;
    expect(attachment?.creationDate).toBe("2024-02-29T00:00:00");
    expect(attachment?.modificationDate).toBeUndefined();
  });

  it.each([
    "2025-02-29T12:00:00", "2024-03-01T24:00:00.0001Z", "2024-03-01T24:01:00", "2024-03-01T10:20:30+14:01"
  ])("rejects an invalid attachment date-time %s", async modificationDate => {
    const document = OFDDocument.create();
    document.addPage({ width: 210, height: 297 });
    document.addAttachment(Uint8Array.of(1), { name: "invalid.bin", modificationDate });
    await expect(document.save()).rejects.toMatchObject({ issues: [expect.objectContaining({ code: "invalid-date" })] });
  });

  it("lists the attachments a written document declares and reads their files", async () => {
    const document = OFDDocument.create();
    document.addPage({ width: 210, height: 297 });
    document.addAttachment(Uint8Array.of(1, 2, 3), { name: "附件.bin", format: "bin" });
    const source = openOFDSource(await document.save()), [attachment] = source.attachments;
    expect(attachment).toMatchObject({ name: "附件.bin", format: "bin", visible: true, usage: "none", present: true });
    expect(source.readAttachment(attachment!)).toEqual(Uint8Array.of(1, 2, 3));
  });

  it("resolves files against their list, reads declared metadata and reports a missing file", () => {
    const list = `<ofd:Attachments xmlns:ofd="${namespace}"><ofd:Attachment ID="7" Name="合同.pdf" Format="pdf" CreationDate="2024-05-01T08:00:00" Size="12.5" Usage="Contract"><ofd:FileLoc>files/contract.pdf</ofd:FileLoc></ofd:Attachment>`
      + `<ofd:Attachment ID="8" Name="说明.txt" Visible="false"><ofd:FileLoc>absent.txt</ofd:FileLoc></ofd:Attachment></ofd:Attachments>`;
    const source = openOFDSource(sourceFixture({
      "Doc/Document.xml": `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>6</o:MaxUnitID></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages><o:Attachments>Attachs/Attachments.xml</o:Attachments></o:Document>`,
      "Doc/Attachs/Attachments.xml": list, "Doc/Attachs/files/contract.pdf": "%PDF-1.7"
    }));
    const [contract, note] = source.attachments;
    expect(contract).toEqual({ documentPath: "Doc/Document.xml", id: "7", name: "合同.pdf", format: "pdf", creationDate: "2024-05-01T08:00:00", size: 12.5,
      visible: true, usage: "Contract", path: "Doc/Attachs/files/contract.pdf", present: true });
    expect(strFromU8(source.readAttachment(contract!)!)).toBe("%PDF-1.7");
    expect(note).toMatchObject({ visible: false, present: false });
    expect(source.readAttachment(note!)).toBeUndefined();
  });
});
