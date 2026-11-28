import type { OFDCryptoAlgorithms } from "../algorithms/types";
import { DerReader } from "../der/reader";
import { readCertificate } from "../der/x509";
import { checkOFDSignatureValue } from "./check-signature";
import { sameBytes } from "./digests";
import { asn1Time } from "./rules";
import { readCmsSignature } from "./signed-value/cms";
import type { OFDTimestampCheck } from "./types";

/** RFC 3161 TSTInfo content type. */
const tstInfo = "1.2.840.113549.1.9.16.1.4";
/** `id-kp-timeStamping`, the purpose a timestamp authority's certificate declares (GB/T 20520 7.1.1 i, A.4). */
const timeStamping = "1.3.6.1.5.5.7.3.8";

/**
 * Checks a timestamp token (RFC 3161, as GB/T 20520 profiles it) against the signature value it stamps: the token is a
 * SignedData over TSTInfo, its message imprint must be the digest of the signature value, the authority's signature
 * must verify, and its certificate must declare the timestamping purpose and be valid at the stamped time
 * (GB/T 20520 7.1.1 i, 7.1.9). Whether the authority is trusted remains the host's decision.
 * @param token - Timestamp token.
 * @param signature - Stamped signature value.
 * @param algorithms - Registry.
 * @returns Check result with the stamped time and the authority certificate.
 */
export async function checkOFDTimestamp(
  token: Uint8Array,
  signature: Uint8Array,
  algorithms: OFDCryptoAlgorithms
): Promise<OFDTimestampCheck> {
  try {
    const reader = new DerReader(token);
    const root = reader.root();
    const evidence = readCmsSignature(reader, root);
    const data = reader.children(reader.children(reader.children(root, 48)[1], 160)[0], 48);

    if (reader.oid(reader.children(data[2], 48)[0]) !== tstInfo || !evidence.boundContent) {
      throw new Error("时间戳令牌不含时间戳信息。");
    }
    // TSTInfo: version, policy, messageImprint { algorithm, digest }, serialNumber, genTime, ...
    const infoReader = new DerReader(evidence.boundContent);
    const info = infoReader.children(infoReader.root(), 48);
    const imprint = infoReader.children(info[2], 48);
    const imprintAlgorithm = infoReader.oid(infoReader.children(imprint[0], 48)[0]);
    const time = infoReader.text(info[4]);
    const digest = algorithms.digest(imprintAlgorithm);

    if (!digest) {
      throw new Error(`不支持时间戳的摘要算法 ${imprintAlgorithm}。`);
    }

    const authority = readCertificate(evidence.signer.certificate);
    const base = { time, authority };

    if (!sameBytes(await digest.digest(signature), infoReader.octets(imprint[1]))) {
      return Object.freeze({ valid: false, ...base, reason: "时间戳不是针对这个签名值的。" });
    }

    const bound = evidence.boundDigest
      ? algorithms.digest(evidence.boundDigest.algorithm)
      : undefined;

    if (
      evidence.boundDigest &&
      (!bound || !sameBytes(await bound.digest(evidence.boundContent), evidence.boundDigest.value))
    ) {
      return Object.freeze({ valid: false, ...base, reason: "时间戳信息被改动。" });
    }
    if (!(await checkOFDSignatureValue(evidence.signer, authority.publicKey, algorithms))) {
      return Object.freeze({ valid: false, ...base, reason: "时间戳机构的签名不符。" });
    }
    if (!authority.extendedKeyUsage?.includes(timeStamping)) {
      return Object.freeze({ valid: false, ...base, reason: "时间戳机构证书没有声明时间戳用途。" });
    }

    const at = asn1Time(time);
    const from = asn1Time(authority.notBefore);
    const to = asn1Time(authority.notAfter);

    if (at !== undefined && from !== undefined && to !== undefined && (at < from || at > to)) {
      return Object.freeze({
        valid: false,
        ...base,
        reason: "时间戳时间不在时间戳机构证书有效期内。"
      });
    }
    return Object.freeze({ valid: true, ...base });
  } catch (error) {
    return Object.freeze({
      valid: false,
      reason: error instanceof Error ? error.message : "时间戳无法解析。"
    });
  }
}
