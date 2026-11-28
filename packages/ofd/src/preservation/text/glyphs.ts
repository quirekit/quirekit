import { OFDSourceError } from "../error";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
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
 * Reads complete one-to-one character mappings without interpreting complex clusters.
 * A mapping applies to the TextCode that follows it and its CodePosition counts within that TextCode
 * (GB/T 33190-2016 11.4). Two older forms stay readable: mappings after the last TextCode, and mappings
 * that all precede the first TextCode, both counted across the whole object.
 * @param node - Native text object.
 * @param counts - Unicode scalar count of each TextCode in order.
 * @returns Explicit glyph IDs for the whole object, or undefined when the source uses the font cmap.
 */
export function readSourceGlyphs(
  node: SourceElement,
  counts: readonly number[]
): readonly number[] | undefined {
  const mappings = readMappings(node);
  if (!mappings.length) {
    return undefined;
  }

  const total = counts.reduce((sum, count) => sum + count, 0);
  const offsets = counts.map((_count, index) =>
    counts.slice(0, index).reduce((sum, count) => sum + count, 0)
  );
  const relative = mappings.every(
    mapping => mapping.code >= 0 && mapping.start + mapping.glyphs.length <= counts[mapping.code]!
  );
  const global = mappings.every(mapping => mapping.code <= 0);

  if (!relative && !global) {
    throw new OFDSourceError(
      "CGTransform requires complete one-to-one character mappings for editing."
    );
  }

  const result: number[] = Array(total);

  for (const mapping of mappings) {
    const start = relative ? offsets[mapping.code]! + mapping.start : mapping.start;
    if (
      start + mapping.glyphs.length > total ||
      mapping.glyphs.some((_id, index) => result[start + index] !== undefined)
    ) {
      throw new OFDSourceError(
        "CGTransform requires complete one-to-one character mappings for editing."
      );
    }
    mapping.glyphs.forEach((id, index) => {
      result[start + index] = id;
    });
  }
  if (Array.from(result).some(id => id === undefined)) {
    throw new OFDSourceError("Partial CGTransform mappings require a dedicated glyph editor.");
  }
  return Object.freeze(result);
}

/**
 * Parses each supported mapping together with the TextCode it precedes.
 * @param node - Native text object.
 * @returns Mappings in document order.
 */
function readMappings(node: SourceElement): SourceGlyphMapping[] {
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

/**
 * Copies caller-owned glyph evidence aligned with Unicode scalars.
 * @param glyphs - New complete glyph sequence.
 * @param count - Required Unicode scalar count.
 * @returns Immutable validated IDs.
 */
export function copySourceGlyphs(glyphs: readonly number[], count: number): readonly number[] {
  if (
    !Array.isArray(glyphs) ||
    glyphs.length !== count ||
    Array.from(glyphs).some(id => !Number.isSafeInteger(id) || id < 0)
  ) {
    throw new OFDSourceError("Glyph IDs must match the replacement Unicode scalar count.");
  }
  return Object.freeze([...glyphs]);
}

/**
 * Serializes one standard one-to-one mapping per TextCode, each written before the TextCode it maps.
 * @param prefix - Namespace prefix including its colon, or empty.
 * @param glyphs - Complete scalar-aligned IDs of the object.
 * @param counts - Unicode scalar count of each TextCode in order.
 * @returns Mapping XML to place before each TextCode; empty for TextCodes without characters.
 */
export function serializeSourceGlyphs(
  prefix: string,
  glyphs: readonly number[],
  counts: readonly number[]
): string[] {
  let start = 0;
  return counts.map(count => {
    const part = glyphs.slice(start, (start += count));
    return part.length
      ? `<${prefix}CGTransform CodePosition="0" CodeCount="${part.length}" GlyphCount="${part.length}">` +
          `<${prefix}Glyphs>${part.join(" ")}</${prefix}Glyphs></${prefix}CGTransform>`
      : "";
  });
}

/**
 * Replaces only glyph-mapping intervals while preserving other source children.
 * @param node - Original text object.
 * @param glyphs - Complete new scalar-aligned IDs, empty to remove every mapping.
 * @param counts - Unicode scalar count of each saved TextCode in order.
 * @param edits - Original-coordinate lexical edits.
 */
export function editSourceGlyphs(
  node: SourceElement,
  glyphs: readonly number[],
  counts: readonly number[],
  edits: SourceEdit[]
): void {
  for (const child of sourceChildren(node, "CGTransform")) {
    edits.push({ start: child.outerStart, end: child.outerEnd, value: "" });
  }
  if (!glyphs.length) {
    return;
  }

  const prefix = node.name.includes(":") ? node.name.split(":")[0] + ":" : "";
  const values = serializeSourceGlyphs(prefix, glyphs, counts);
  sourceChildren(node, "TextCode").forEach((child, index) => {
    if (values[index]) {
      edits.push({ start: child.outerStart, end: child.outerStart, value: values[index]! });
    }
  });
}

/**
 * Tells whether explicit glyph IDs repeat the font's default cmap glyph of every character, so a reader using
 * the cmap draws the same glyphs without a mapping.
 * @param texts - TextCode contents in order.
 * @param glyphs - Complete scalar-aligned IDs.
 * @param cmap - Default glyph ID of a code point in the referenced embedded font.
 * @returns Whether every ID equals its cmap glyph.
 */
export function sourceGlyphsMatchCmap(
  texts: readonly string[],
  glyphs: readonly number[],
  cmap: (codePoint: number) => number
): boolean {
  const characters = texts.flatMap(text => Array.from(text));
  return (
    characters.length === glyphs.length &&
    characters.every((character, index) => cmap(character.codePointAt(0)!) === glyphs[index])
  );
}
