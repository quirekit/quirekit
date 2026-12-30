/** Neutral complete grapheme admitted to post-wrap spacing, independent of document and painter models. */
export interface TextSpacingGrapheme {
  /** This space reserves its advance even at a line boundary. */
  readonly fitSpace?: boolean | undefined;
  /** Complete source grapheme; internal scalar boundaries are never expanded. */
  readonly text: string;
  /** Resolved bidi embedding level, with absent values treated as left-to-right. */
  readonly level?: number | undefined;
  /** Replacement-object width; objects exclude the row from expansion. */
  readonly replacementInlineSize?: number | undefined;
}
