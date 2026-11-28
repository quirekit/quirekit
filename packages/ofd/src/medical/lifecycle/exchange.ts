import { OFDSourceDocument } from "../../preservation/source";
import { medicalDigest } from "../package/identity";
import { readSourceArchive, writeSourceArchive } from "../../preservation/archive";
import type { OFDSignatureVerifyOptions } from "../../security/verification/types";
import { inspectOFDMedicalDocument } from "../inspect";
import { issueOFDMedicalDocument } from "../issue";
import type { OFDMedicalDelivery, OFDMedicalIssueInput, OFDMedicalSigningService } from "../types";

/**
 * Packages verified originals for one patient, keeping every signature and byte of each clinical file.
 * @param inputs - Originals in requested encounter order.
 * @param policy - Receiving institution's trust decision.
 * @returns A ZIP collection with an ordered manifest, complete members and their SM3 digests.
 */
export async function collectOFDMedicalDocuments(
  inputs: readonly Uint8Array[],
  policy: OFDSignatureVerifyOptions
): Promise<Uint8Array> {
  if (!inputs.length) throw new Error("患者文档集至少需要一份病历。");
  const copies = inputs.map((b) => new Uint8Array(b)),
    entries = new Map<string, Uint8Array>();
  const manifests = [],
    seen = new Set<string>();
  let owner: string | undefined;
  for (const [i, bytes] of copies.entries()) {
    const report = await inspectOFDMedicalDocument(bytes, policy);
    if (report.status !== "verified" || !report.identity) throw new Error("文档集包含未通过核验的病历。");
    if (!OFDSourceDocument.open(bytes).permissions("Doc_0/Document.xml").export) throw new Error("病历原件禁止导出。");
    const person = JSON.stringify([report.identity.institutionId, report.identity.patientId]);
    if (owner !== undefined && owner !== person) throw new Error("请先匹配同一机构患者身份，避免跨患者组合。");
    if (seen.has(report.digest)) throw new Error("文档集重复收录同一原件。");
    owner = person;
    seen.add(report.digest);
    const path = "Records/" + (i + 1) + ".ofd";
    entries.set(path, bytes);
    manifests.push({ path, identity: report.identity, sm3: report.digest });
  }
  entries.set(
    "Manifest.json",
    new TextEncoder().encode(JSON.stringify({ profile: "urn:quirekit:ofd:patient-collection:1", records: manifests }))
  );
  return writeSourceArchive(entries);
}

/**
 * Creates a corrected signed revision with a verified byte-for-byte copy of its predecessor.
 * @param original - Prior signed original.
 * @param next - Corrected ordinary paper and clinical data.
 * @param service - Hospital's authorized signer.
 * @param signal - Optional cancellation.
 * @returns A linked new edition retaining the prior signatures inside the previous-file attachment.
 */
export async function reviseOFDMedicalDocument(
  original: Uint8Array,
  next: OFDMedicalIssueInput,
  service: OFDMedicalSigningService,
  signal?: AbortSignal
): Promise<OFDMedicalDelivery> {
  const prior = new Uint8Array(original),
    fixed = structuredClone(next);
  const report = await inspectOFDMedicalDocument(prior, { checkCertificate: service.checkCertificate });
  const a = report.identity,
    b = fixed.identity;
  if (
    report.status !== "verified" ||
    !a ||
    a.documentId !== b.documentId ||
    a.institutionId !== b.institutionId ||
    a.encounterId !== b.encounterId ||
    a.patientId !== b.patientId ||
    a.documentCode !== b.documentCode ||
    a.revision === b.revision ||
    Date.parse(b.modifiedAt) < Date.parse(a.modifiedAt)
  )
    throw new Error("更正需提供同一病历的新修订并保全原件。");
  return issueOFDMedicalDocument(
    {
      ...fixed,
      attachments: [
        ...(fixed.attachments ?? []),
        { name: "Previous-" + report.digest + ".ofd", mediaType: "application/ofd", bytes: prior }
      ]
    },
    service,
    signal
  );
}

/**
 * Checks an exchanged collection against each original's own signature and the signed patient identity.
 * @param bytes - Received collection.
 * @param policy - Receiver's trust policy.
 * @param expectedDigest - Separately authenticated SM3 for the complete ordered collection, when provided.
 * @returns Verified originals in manifest order.
 */
export async function openOFDMedicalCollection(
  bytes: Uint8Array,
  policy: OFDSignatureVerifyOptions,
  expectedDigest?: string
): Promise<readonly OFDMedicalDelivery[]> {
  const original = new Uint8Array(bytes);
  if (expectedDigest !== undefined && medicalDigest(original) !== expectedDigest)
    throw new Error("患者文档集摘要与交付清单不符。");
  const entries = readSourceArchive(original, {}),
    manifest = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(entries.get("Manifest.json")));
  if (
    manifest?.profile !== "urn:quirekit:ofd:patient-collection:1" ||
    !Array.isArray(manifest.records) ||
    !manifest.records.length ||
    manifest.records.length + 1 !== entries.size
  )
    throw new Error("患者文档集清单无效。");
  const files: OFDMedicalDelivery[] = [],
    seen = new Set<string>();
  for (const [i, row] of manifest.records.entries()) {
    const file = entries.get("Records/" + (i + 1) + ".ofd");
    if (!file || row.path !== "Records/" + (i + 1) + ".ofd") throw new Error("文档集条目缺失或顺序不符。");
    const inspection = await inspectOFDMedicalDocument(file, policy);
    const previous = files[0]?.inspection.identity;
    if (
      inspection.status !== "verified" ||
      !inspection.identity ||
      inspection.digest !== row.sm3 ||
      seen.has(row.sm3) ||
      JSON.stringify(inspection.identity) !== JSON.stringify(row.identity) ||
      (previous &&
        (previous.patientId !== inspection.identity.patientId ||
          previous.institutionId !== inspection.identity.institutionId))
    )
      throw new Error("文档集签名、患者或修订关联不一致。");
    seen.add(row.sm3);
    files.push({ bytes: file, inspection });
  }
  return files;
}
