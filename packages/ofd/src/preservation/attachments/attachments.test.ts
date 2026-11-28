import { describe, expect, it } from "vitest";
import { strFromU8 } from "fflate";
import { OFDDocument } from "../../document/document";
import { openOFDSource } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";

describe("document attachments", () => {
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
