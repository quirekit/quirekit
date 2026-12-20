import { createFont } from "fonteditor-core";
import { type OFDFontInput, normalizeOFDFont } from "./font-normalize";
import { validateStandaloneFont, detectFontInputType, copyFontBytes, toArrayBuffer } from "./formats";

/**
 * Combines installed Unicode shards belonging to one physical face.
 *
 * @param assets - Complete face assets in deterministic provider order.
 * @returns One independently readable sfnt face covering the union of shards.
 */
export async function mergeOFDFontFaces(assets: Iterable<OFDFontInput>): Promise<Uint8Array> {
  const normalized: Uint8Array[] = [];
  for (const asset of assets) {
    normalized.push(await normalizeOFDFont(asset));
  }
  if (normalized.length === 0) {
    throw new TypeError("OFD font merging requires at least one face asset.");
  }
  if (normalized.length === 1) {
    return normalized[0]!;
  }

  let encoded: ArrayBuffer | Uint8Array;

  try {
    const base = readEditableFont(normalized[0]!);
    // All inputs are assets of one installed face. Preserve their common em
    // scale while unioning Unicode-addressable glyphs in provider order.
    for (const shard of normalized.slice(1)) {
      base.merge(readEditableFont(shard), { scale: 1 });
    }

    deduplicateMergedUnicodeMappings(base);
    encoded = base.write({
      type: "ttf",
      toBuffer: false,
      hinting: false,
      kerning: false
    }) as ArrayBuffer | Uint8Array;
  } catch (error) {
    throw new TypeError("The installed OFD font shards could not be merged.", {
      cause: error
    });
  }

  const merged = copyFontBytes(encoded);
  validateStandaloneFont(merged);
  return merged;
}

/**
 * Removes repeated cmap assignments introduced by same-face shard merging.
 *
 * Google Fonts CJK shards repeat a small shared glyph set such as `A`, `B`,
 * and `C` even though their declared CSS Unicode ranges are otherwise
 * disjoint. `fonteditor-core` correctly rejects a font when two glyph records
 * claim the same scalar, so the first deterministic shard keeps each mapping
 * and later shard mappings become unencoded glyphs. The renderer's
 * final Unicode subset removes those unreferenced outlines.
 *
 * @param font - Merged editable face in provider order.
 */
function deduplicateMergedUnicodeMappings(font: ReturnType<typeof createFont>): void {
  const seen = new Set<number>();
  for (const glyph of font.get().glyf) {
    if (!glyph.unicode) {
      continue;
    }
    glyph.unicode = glyph.unicode.filter(codePoint => {
      if (seen.has(codePoint)) {
        return false;
      }
      seen.add(codePoint);
      return true;
    });
  }
}

/**
 * Reads one normalized face into the editable font representation.
 *
 * @param data - Normalized standalone bytes.
 * @returns Editable font.
 */
function readEditableFont(data: Uint8Array) {
  const type = detectFontInputType(data);
  if (type !== "ttf" && type !== "otf") {
    throw new TypeError("Normalized OFD font is not an sfnt face.");
  }
  return createFont(toArrayBuffer(data), {
    type,
    hinting: false,
    kerning: false,
    compound2simple: true
  });
}
