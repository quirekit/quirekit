import { digestOFDBytes } from "../../../resources/digest";
import { validateSfntTableDirectory } from "../sfnt";
import { repackSubset, view } from "../truetype/repack";
import { identityCharset } from "./charset";

/** Exact regular face distributed in the workspace catalog. */
export const catalogHansRegularDigest = "7db3c634bbd0301b3082a80ffcac2f422e8ef9ce0730f8b279c3e8f756598f68";
// Only these full faces preserve glyph identity and measurements across CID re-encoding.
const embeddedFaces = new Map([
  [catalogHansRegularDigest, "ecd7e50415988e160b6108cbcab62437e2c62b06bf5c14197c9de59a92bc9539"],
  ["9e7729ef993ca4c647882f798644f4bbf6da69bd822eac593fc68717dd6c8e2a",
    "7ea5ca6f3c00234842eafd2c989ec7a38e9792bca3e0d99c0bf392452dcc773c"]
]);
const catalog = new Set([...embeddedFaces.keys(), ...embeddedFaces.values()]);

/**
 * Compare measurement evidence without changing either resource's byte digest.
 * Unknown programs and all subsets must match byte for byte.
 * @param measured - Font digest associated with the saved glyphs.
 * @param embedded - Digest of the program currently bound to the drawing.
 * @returns Whether the measured glyph indices and advances can be reused.
 */
export function matchesOFDFontEvidence(measured: string, embedded: string | undefined): boolean {
  return embedded !== undefined && (
    measured === embedded || embeddedFaces.get(measured) === embedded || embeddedFaces.get(embedded) === measured
  );
}

/**
 * Encode bundled Adobe-Identity faces for readers that look up CID by glyph index.
 * Names, Unicode, glyph indices, metrics, outlines and hinting stay untouched. A name match
 * never authorizes changes to a different font or a previously supplied arbitrary subset.
 * @param program - Full face to embed or the subset just compiled for this document.
 * @param digest - Fingerprint of the full input face before subsetting.
 * @returns Program for the new OFD resource only.
 */
export function encodeCatalogFont(program: Uint8Array, digest: string): Uint8Array {
  if (!catalog.has(digest)) return program;
  const tables = new Map(validateSfntTableDirectory(program));
  const count = view(tables.get("maxp")!).getUint16(4);
  tables.set("CFF ", identityCharset(tables.get("CFF ")!, count));
  return repackSubset(program, tables);
}

/** @param source - Original input to subsetting.
 * @param program - Full source before stable-index extraction, or a newly renumbered subset.
 * @returns Bytes to verify against the original mappings and outlines.
 */
export function encodeCatalogProgram(source: Uint8Array, program: Uint8Array): Uint8Array {
  if (source.length !== 8364644 && source.length !== 8607960) return program;
  return encodeCatalogFont(program, digestOFDBytes(source));
}
