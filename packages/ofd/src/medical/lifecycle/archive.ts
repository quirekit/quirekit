import type { OFDSignatureVerifyOptions } from "../../security/verification/types";
import { inspectOFDMedicalDocument } from "../inspect";
import { medicalInstant, medicalText } from "../package/identity";
import type { OFDMedicalArchiveReceipt, OFDMedicalArchiveStore } from "./types";

/**
 * Verifies the plaintext delivery, archives the exact bytes and checks the durable store's receipt against this edition.
 * @param input - Complete signed original.
 * @param policy - Independent receiver trust policy.
 * @param store - Hospital's idempotent durable archive.
 * @param signal - Cancellation.
 * @returns Confirmed archival receipt.
 */
export async function archiveOFDMedicalDocument(
  input: Uint8Array,
  policy: OFDSignatureVerifyOptions,
  store: OFDMedicalArchiveStore,
  signal?: AbortSignal
): Promise<OFDMedicalArchiveReceipt> {
  signal?.throwIfAborted();
  const bytes = new Uint8Array(input),
    inspection = await inspectOFDMedicalDocument(bytes, policy);
  if (inspection.status !== "verified" || !inspection.identity) throw new Error("仅可归档已解密并核验通过的病历原件。");
  signal?.throwIfAborted();
  const { institutionId, documentId, revision, patientId, encounterId } = inspection.identity;
  const expected = { institutionId, documentId, revision, patientId, encounterId, digest: inspection.digest };
  const receipt = await store({ bytes, expected: { ...expected }, ...(signal ? { signal } : {}) });
  if (
    !receipt ||
    !medicalText(receipt.archiveId) ||
    !medicalInstant(receipt.archivedAt) ||
    Object.entries(expected).some(([key, value]) => receipt[key as keyof typeof expected] !== value)
  )
    throw new Error("归档端回执与签发原件、患者或修订不符。");
  return Object.freeze({ ...receipt });
}
