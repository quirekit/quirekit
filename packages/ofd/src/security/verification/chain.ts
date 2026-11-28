import type { OFDCryptoAlgorithms } from "../algorithms/types";
import { readCertificate, readCertificateSignature } from "../der/x509";
import { checkOFDSignatureValue } from "./check-signature";
import type { OFDCertificateInfo, OFDCertificatePathCheck } from "./types";

/**
 * Checks the issuer signatures from the signer certificate up through the certificates the signed value carries, until a
 * self-signed certificate. It proves only that each certificate was issued by the next one; whether the root is trusted
 * and whether any certificate is revoked remain the host's decision.
 * @param signer - Signer certificate.
 * @param chain - Other carried certificates.
 * @param algorithms - Registry.
 * @returns Path check.
 */
export async function checkOFDCertificatePath(
  signer: OFDCertificateInfo,
  chain: readonly Uint8Array[],
  algorithms: OFDCryptoAlgorithms
): Promise<OFDCertificatePathCheck> {
  const pool: OFDCertificateInfo[] = [];

  for (const bytes of chain) {
    try {
      pool.push(readCertificate(bytes));
    } catch {
      /* Unreadable extra certificates cannot extend the path. */
    }
  }

  let current = signer;
  let length = 1;

  for (; length <= 8; length++) {
    const selfSigned = current.subject === current.issuer;
    const issuer = selfSigned
      ? current
      : pool.find(item => item.subject === current.issuer && item !== current);

    if (!issuer) {
      return Object.freeze({
        status: "incomplete",
        certificates: length,
        reason: `缺少颁发者证书（${current.issuer}），未能继续核对。`
      });
    }

    let valid: boolean;

    try {
      const signed = readCertificateSignature(current.der);
      valid = await checkOFDSignatureValue(
        {
          algorithm: signed.algorithm,
          certificate: issuer.der,
          message: signed.tbs,
          signature: signed.signature
        },
        issuer.publicKey,
        algorithms
      );
    } catch (error) {
      return Object.freeze({
        status: "incomplete",
        certificates: length,
        reason: error instanceof Error ? error.message : "证书签名无法核对。"
      });
    }
    if (!valid) {
      return Object.freeze({
        status: "broken",
        certificates: length,
        reason: `证书（${current.subject}）的颁发者签名不符。`
      });
    }
    if (selfSigned) {
      return Object.freeze({ status: "complete", certificates: length });
    }

    current = issuer;
  }
  return Object.freeze({
    status: "incomplete",
    certificates: length - 1,
    reason: "证书链过长，未核对完。"
  });
}
