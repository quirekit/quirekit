import { expect, it, vi } from "vitest";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { openOFDSource } from "../preservation/source";
import { inspectOFDMedicalDocument, issueOFDMedicalDocument } from "./index";
import { identity, makePaper, makeService } from "./testing/fixture";

it("signs final paper and data, distinguishes CA trust, index changes and unprotected appended content", async () => {
  const paper = await makePaper(),
    service = await makeService();
  const file = await issueOFDMedicalDocument(
    {
      paper,
      identity,
      attachments: [{ name: "临床数据.json", mediaType: "application/json", bytes: strToU8('{"数值":"0"}') }]
    },
    service
  );
  expect(file.inspection.status).toBe("verified");
  expect((await inspectOFDMedicalDocument(file.bytes)).status).toBe("unverified");
  const source = openOFDSource(file.bytes);
  expect(source.documentType).toBe("OFD-H");
  expect(strFromU8(source.readEntry(source.attachments[0]!.path!)!)).toBe('{"数值":"0"}');
  expect(openOFDSource(paper).documentType).toBe("OFD");
  for (const [path, replacement, code] of [
    ["Doc_0/Attachs/File_0.json", "{}", "signature-modified"],
    ["unregistered.txt", "new", "coverage"],
    [
      "Doc_0/Annots/Annotations.xml",
      '<Annotations xmlns="http://www.ofdspec.org/2016"> </Annotations>',
      "annotation-index"
    ]
  ]) {
    const entries = unzipSync(file.bytes);
    entries[path!] = strToU8(replacement!);
    const report = await inspectOFDMedicalDocument(zipSync(entries), service);
    expect(report.status).toBe("invalid");
    expect(report.findings.map((f) => f.code)).toContain(code);
  }
});

it("refuses an unsigned return or untrusted identity and never submits private leftovers for signing", async () => {
  const paper = await makePaper(),
    service = await makeService();
  await expect(
    issueOFDMedicalDocument({ paper, identity }, { ...service, checkCertificate: () => ({ trusted: false }) })
  ).rejects.toThrow();
  const entries = unzipSync(paper),
    sign = vi.fn(service.sign);
  entries["orphan.txt"] = strToU8("unapproved private file");
  await expect(issueOFDMedicalDocument({ paper: zipSync(entries), identity }, { ...service, sign })).rejects.toThrow(
    "尚未处置"
  );
  await expect(
    issueOFDMedicalDocument(
      { paper, identity },
      {
        ...service,
        sign,
        validateCandidate: async () => {
          throw new Error("院方字典拒绝");
        }
      }
    )
  ).rejects.toThrow("院方字典拒绝");
  expect(sign).not.toHaveBeenCalled();
});
