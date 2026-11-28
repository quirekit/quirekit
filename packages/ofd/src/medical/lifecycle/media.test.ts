import { expect, it, vi } from "vitest";
import { openOFDSource } from "../../preservation/source";
import { createOFDTestSigner, createOFDTestSeal, createOFDTestTimestamper } from "../../security";
import { issueOFDMedicalDocument, type OFDMedicalMedia, type OFDMedicalSigningService } from "../index";
import { identity, makePaper, makeService } from "../testing/fixture";

it("preserves the clinical association, emits native internal/PACS jumps and blocks foreign-patient evidence before signing", async () => {
  const service = await makeService(),
    paper = await makePaper();
  const image: OFDMedicalMedia = {
    studyId: "S1-I1",
    name: "Synthetic.dcm",
    mediaType: "application/dicom",
    bodyPart: "合成",
    examinedAt: identity.modifiedAt,
    patientId: identity.patientId,
    encounterId: identity.encounterId,
    pageIndex: 0,
    boundary: { x: 1, y: 4, width: 10, height: 10 },
    target: { kind: "embedded", bytes: Uint8Array.of(1, 2, 3) }
  };
  const link = {
    ...image,
    studyId: "S1-I2",
    name: "指向 PACS",
    pageIndex: 1,
    target: { kind: "external" as const, url: "https://pacs.example.test/studies/S1-I2" }
  };
  const file = await issueOFDMedicalDocument({ paper, identity, media: [image, link] }, service),
    source = openOFDSource(file.bytes);
  const first = new TextDecoder().decode(source.readEntry(source.pages[0]!.path)!),
    second = new TextDecoder().decode(source.readEntry(source.pages[1]!.path)!);
  expect(first).toContain('AttachID="' + source.attachments[0]!.id + '"');
  expect(second).toContain(link.target.url);
  expect(source.readAttachment(source.attachments[0]!)).toEqual(Uint8Array.of(1, 2, 3));
  const sign = vi.fn(service.sign);
  await expect(
    issueOFDMedicalDocument({ paper, identity, media: [{ ...image, patientId: "stranger" }] }, { ...service, sign })
  ).rejects.toThrow("患者");
  expect(sign).not.toHaveBeenCalled();
});

it("supports an institution electronic seal and timestamp token on the completed medical package", async () => {
  const signer = await createOFDTestSigner({ name: "合成机构签章" }),
    paper = await makePaper();
  const seal = await createOFDTestSeal({
    name: "合成病案室",
    maker: signer,
    users: [signer.certificate],
    picture: { type: "ofd", data: paper },
    width: 15,
    height: 15
  });
  const signing: OFDMedicalSigningService = {
    seal,
    placeSeal: (_identity, pages) => [{ pageId: pages[0]!.pageId, boundary: { x: 10, y: 10, width: 15, height: 15 } }],
    certificate: signer.certificate,
    sign: (r) => signer.sign(r.message),
    timestamp: createOFDTestTimestamper(await createOFDTestSigner({ name: "合成时间戳", timestamping: true })),
    checkCertificate: ({ certificate }) => ({
      trusted: Buffer.from(certificate.der).equals(Buffer.from(signer.certificate))
    })
  };
  const file = await issueOFDMedicalDocument({ paper, identity }, signing);
  expect(file.inspection.signatures.signatures[0]!.stamps).toHaveLength(1);
  expect(file.inspection.signatures.signatures[0]).toMatchObject({
    format: "SES-V4",
    status: "valid",
    timestamp: true
  });
});
