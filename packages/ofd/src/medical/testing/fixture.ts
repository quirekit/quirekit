import { OFDDocument } from "../../document/document";
import { createOFDTestSigner } from "../../security/testing/signer";
import type { OFDMedicalIdentity, OFDMedicalSigningService } from "../types";

/** Synthetic identifiers used by this receiver and its in-memory test CA. */
export const identity: OFDMedicalIdentity = {
  documentId: "R-15",
  institutionId: "test-clinic",
  patientId: "P-1",
  encounterId: "E-2",
  revision: "1",
  title: "检验报告",
  documentCode: "C0007",
  author: "合成作者",
  createdAt: "2026-01-02T10:00:00+08:00",
  modifiedAt: "2026-01-02T10:30:00+08:00",
  keywords: ["检验"],
  confidentiality: "N"
};

/**
 * @returns Two visible pages of synthetic paper.
 */
export async function makePaper(): Promise<Uint8Array> {
  const doc = OFDDocument.create();
  for (const x of [1, 2])
    doc.addPage({ width: 100, height: 100 }).drawPath({
      boundary: { x, y: 4, width: 10, height: 10 },
      commands: [
        { type: "move", x: 0, y: 0 },
        { type: "line", x: 10, y: 10 }
      ]
    });
  return doc.save();
}

/**
 * @returns A test-only pinned certificate and a signing operation using its in-memory key.
 */
export async function makeService(): Promise<OFDMedicalSigningService> {
  const signer = await createOFDTestSigner({ name: "医疗签发验收" });
  return {
    certificate: signer.certificate,
    sign: (request) => signer.sign(request.message),
    checkCertificate: ({ certificate }) => ({
      trusted:
        certificate.der.length === signer.certificate.length &&
        certificate.der.every((v, i) => v === signer.certificate[i])
    })
  };
}
