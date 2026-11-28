import { DerReader } from "../../der/reader";
import type { DerNode } from "../../der/types";
import type { OFDSealSignerList, SignedValueEvidence } from "./types";

/**
 * Reads seal identity and the maker's signature. Versions 4 and 5 sign the seal information alone; version 1 signs
 * the sequence of seal information, maker certificate and algorithm, re-encoded without the signature.
 * @param reader - Value reader.
 * @param node - SESeal.
 * @param version - Structure version.
 * @returns Seal facts; unreadable optional parts are omitted rather than failing the signer check.
 */
export function readSeal(reader: DerReader, node: DerNode, version: number): SignedValueEvidence["seal"] {
  try {
    const parts = reader.children(node, 48);
    const info = reader.children(parts[0], 48);
    const property = reader.children(info[2], 48);
    // The property ends with creation, validity start and validity end in every version.
    const times = property.slice(-3).every(node => node.tag === 23 || node.tag === 24)
      ? property.slice(-3).map(node => reader.text(node))
      : [];
    const signers = signerList(reader, version === 1 ? property[2] : property[3]);
    const facts = {
      id: reader.text(info[1]),
      name: reader.text(property[1]),
      ...(times.length ? { createdAt: times[0]!, validFrom: times[1]!, validTo: times[2]! } : {}),
      ...(signers ? { signers } : {})
    };

    if (version === 1) {
      const sign = reader.children(parts[1], 48);
      const message = sequence(
        reader.encoded(parts[0]!),
        reader.encoded(sign[0]!),
        reader.encoded(sign[1]!)
      );
      return Object.freeze({
        ...facts,
        maker: {
          algorithm: reader.oid(sign[1]),
          certificate: reader.octets(sign[0]),
          message,
          signature: reader.bits(sign[2])
        }
      });
    }
    const timestamp = sealTimestamp(reader, parts[4]);
    return Object.freeze({
      ...facts,
      maker: {
        algorithm: reader.oid(parts[2]),
        certificate: reader.octets(parts[1]),
        message: reader.encoded(parts[0]!),
        signature: reader.bits(parts[3])
      },
      ...(timestamp ? { timestamp } : {})
    });
  } catch {
    return undefined;
  }
}

/**
 * Reads the seal's optional `timeStamp [1] BIT STRING` (GM/T 0031-2025 version 5), written explicitly around a BIT
 * STRING (or an OCTET STRING, as for the signature's `[0]`) or as an implicit primitive.
 * @param reader - Value reader.
 * @param node - Fifth element of `SESeal`.
 * @returns Token bytes, or undefined when absent or unreadable.
 */
function sealTimestamp(reader: DerReader, node: DerNode | undefined): Uint8Array | undefined {
  try {
    if (node?.tag === 161) {
      const inner = reader.children(node)[0];
      return inner?.tag === 3 ? reader.bits(inner) : inner ? reader.content(inner) : undefined;
    }
    // Implicit tagging keeps the BIT STRING's leading unused-bits octet.
    return node?.tag === 129 ? reader.content(node).subarray(1) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Reads the seal's signer list: version 1 lists certificates; versions 4 and 5 choose between certificates and
 * `CertDigestObj { type PrintableString, value OCTET STRING }` digests (GB/T 38540 6.1.2.4).
 * @param reader - Value reader.
 * @param node - `certList`.
 * @returns The list, or undefined when it cannot be read.
 */
function signerList(reader: DerReader, node: DerNode | undefined): OFDSealSignerList | undefined {
  try {
    const items = reader.children(node, 48);
    if (items.every(item => item.tag === 4)) {
      return Object.freeze({ certificates: Object.freeze(items.map(item => reader.octets(item))) });
    }
    return Object.freeze({
      digests: Object.freeze(
        items.map(item => {
          const [type, value] = reader.children(item, 48);
          return Object.freeze({ algorithm: reader.text(type), value: reader.octets(value) });
        })
      )
    });
  } catch {
    return undefined;
  }
}

/**
 * @param parts - Complete encodings.
 * @returns DER SEQUENCE around them.
 */
function sequence(...parts: Uint8Array[]): Uint8Array {
  const content = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  parts.reduce((offset, part) => {
    content.set(part, offset);
    return offset + part.length;
  }, 0);
  const length = content.length;
  const head =
    length < 128
      ? [length]
      : length < 256
        ? [129, length]
        : length < 65536
          ? [130, length >> 8, length & 255]
          : [131, length >> 16, (length >> 8) & 255, length & 255];
  const out = new Uint8Array(1 + head.length + length);
  out.set([48, ...head]);
  out.set(content, 1 + head.length);
  return out;
}
