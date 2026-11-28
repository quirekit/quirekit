import { signatureDigests } from "../../algorithms/oids";
import { DerError, type DerReader } from "../../der/reader";
import type { DerNode } from "../../der/types";
import { readSeal } from "./seal";
import type { SignedValueEvidence, SignedValueSignature } from "./types";

/**
 * Decodes an electronic seal signature: GB/T 38540 (versions 4 and 5) or its GM/T 0031 predecessor (version 1).
 * @param reader - Reader over the signed value.
 * @param root - Top-level sequence.
 * @returns Evidence; the signer signs the DER encoding of the to-be-signed structure.
 */
export function readSesSignature(reader: DerReader, root: DerNode): SignedValueEvidence {
  const top = reader.children(root, 48);
  const tbsNode = top[0];
  const tbs = reader.children(tbsNode, 48);
  const version = Number(reader.integer(tbs[0]));

  if (version === 1) {
    // Version 1 keeps the signer certificate and algorithm inside the signed structure.
    if (top.length !== 2 || tbs.length < 7) {
      throw new DerError("V1 电子签章结构不完整。");
    }
    const algorithm = reader.oid(tbs[6]);
    return evidence(
      reader,
      "SES-V1",
      tbs,
      {
        algorithm,
        certificate: reader.octets(tbs[5]),
        message: reader.encoded(tbsNode!),
        signature: reader.bits(top[1])
      },
      asciiTime(reader, tbs[2]!),
      undefined,
      readSeal(reader, tbs[1]!, 1)
    );
  }
  if (version !== 4 && version !== 5) {
    throw new DerError(`不支持第 ${version} 版电子签章结构。`);
  }
  if (top.length < 4 || tbs.length < 5) {
    throw new DerError("电子签章结构不完整。");
  }

  const algorithm = reader.oid(top[2]);
  // The optional [0] timestamp wraps a BIT STRING (some producers use an OCTET STRING).
  const stamp = top[4]?.tag === 160 ? reader.children(top[4])[0] : undefined;
  const timestamp = stamp
    ? stamp.tag === 3
      ? reader.bits(stamp)
      : reader.content(stamp)
    : undefined;
  return evidence(
    reader,
    version === 4 ? "SES-V4" : "SES-V5",
    tbs,
    {
      algorithm,
      certificate: reader.octets(top[1]),
      message: reader.encoded(tbsNode!),
      signature: reader.bits(top[3])
    },
    reader.text(tbs[2]),
    timestamp,
    readSeal(reader, tbs[1]!, version)
  );
}

/**
 * @returns Common evidence; dataHash is the signature description digest under the signature algorithm's hash.
 */
function evidence(
  reader: DerReader,
  format: SignedValueEvidence["format"],
  tbs: DerNode[],
  signer: SignedValueSignature,
  signedAt: string,
  timestamp: Uint8Array | undefined,
  seal: SignedValueEvidence["seal"]
): SignedValueEvidence {
  const digest = signatureDigests[signer.algorithm];
  return Object.freeze({
    format,
    signer,
    chain: [],
    signsDescription: false,
    signedAt,
    ...(seal ? { seal } : {}),
    ...(digest ? { boundDigest: { algorithm: digest, value: reader.bits(tbs[3]) } } : {}),
    ...(timestamp ? { timestamp } : {})
  });
}

/**
 * @param reader - Value reader.
 * @param node - Version 1 BIT STRING time or a string time.
 * @returns Time as written.
 */
function asciiTime(reader: DerReader, node: DerNode): string {
  return node.tag === 3 ? new TextDecoder().decode(reader.bits(node)) : reader.text(node);
}
