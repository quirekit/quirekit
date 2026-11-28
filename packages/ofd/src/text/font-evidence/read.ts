import { create, type Font } from "fontkit";
import { digestOFDBytes } from "../../resources/digest";
import type { OFDFontEvidence } from "./types";

const faces = new WeakMap<Uint8Array, { readonly face: Font; readonly digest: string }>();

/**
 * Inspects immutable font bytes without conflating a full face and a renumbered subset.
 * @param data - Complete standalone font bytes; callers must not mutate them while in use.
 * @param text - Characters whose default glyph mapping is requested.
 * @returns Byte identity, glyph range and scalar mapping; throws for invalid or collection fonts.
 */
export function inspectOFDFont(data: Uint8Array, text = ""): OFDFontEvidence {
  let cached = faces.get(data);

  if (!cached) {
    const face = create(data as unknown as Parameters<typeof create>[0]);
    if ("fonts" in face) {
      throw new Error("Font evidence requires one standalone face.");
    }

    cached = { face, digest: digestOFDBytes(data) };
    faces.set(data, cached);
  }

  const { face } = cached;
  return Object.freeze({
    digest: cached.digest,
    glyphCount: face.numGlyphs,
    ascent: face.ascent / face.unitsPerEm,
    descent: Math.max(0, -face.descent / face.unitsPerEm),
    glyphs: Object.freeze(
      Array.from(text, character => cached!.face.glyphForCodePoint(character.codePointAt(0)!).id)
    ),
    advances: Object.freeze(
      Array.from(
        text,
        character =>
          cached!.face.glyphForCodePoint(character.codePointAt(0)!).advanceWidth / face.unitsPerEm
      )
    )
  });
}
