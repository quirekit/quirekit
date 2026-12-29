import { subsetWithHarfBuzz } from "./runtime";
import { encodeCatalogProgram } from "./cff/embedding";
import { copyFontBytes, detectSfntType, normalizeCodePoints } from "./sfnt";
import type { OFDFontSubsetOptions } from "./types";
import { validateSubset } from "./validation";

/**
 * Creates a standalone source-flavor-preserving subset for OFD embedding.
 *
 * The subset keeps an intrinsic Unicode cmap instead of relying on the
 * external character maps available to PDF font programs. Source and result
 * are reopened with an independent parser, and every demanded glyph must
 * preserve its advance, bounds, and vector path.
 *
 * @param data - Complete TrueType or OpenType font bytes.
 * @param options - Requested Unicode coverage and optional table policy.
 * @returns Validated standalone TrueType or OpenType subset bytes.
 */
export async function subsetOFDFont(
  data: Uint8Array | ArrayBuffer,
  options: OFDFontSubsetOptions
): Promise<Uint8Array> {
  return (await subsetWithEvidence(data, options)).bytes;
}

/** @param data - Standalone source program.
 * @param options - Required characters, glyphs and retention options.
 * @returns Subset bytes and the existing independent parse for archive checks.
 */
export async function subsetWithEvidence(data: Uint8Array | ArrayBuffer, options: OFDFontSubsetOptions) {
  const source = copyFontBytes(data);
  const sourceType = detectSfntType(source);

  if (!sourceType) {
    throw new TypeError("OFD font subsetting requires complete TrueType or OpenType bytes.");
  }

  const codePoints = normalizeCodePoints(options.codePoints);
  const preserveHinting = options.preserveHinting ?? false;
  const preserveKerning = options.preserveKerning ?? false;
  const glyphIds = normalizeGlyphIds(options.glyphIds ?? []);
  const retainGlyphIds = options.retainGlyphIds ?? false;

  // Retained indices must start with the desired charset, so a second archive pass
  // can reproduce the exact subset without a second postprocessing step.
  const input = sourceType === "otf" && retainGlyphIds ? encodeCatalogProgram(source, source) : source;
  let subset: Uint8Array;

  try {
    subset = new Uint8Array(await subsetWithHarfBuzz(
      input,
      codePoints,
      preserveHinting,
      preserveKerning,
      { ids: glyphIds, retain: retainGlyphIds },
      options.preserveNames ?? false
    ));
  } catch (error) {
    throw new TypeError("The OFD font subset could not be encoded.", {
      cause: error
    });
  }

  if (sourceType === "otf" && !retainGlyphIds) subset = encodeCatalogProgram(source, subset);
  const face = validateSubset(source, subset, sourceType, codePoints, retainGlyphIds ? glyphIds : []);
  return { bytes: subset, face };
}

/**
 * @param values - Requested glyph IDs.
 * @returns Sorted unique IDs; throws for a value that is not a glyph index.
 */
function normalizeGlyphIds(values: Iterable<number>): number[] {
  const ids = [...new Set(values)];
  if (ids.some(id => !Number.isInteger(id) || id < 0 || id > 0xffff)) {
    throw new TypeError("OFD font subset glyph IDs must be integers from 0 to 65535.");
  }
  return ids.sort((left, right) => left - right);
}
