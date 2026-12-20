import { OFDSourceError } from "../error";
import { ofdNamespace, sourceChild } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { parseSourceDeltas } from "./placement";

/** One parsed one-to-one CGTransform and the TextCode that follows it. */
interface SourceGlyphMapping {
  /** Index of the TextCode the mapping precedes, or -1 when no TextCode follows it. */
  readonly code: number;
  /** First mapped scalar, counted as the attribute states it. */
  readonly start: number;
  /** Mapped glyph IDs, one per scalar. */
  readonly glyphs: readonly number[];
}

/**
 * Parses each supported mapping together with the TextCode it precedes.
 * @param node - Native text object.
 * @returns Mappings in document order.
 */
export function readMappings(node: SourceElement): SourceGlyphMapping[] {
  const result: SourceGlyphMapping[] = [];
  let pending: { start: number; glyphs: number[] }[] = [];
  let code = 0;

  for (const child of node.children) {
    if (child.namespace !== ofdNamespace) {
      continue;
    }
    if (child.localName === "TextCode") {
      result.push(...pending.map(mapping => ({ ...mapping, code })));
      pending = [];
      code++;
    } else if (child.localName === "CGTransform") {
      pending.push(readMapping(child));
    }
  }

  result.push(...pending.map(mapping => ({ ...mapping, code: -1 })));
  return result;
}

/**
 * Validates one mapping as a one-to-one run of glyph IDs.
 * @param mapping - CGTransform element.
 * @returns Its start and glyph IDs.
 */
function readMapping(mapping: SourceElement): { start: number; glyphs: number[] } {
  const glyphNode = sourceChild(mapping, "Glyphs");

  if (
    [...mapping.attributes.keys()].some(
      name => !["CodePosition", "CodeCount", "GlyphCount"].includes(name)
    ) ||
    mapping.children.length !== 1 ||
    !glyphNode ||
    glyphNode.namespace !== ofdNamespace ||
    glyphNode.children.length ||
    glyphNode.attributes.size
  ) {
    throw new OFDSourceError("Extended CGTransform metadata requires a dedicated glyph editor.");
  }

  const start = Number(mapping.attributes.get("CodePosition")?.value);
  const codes = Number(mapping.attributes.get("CodeCount")?.value ?? 1);
  const glyphCount = Number(mapping.attributes.get("GlyphCount")?.value ?? 1);
  const value = glyphNode.text.trim();
  const glyphs = value ? parseSourceDeltas(value)! : [];

  if (
    !Number.isSafeInteger(start) ||
    start < 0 ||
    !Number.isSafeInteger(codes) ||
    codes <= 0 ||
    codes !== glyphCount ||
    glyphs.length !== codes ||
    glyphs.some(id => !Number.isSafeInteger(id) || id < 0)
  ) {
    throw new OFDSourceError(
      "CGTransform requires complete one-to-one character mappings for editing."
    );
  }
  return { start, glyphs: [...glyphs] };
}
