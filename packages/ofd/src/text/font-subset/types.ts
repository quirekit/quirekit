/** A verified archival subset and provenance for any tables generated only for that copy. */
export interface OFDArchiveFontSubset {
  /** Standalone font in the original glyph numbering. */
  readonly data: Uint8Array;
  /** Tables absent from the producer's font and generated from document evidence. */
  readonly generated: readonly ("cmap" | "post")[];
}

/** Options for creating one portable Unicode-preserving font subset. */
export interface OFDFontSubsetOptions {
  /** Unicode scalar values that must remain addressable through the subset cmap. */
  readonly codePoints: Iterable<number>;
  /** Whether TrueType hinting programs should be preserved; defaults to false. */
  readonly preserveHinting?: boolean;
  /** Whether kerning/layout data should be preserved; defaults to false. */
  readonly preserveKerning?: boolean;
  /** Whether to preserve all original naming records, including notices. */
  readonly preserveNames?: boolean;
  /** Glyph IDs that must remain, such as those text objects address through glyph transforms. */
  readonly glyphIds?: Iterable<number>;
  /**
   * Whether glyph IDs keep their source numbering, so content addressing glyphs by ID stays valid; dropped glyphs
   * become empty. Defaults to false, which renumbers the kept glyphs densely.
   */
  readonly retainGlyphIds?: boolean;
}

/** Standalone sfnt outline flavor accepted by OFD embedding. */
export type OFDSfntType = "otf" | "ttf";
