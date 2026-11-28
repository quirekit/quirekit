import { oids } from "../algorithms/oids";
import { DerReader } from "../der/reader";
import { derInteger, derOctets, derOid, derSequence, derValue } from "../der/writer";
import type { OFDTimestampRequestOptions } from "./types";

/** PKIStatus values that carry a token: granted and grantedWithMods. */
const grantedStatuses = new Set([0n, 1n]);

/**
 * Encodes an RFC 3161 TimeStampReq for a message imprint.
 * @param imprint - Digest of the data to stamp, computed with `options.digestAlgorithm`.
 * @param options - Digest algorithm, policy and certificate request.
 * @returns DER request body for `application/timestamp-query`.
 */
export function createOFDTimestampRequest(
  imprint: Uint8Array,
  options: OFDTimestampRequestOptions = {}
): Uint8Array {
  const digestAlgorithm = options.digestAlgorithm ?? oids.sha256;
  // SM3 identifiers take no parameters; the SHA family carries an explicit NULL.
  const algorithm = derSequence(
    derOid(digestAlgorithm),
    ...(digestAlgorithm.startsWith(oids.sm3) ? [] : [Uint8Array.of(5, 0)])
  );
  return derSequence(
    derInteger(1),
    derSequence(algorithm, derOctets(imprint)),
    ...(options.policy ? [derOid(options.policy)] : []),
    ...((options.includeCertificate ?? true) ? [derValue(1, Uint8Array.of(255))] : [])
  );
}

/**
 * Reads an RFC 3161 TimeStampResp and returns its token, rejecting responses the authority did not grant.
 * @param response - DER `application/timestamp-reply` body.
 * @returns Timestamp token (a ContentInfo over SignedData).
 */
export function readOFDTimestampResponse(response: Uint8Array): Uint8Array {
  const reader = new DerReader(response);
  const fields = reader.children(reader.root(), 48);
  const statusInfo = reader.children(fields[0], 48);
  const status = reader.integer(statusInfo[0]);

  if (!grantedStatuses.has(status) || !fields[1]) {
    const text = statusInfo
      .filter(node => node.tag === 48)
      .flatMap(node => reader.children(node))
      .map(node => reader.text(node))
      .join("；");
    throw new Error(`时间戳机构拒绝了请求（状态 ${status}${text ? `：${text}` : ""}）。`);
  }
  return reader.encoded(fields[1]).slice();
}
