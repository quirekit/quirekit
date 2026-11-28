import type { OFDSignatureVerifyOptions } from "../../security/verification/types";
import { medicalDigest } from "../package/identity";
import { archiveOFDMedicalDocument } from "./archive";
import type { OFDMedicalArchiveKey, OFDMedicalArchiveStore, OFDMedicalDecryptor } from "./types";

/**
 * Opens an institutional transport envelope and stores only a matching, reverified plaintext medical original.
 * @param encrypted - Temporary encrypted delivery from the transfer service.
 * @param expected - Separately authenticated archival identity and plaintext digest.
 * @param decrypt - Hospital key service permitted to decrypt this delivery.
 * @param policy - Archive's certificate trust policy.
 * @param store - Durable archive.
 * @param signal - Cancellation.
 * @returns Receipt for the checked plaintext original.
 */
export async function decryptAndArchiveOFDMedicalDocument(
  encrypted: Uint8Array,
  expected: OFDMedicalArchiveKey,
  decrypt: OFDMedicalDecryptor,
  policy: OFDSignatureVerifyOptions,
  store: OFDMedicalArchiveStore,
  signal?: AbortSignal
) {
  signal?.throwIfAborted();
  const key = Object.freeze({ ...expected });
  const plaintext = new Uint8Array(await decrypt(new Uint8Array(encrypted), key, signal));
  if (medicalDigest(plaintext) !== key.digest) throw new Error("解密文件摘要与归档清单不符。");
  return archiveOFDMedicalDocument(
    plaintext,
    policy,
    (request) => {
      if (Object.entries(key).some(([field, value]) => request.expected[field as keyof OFDMedicalArchiveKey] !== value))
        throw new Error("解密文件与患者或修订清单不符。");
      return store(request);
    },
    signal
  );
}
