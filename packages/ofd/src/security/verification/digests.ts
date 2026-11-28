import type { OFDDigestImplementation } from "../algorithms/types";
import type { OFDSignatureChange, OFDSignatureEntrySource } from "./types";
import type { SignatureDescription } from "./description";

/**
 * @param value - Base64 text.
 * @returns Decoded bytes, or undefined when malformed.
 */
export function decodeBase64(value: string): Uint8Array | undefined {
  try {
    return Uint8Array.from(atob(value), character => character.charCodeAt(0));
  } catch {
    return undefined;
  }
}

/**
 * @param left - Bytes.
 * @param right - Bytes.
 * @returns Whether both hold the same bytes.
 */
export function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
  return left.length === right.length && left.every((byte, index) => byte === right[index]);
}

/**
 * Recomputes the digest of every protected file and lists those that no longer match.
 * @param source - Current package.
 * @param description - Signature description.
 * @param digest - CheckMethod implementation.
 * @returns Changed and missing files in reference order.
 */
export async function compareReferences(
  source: OFDSignatureEntrySource,
  description: SignatureDescription,
  digest: OFDDigestImplementation
): Promise<OFDSignatureChange[]> {
  const changes: OFDSignatureChange[] = [];
  for (const reference of description.references) {
    const bytes = source.readEntry(reference.path);
    if (!bytes) {
      changes.push({ path: reference.path, kind: "missing" });
      continue;
    }

    const expected = decodeBase64(reference.value);

    if (!expected || !sameBytes(await digest.digest(bytes), expected)) {
      changes.push({ path: reference.path, kind: "changed" });
    }
  }
  return changes;
}
