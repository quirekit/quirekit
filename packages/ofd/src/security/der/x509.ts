import type { OFDCertificateInfo, OFDPublicKey } from "../verification/types";
import { DerError, DerReader } from "./reader";
import type { DerNode } from "./types";

const keyUsages = [
  "digitalSignature",
  "nonRepudiation",
  "keyEncipherment",
  "dataEncipherment",
  "keyAgreement",
  "keyCertSign",
  "cRLSign",
  "encipherOnly",
  "decipherOnly"
];

const attributeNames: Readonly<Record<string, string>> = {
  "2.5.4.3": "CN",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "2.5.4.5": "SERIALNUMBER"
};

/**
 * Reads the identity, validity and public key of an X.509 certificate without judging trust.
 * @param bytes - Complete DER certificate.
 * @returns Facts a host needs for its own chain and revocation checks.
 */
export function readCertificate(bytes: Uint8Array): OFDCertificateInfo {
  const reader = new DerReader(bytes);
  const [tbs] = reader.children(reader.root(), 48);
  const fields = reader.children(tbs, 48);
  // An explicit [0] version precedes the serial number in v2 and v3 certificates.
  const offset = fields[0]?.tag === 160 ? 1 : 0;
  const serial = reader.content(reader.expect(fields[offset], 2));
  const validity = reader.children(fields[offset + 3], 48);
  const subjectPublicKey = fields[offset + 5];

  if (!subjectPublicKey) {
    throw new DerError("证书缺少公钥。");
  }

  const extensions = fields.slice(offset + 6).find(field => field.tag === 163);
  const usage = readKeyUsage(reader, extensions);
  const purposes = readExtendedKeyUsage(reader, extensions);
  return Object.freeze({
    ...(usage ? { keyUsage: Object.freeze(usage) } : {}),
    ...(purposes ? { extendedKeyUsage: Object.freeze(purposes) } : {}),
    der: bytes,
    serialNumber: [...serial].map(byte => byte.toString(16).padStart(2, "0")).join(""),
    issuer: readName(reader, fields[offset + 2]),
    subject: readName(reader, fields[offset + 4]),
    notBefore: reader.text(validity[0]),
    notAfter: reader.text(validity[1]),
    publicKey: readPublicKey(reader, subjectPublicKey)
  });
}

/** Signed part of a certificate and the issuer's signature over it. */
export interface CertificateSignature {
  /** DER `tbsCertificate`, the signed message. */
  readonly tbs: Uint8Array;
  /** Signature algorithm OID. */
  readonly algorithm: string;
  /** Signature value. */
  readonly signature: Uint8Array;
}

/**
 * Reads the issuer's signature of a certificate, for checking it against the issuer's key.
 * @param bytes - DER certificate.
 * @returns Signed part, algorithm and signature value.
 */
export function readCertificateSignature(bytes: Uint8Array): CertificateSignature {
  const reader = new DerReader(bytes);
  const [tbs, algorithm, signature] = reader.children(reader.root(), 48);
  return Object.freeze({
    tbs: reader.encoded(tbs!),
    algorithm: reader.oid(reader.children(algorithm, 48)[0]),
    signature: reader.bits(signature)
  });
}

/**
 * @param reader - Certificate reader.
 * @param node - Explicit [3] extensions.
 * @param oid - Extension identifier.
 * @returns The extension's value bytes, or undefined when absent or unreadable.
 */
function extensionValue(
  reader: DerReader,
  node: DerNode | undefined,
  oid: string
): Uint8Array | undefined {
  if (!node) {
    return undefined;
  }
  try {
    for (const extension of reader.children(reader.children(node)[0], 48)) {
      const parts = reader.children(extension, 48);
      if (reader.oid(parts[0]) === oid) {
        return reader.octets(parts.at(-1));
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * @param reader - Certificate reader.
 * @param node - Explicit [3] extensions.
 * @returns Declared key usages, or undefined.
 */
function readKeyUsage(reader: DerReader, node: DerNode | undefined): string[] | undefined {
  const value = extensionValue(reader, node, "2.5.29.15");
  if (!value) {
    return undefined;
  }
  try {
    const inner = new DerReader(value);
    const bits = inner.content(inner.expect(inner.root(), 3)).subarray(1);
    return keyUsages.filter((_, index) => ((bits[index >> 3] ?? 0) >> (7 - (index & 7))) & 1);
  } catch {
    return undefined;
  }
}

/**
 * @param reader - Certificate reader.
 * @param node - Explicit [3] extensions.
 * @returns Extended key usage OIDs (GB/T 20518 5.2.4.2.5), or undefined.
 */
function readExtendedKeyUsage(reader: DerReader, node: DerNode | undefined): string[] | undefined {
  const value = extensionValue(reader, node, "2.5.29.37");
  if (!value) {
    return undefined;
  }
  try {
    const inner = new DerReader(value);
    return inner.children(inner.root(), 48).map(item => inner.oid(item));
  } catch {
    return undefined;
  }
}

/**
 * @param reader - Certificate reader.
 * @param node - SubjectPublicKeyInfo.
 * @returns Algorithm and key bits.
 */
function readPublicKey(reader: DerReader, node: DerNode): OFDPublicKey {
  const [algorithm, key] = reader.children(node, 48);
  const identifiers = reader.children(algorithm, 48);
  const parameters = identifiers[1]?.tag === 6 ? reader.oid(identifiers[1]) : undefined;
  return Object.freeze({
    algorithm: reader.oid(identifiers[0]),
    ...(parameters ? { parameters } : {}),
    key: reader.bits(key),
    spki: reader.encoded(node)
  });
}

/**
 * @param reader - Certificate reader.
 * @param node - Name.
 * @returns RFC 4514-like display string, most specific first.
 */
function readName(reader: DerReader, node: DerNode | undefined): string {
  const parts: string[] = [];
  for (const set of reader.children(node, 48)) {
    for (const attribute of reader.children(set, 49)) {
      const [type, value] = reader.children(attribute, 48);
      const oid = reader.oid(type);
      try {
        parts.push(`${attributeNames[oid] ?? oid}=${reader.text(value)}`);
      } catch {
        /* Unreadable values stay out of the display name. */
      }
    }
  }
  return parts.reverse().join(", ");
}
