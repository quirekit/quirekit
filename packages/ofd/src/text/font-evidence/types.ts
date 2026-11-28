/** Identity and character mapping of one embedded standalone font face. */
export interface OFDFontEvidence {
  /** SHA-256 of the complete font bytes, including its subset glyph numbering. */
  readonly digest: string;
  /** Exclusive upper bound of valid glyph IDs. */
  readonly glyphCount: number;
  /** Default cmap glyph ID for each Unicode scalar of the requested text. */
  readonly glyphs: readonly number[];
  /** Header ascent as a fraction of the em, as text editing lays lines out with. */
  readonly ascent: number;
  /** Header descent as a positive fraction of the em. */
  readonly descent: number;
  /** Advance of each requested scalar's default glyph as a fraction of the em. */
  readonly advances: readonly number[];
}
