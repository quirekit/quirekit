import { create, type Font, type FontCollection } from "fontkit";
import { resolveSourceLocation } from "../archive";
import type { IndexedSourceObject, SourceBase } from "../model/types";
import { sourceResources } from "../resources/read";
import { sourceChild } from "../xml/parse";

/** Default cmap lookup of a code point. */
export type SourceCmap = (codePoint: number) => number;

const parsed = new WeakMap<Uint8Array, SourceCmap | null>();

/**
 * Resolves the default cmap of an embedded font visible to an object, so a writer can tell whether explicit glyph
 * IDs add anything a reader would not derive itself.
 * @param base - Source graph whose resources are in effect.
 * @param entry - Object whose page scopes the resource lookup.
 * @param fontId - Referenced font resource ID.
 * @returns The cmap lookup, or undefined for logical, missing, unparsable or collection fonts.
 */
export function sourceFontCmap(
  base: SourceBase,
  entry: IndexedSourceObject,
  fontId: string
): SourceCmap | undefined {
  const data = sourceFontBytes(base, entry, fontId);
  if (!data) {
    return undefined;
  }
  if (!parsed.has(data)) {
    parsed.set(data, parse(data));
  }
  return parsed.get(data) ?? undefined;
}

/**
 * Reads internal immutable bytes in the object's actual resource scope.
 * @param base - Source graph.
 * @param entry - Scope owner.
 * @param fontId - Native resource ID.
 * @returns Embedded bytes, or undefined for a logical or missing font.
 */
export function sourceFontBytes(
  base: SourceBase,
  entry: IndexedSourceObject,
  fontId: string
): Uint8Array | undefined {
  const resource = sourceResources(base, entry).get(String(Number(fontId)));
  const file =
    resource?.node.localName === "Font"
      ? sourceChild(resource.node, "FontFile")?.text.trim()
      : undefined;
  const data = file ? base.entries.get(resolveSourceLocation(resource!.base, file)) : undefined;
  return data;
}

/**
 * Parses one font face for cmap lookups.
 * @param data - Embedded font bytes.
 * @returns Lookup, or null when the bytes are not one parsable face.
 */
function parse(data: Uint8Array): SourceCmap | null {
  let face: Font | FontCollection;

  try {
    face = create(data as unknown as Parameters<typeof create>[0]);
  } catch {
    return null;
  }
  if ("fonts" in face) {
    return null;
  }

  const font = face;
  return codePoint => font.glyphForCodePoint(codePoint).id;
}
