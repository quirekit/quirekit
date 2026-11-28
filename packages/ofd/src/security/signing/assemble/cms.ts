import { oids, signatureDigests } from "../../algorithms/oids";
import { createOFDCryptoAlgorithms } from "../../algorithms/registry";
import { issuerAndSerial } from "../../der/certificate-id";
import {
  derInteger,
  derOctets,
  derOid,
  derSequence,
  derSet,
  derUtcTime,
  derValue
} from "../../der/writer";
import type { OFDSignedDataAssembly } from "./types";

const contentType = "1.2.840.113549.1.9.3";
const signingTime = "1.2.840.113549.1.9.5";

/**
 * @param left - Encoding.
 * @param right - Encoding.
 * @returns DER SET OF order.
 */
function compare(left: Uint8Array, right: Uint8Array): number {
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    if (left[index] !== right[index]) {
      return left[index]! - right[index]!;
    }
  }
  return left.length - right.length;
}

/**
 * Assembles a detached CMS SignedData over the signature description, with content type, signing time and message
 * digest as signed attributes. SM2 follows GB/T 35275-2026 (its identifiers, and signer info version 2); RSA follows RFC 5652.
 * @param input - Description, signer certificate, chain and signing function.
 * @returns Signed value bytes.
 */
export async function assembleOFDSignedData(input: OFDSignedDataAssembly): Promise<Uint8Array> {
  const sm2 = input.algorithm === oids.sm2WithSm3;
  if (!sm2 && input.algorithm !== oids.sha256WithRsa) {
    throw new Error(`SignedData 组装不支持签名算法 ${input.algorithm}。`);
  }

  const digestMethod = signatureDigests[input.algorithm]!;
  const digest = (input.algorithms ?? createOFDCryptoAlgorithms()).digest(digestMethod);

  if (!digest) {
    throw new Error(`不支持摘要算法 ${digestMethod}。`);
  }

  const nullParameter = sm2 ? [] : [Uint8Array.of(5, 0)];
  const dataType = sm2 ? "1.2.156.10197.6.1.4.2.1" : "1.2.840.113549.1.7.1";
  const time = (input.signedAt ?? new Date())
    .toISOString()
    .replace(/[-:T]/gu, "")
    .replace(/\.\d+Z$/u, "Z")
    .slice(2);
  // DER orders SET OF members by encoding; the signature covers the attributes encoded as an explicit SET.
  const attributes = [
    derSequence(derOid(contentType), derSet(derOid(dataType))),
    derSequence(derOid(signingTime), derSet(derUtcTime(time))),
    derSequence(
      derOid(oids.messageDigest),
      derSet(derOctets(await digest.digest(input.description)))
    )
  ].sort(compare);
  const signature = await input.sign(derSet(...attributes));
  const token = await input.timestamp?.(signature);
  const digestAlgorithm = derSequence(derOid(digestMethod), ...nullParameter);
  // GB/T 35275-2026 table 3 sets the signer info version to 2; RFC 5652 gives 1 for an issuer-and-serial signer.
  const signerInfo = derSequence(
    derInteger(sm2 ? 2 : 1),
    issuerAndSerial(input.certificate),
    digestAlgorithm,
    derValue(160, ...attributes),
    derSequence(derOid(sm2 ? oids.sm2Sign : oids.rsaEncryption), ...nullParameter),
    derOctets(signature),
    ...(token ? [derValue(161, derSequence(derOid(oids.timeStampToken), derSet(token)))] : [])
  );
  const signedData = derSequence(
    derInteger(1),
    derSet(digestAlgorithm),
    derSequence(derOid(dataType)),
    derValue(160, input.certificate, ...(input.chain ?? [])),
    derSet(signerInfo)
  );
  return derSequence(derOid(sm2 ? oids.sm2SignedData : oids.signedData), derValue(160, signedData));
}
