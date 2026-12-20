import type { OFDBox, OFDTextCode } from "../../../model/types";
import type { OFDSourceObject } from "../../types";
import { ofdSignatureAppearance, ofdSignatureCodes, ofdSignatureNumber } from "./normalized";

/** Prefix of compact signatures; older records store the evidence JSON itself. */
const compact = "v2:";

const normalized = "v3:";

/**
 * Hashes text to 106 bits with two independently seeded 53-bit mixes; used to compare evidence, not to secure it.
 * @param text - Evidence text.
 * @returns Lower-case base-36 digest.
 */
export function ofdEvidenceDigest(text: string): string {
  const mix = (seed: number) => {
    let h1 = 0xdeadbeef ^ seed;
    let h2 = 0x41c6ce57 ^ seed;

    for (let index = 0; index < text.length; index++) {
      const code = text.charCodeAt(index);
      h1 = Math.imul(h1 ^ code, 2654435761);
      h2 = Math.imul(h2 ^ code, 1597334677);
    }

    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };
  return `${mix(0)}${mix(0x9e3779b9)}`;
}

/**
 * @param object - Text drawing.
 * @returns Evidence of every governing field except the boundary.
 */
function contentEvidence(object: OFDSourceObject): string {
  const evidence: unknown[] = [
    object.ctm,
    object.text?.fontId,
    object.text?.size,
    object.text?.codes,
    object.text?.appearance
  ];
  if (object.text?.glyphs) {
    evidence.push(object.text.glyphs);
  }
  return JSON.stringify(evidence);
}

/**
 * Compact signature of a text drawing: a digest of its content fields and one of its boundary, so body layout can
 * accept a moved drawing whose content is unchanged.
 * @param object - Current native text object.
 * @returns Signature.
 */
export function ofdCompactSourceSignature(object: OFDSourceObject): string {
  return normalizedSignature(
    object.boundary,
    object.ctm,
    object.text?.fontId,
    object.text?.size,
    object.text?.codes,
    object.text?.appearance,
    object.text?.glyphs
  );
}

/**
 * @param boundary - Native frame.
 * @param ctm - Native transform.
 * @param font - Font ID.
 * @param size - Font size.
 * @param codes - Native character positions.
 * @param appearance - Parsed paint.
 * @param glyphs - Explicit mappings.
 * @returns Compact canonical source evidence.
 */
function normalizedSignature(
  { x, y, width, height }: OFDBox,
  ctm: readonly number[],
  font?: string,
  size?: number,
  codes?: readonly OFDTextCode[],
  appearance?: string,
  glyphs?: readonly number[]
): string {
  const content = [
    ctm.map(ofdSignatureNumber),
    font,
    size == null ? null : ofdSignatureNumber(size),
    ofdSignatureCodes(codes ?? undefined),
    ofdSignatureAppearance(appearance ?? undefined),
    glyphs ?? undefined
  ];
  return `${normalized}${ofdEvidenceDigest(JSON.stringify(content))}:${ofdEvidenceDigest(JSON.stringify([x, y, width, height].map(ofdSignatureNumber)))}`;
}

/**
 * Compares a stored signature with a drawing, accepting the evidence JSON older records stored.
 * @param stored - Stored signature.
 * @param object - Current drawing.
 * @param ignoreBoundary - Whether only content must match.
 * @returns Whether the drawing matches.
 */
export function matchesOFDSourceSignature(
  stored: string,
  object: OFDSourceObject,
  ignoreBoundary: boolean
): boolean {
  if (stored.startsWith(normalized) || stored.startsWith(compact)) {
    const current = stored.startsWith(normalized)
      ? ofdCompactSourceSignature(object)
      : `${compact}${ofdEvidenceDigest(contentEvidence(object))}:${ofdEvidenceDigest(JSON.stringify(object.boundary))}`;
    return ignoreBoundary
      ? stored.slice(0, stored.lastIndexOf(":")) === current.slice(0, current.lastIndexOf(":"))
      : stored === current;
  }
  // Older records: the evidence JSON with the boundary first.
  const legacy = JSON.stringify([
    object.boundary,
    ...(JSON.parse(contentEvidence(object)) as unknown[])
  ]);

  if (stored === legacy) {
    return true;
  }
  try {
    const expected: unknown = JSON.parse(stored);
    if (!Array.isArray(expected) || (expected.length !== 6 && expected.length !== 7)) {
      return false;
    }
    if (ignoreBoundary) {
      expected[0] = object.boundary;
    }
    if (JSON.stringify(expected) === legacy) {
      return true;
    }

    const [box, ctm, font, size, codes, appearance, glyphs] = expected;
    // Older full evidence can be compared at the same precision. An older digest alone cannot be expanded.
    return (
      normalizedSignature(box, ctm, font, size, codes, appearance, glyphs) ===
      ofdCompactSourceSignature(object)
    );
  } catch {
    return false;
  }
}
