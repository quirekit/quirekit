/** One positioned glyph before object-space transformation. */
export interface PositionedOFDGlyph {
  /** Source scalar offset shared by all glyphs of the same cluster. */
  readonly sourceIndex: number;
  /** Unicode fallback string or source cluster. */
  readonly text: string;
  /** Explicit glyph ID when CGTransform supplies one. */
  readonly glyphId?: number;
  /** Local baseline X. */
  readonly x: number;
  /** Local baseline Y. */
  readonly y: number;
}
