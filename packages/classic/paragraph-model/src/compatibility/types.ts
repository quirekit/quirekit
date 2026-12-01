/** Document-level paragraph compatibility decisions; absence retains producer defaults. */
export interface WordParagraphCompatibility {
  /** Whether ordinary spaces at a line end participate in wrapping. */
  readonly wrapTrailSpaces?: boolean | undefined;
  /** Explicit document character-spacing mode used for East Asian text. */
  readonly characterSpacingControl?: "doNotCompress" | "compressPunctuation" | "compressPunctuationAndJapaneseKana" | undefined;
  /** Whether Shift+Enter lines must remain naturally spaced under justification. */
  readonly doNotExpandShiftReturn?: boolean | undefined;
  /** Whether a paragraph mark after a page break moves to the next page instead of staying on the break's line. */
  readonly splitPgBreakAndParaMark?: boolean | undefined;
}
