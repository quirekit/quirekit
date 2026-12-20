import { combineSignatureAlgorithm, oids } from "../../algorithms/oids";
import { DerError, DerReader } from "../../der/reader";
import type { DerNode } from "../../der/types";
import { readCertificate } from "../../der/x509";
import type { SignedValueEvidence } from "./types";

const signingTime = "1.2.840.113549.1.9.5";

/**
 * Decodes a CMS SignedData (RFC 5652; GB/T 35275 uses the same structure with SM2 identifiers).
 * The content is the signature description, usually detached.
 * @param reader - Reader over the signed value.
 * @param root - ContentInfo.
 * @returns Evidence for the first signer.
 */
export function readCmsSignature(reader: DerReader, root: DerNode): SignedValueEvidence {
  const [type, wrapped] = reader.children(root, 48);
  if (![oids.signedData, oids.sm2SignedData].includes(reader.oid(type) as typeof oids.signedData)) {
    throw new DerError("签名值不是 SignedData。");
  }

  const data = reader.children(reader.children(wrapped, 160)[0], 48);
  let index = 2;
  const content = reader.children(data[index++], 48);
  const embedded = content[1]?.tag === 160 ? reader.children(content[1])[0] : undefined;
  const certificates =
    data[index]?.tag === 160
      ? reader.children(data[index++]).map(node => reader.encoded(node))
      : [];

  if (data[index]?.tag === 161) {
    index++;
  }

  const signerInfo = reader.children(data[index], 49)[0];

  if (!signerInfo) {
    throw new DerError("签名值没有签名者信息。");
  }

  const fields = reader.children(signerInfo, 48);
  const serial =
    fields[1]?.tag === 48
      ? reader.content(reader.expect(reader.children(fields[1])[1], 2))
      : undefined;
  const digest = reader.oid(reader.children(fields[2], 48)[0]);
  let cursor = 3;
  const attributes = fields[cursor]?.tag === 160 ? fields[cursor++] : undefined;
  const algorithm = combineSignatureAlgorithm(
    digest,
    reader.oid(reader.children(fields[cursor++], 48)[0])
  );
  const signature = reader.octets(fields[cursor++]);
  const unsigned =
    fields[cursor]?.tag === 161
      ? attributeValues(reader, fields[cursor]!)
      : new Map<string, DerNode>();
  const certificate =
    certificates.find(cert => serial && matchesSerial(cert, serial)) ?? certificates[0];

  if (!certificate) {
    throw new DerError("签名值不含签名者证书。");
  }

  const signed = attributes ? attributeValues(reader, attributes) : new Map<string, DerNode>();
  const messageDigest = signed.get(oids.messageDigest);
  const time = signed.get(signingTime);
  const stamp = unsigned.get(oids.timeStampToken);
  // Signed attributes are signed as an explicit SET OF, not under their [0] implicit tag.
  const message = attributes
    ? Uint8Array.from([49, ...reader.encoded(attributes).subarray(1)])
    : undefined;
  const contentBytes = embedded ? reader.octets(embedded) : undefined;

  if (attributes && !messageDigest) {
    throw new DerError("签名属性缺少消息摘要。");
  }
  return Object.freeze({
    format: "CMS",
    ...(reader.oid(type) === oids.sm2SignedData && reader.oid(content[0]) === "1.2.156.10197.6.1.4.2.1"
      && reader.integer(data[0]) === 1n && reader.integer(fields[0]) === 2n && !!serial && matchesSerial(certificate, serial)
      && algorithm === oids.sm2WithSm3 && digest === oids.sm3 && reader.children(data[index], 49).length === 1
      && reader.children(data[1], 49).some(entry => reader.oid(reader.children(entry, 48)[0]) === oids.sm3)
      ? { sm2SignedData: true } : {}),
    chain: certificates.filter(cert => cert !== certificate),
    signer: {
      algorithm,
      certificate,
      message: message ?? contentBytes ?? new Uint8Array(),
      signature
    },
    signsDescription: !message && !contentBytes,
    ...(messageDigest
      ? { boundDigest: { algorithm: digest, value: reader.octets(messageDigest) } }
      : {}),
    ...(contentBytes ? { boundContent: contentBytes } : {}),
    ...(time ? { signedAt: reader.text(time) } : {}),
    ...(stamp ? { timestamp: reader.encoded(stamp) } : {})
  });
}

/**
 * @param reader - Value reader.
 * @param node - Attribute set.
 * @returns First value of each attribute by OID.
 */
function attributeValues(reader: DerReader, node: DerNode): Map<string, DerNode> {
  const values = new Map<string, DerNode>();
  for (const attribute of reader.children(node)) {
    const [type, set] = reader.children(attribute, 48);
    const value = reader.children(set, 49)[0];
    if (value) {
      values.set(reader.oid(type), value);
    }
  }
  return values;
}

/**
 * @param certificate - DER certificate.
 * @param serial - Issuer-and-serial serial bytes.
 * @returns Whether they match.
 */
function matchesSerial(certificate: Uint8Array, serial: Uint8Array): boolean {
  try {
    return (
      readCertificate(certificate).serialNumber ===
      [...serial].map(byte => byte.toString(16).padStart(2, "0")).join("")
    );
  } catch {
    return false;
  }
}
