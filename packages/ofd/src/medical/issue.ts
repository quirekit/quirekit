import { medicalSealPlacements } from "./package/stamps";
import { assertOFDPackage } from "../verification/verify";
import { readSourceArchive } from "../preservation/archive";
import { allocateSignature } from "../security/signing/package";
import { assembleOFDSignedData } from "../security/signing/assemble/cms";
import { assembleOFDSealSignature } from "../security/signing/assemble/ses";
import { completeOFDSignature, prepareOFDSignature } from "../security/signing/prepare";
import { oids } from "../security/algorithms/oids";
import { copyMedicalIdentity, medicalDigest } from "./package/identity";
import {
  medicalAnnotations,
  medicalDocument,
  medicalSignatures,
  orderSignedMedical,
  packMedical
} from "./package/layout";
import { prepareMedicalPaper } from "./package/paper";
import { inspectOFDMedicalDocument } from "./inspect";
import type { OFDMedicalDelivery, OFDMedicalIdentity, OFDMedicalIssueInput, OFDMedicalSigningService } from "./types";

/**
 * @param bytes - Private, complete H candidate.
 * @param identity - Confirmed revision.
 * @param service - Authorized institution signer and trust checker.
 * @param signal - Optional cancellation.
 * @returns Signed bytes only after validating the completed package, including the certificate decision.
 */
export async function signMedicalCandidate(
  bytes: Uint8Array,
  identity: OFDMedicalIdentity,
  service: OFDMedicalSigningService,
  signal?: AbortSignal
): Promise<OFDMedicalDelivery> {
  signal?.throwIfAborted();
  if (!service?.checkCertificate || !service.sign || !service.certificate?.length)
    throw new Error("缺少机构签署或信任服务。");
  const date = new Date(),
    entries = readSourceArchive(bytes, {});
  // Seal the exact mutable annotation index in a sibling file protected by this signature.
  const type = service.seal ? "Seal" : "Sign";
  const reservation = allocateSignature(entries, medicalDocument, type, undefined);
  const slot = reservation.directory.split("Sign_").at(-1)!;
  const snapshot = "Doc_0/Annots/Index_" + slot + ".dat";
  if (entries.has(snapshot) || !entries.has(medicalAnnotations)) throw new Error("加注索引不适用于本次签署。");
  entries.set(snapshot, entries.get(medicalAnnotations)!);
  entries.set("Doc_0/Annots/Signatures_" + slot + ".dat", reservation.updates.get(medicalSignatures)!);
  const prepared = await prepareOFDSignature(packMedical(entries), {
    type,
    signatureMethod: oids.sm2WithSm3,
    documentPath: medicalDocument,
    protectAnnotations: "except-list",
    stamps: medicalSealPlacements(bytes, identity, service),
    ...(service.seal ? { seal: service.seal } : {})
  });
  // Validate final references before any remote signature operation. Only the opaque signature value is still pending.
  assertOFDPackage(completeOFDSignature(prepared, Uint8Array.of(0)));
  if (service.validateCandidate) {
    // The hospital can compare its vocabulary, paper and exchange XML in this exact revision before authorizing its HSM.
    await service.validateCandidate({ identity, candidate: new Uint8Array(bytes), ...(signal ? { signal } : {}) });
    signal?.throwIfAborted();
  }
  const digest = medicalDigest(prepared.description);
  const common = {
    description: prepared.description,
    algorithm: oids.sm2WithSm3,
    certificate: new Uint8Array(service.certificate),
    signedAt: date,
    sign: (message: Uint8Array) => {
      signal?.throwIfAborted();
      return service.sign({ identity, digest, message: new Uint8Array(message), ...(signal ? { signal } : {}) });
    },
    ...(service.timestamp ? { timestamp: service.timestamp } : {})
  };
  signal?.throwIfAborted();
  const value = service.seal
    ? await assembleOFDSealSignature({ ...common, seal: service.seal, propertyInfo: "/" + prepared.signaturePath })
    : await assembleOFDSignedData({ ...common, ...(service.chain ? { chain: service.chain } : {}) });
  signal?.throwIfAborted();
  const signed = orderSignedMedical(completeOFDSignature(prepared, value));
  const inspection = await inspectOFDMedicalDocument(signed, { checkCertificate: service.checkCertificate });
  signal?.throwIfAborted();
  if (inspection.status !== "verified") throw new Error(inspection.findings.map((f) => f.message).join("\n"));
  return { bytes: signed, inspection };
}

/**
 * Converts fixed paper and admitted clinical files into a separate, institution-signed medical original.
 * @param input - Approved paper and metadata from one revision.
 * @param service - Institution signing authority.
 * @param signal - Optional cancellation.
 * @returns Verified artifact and audit digest.
 */
export async function issueOFDMedicalDocument(
  input: OFDMedicalIssueInput,
  service: OFDMedicalSigningService,
  signal?: AbortSignal
): Promise<OFDMedicalDelivery> {
  signal?.throwIfAborted();
  return signMedicalCandidate(prepareMedicalPaper(input), copyMedicalIdentity(input.identity), service, signal);
}
