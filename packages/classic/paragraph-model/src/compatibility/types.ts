/** Document-level paragraph compatibility decisions; absence retains producer defaults. */
export interface WordParagraphCompatibility {
  /** Whether ordinary spaces at a line end participate in wrapping. */
  readonly wrapTrailSpaces?: boolean | undefined;
  /** Whether a text underline covers trailing spaces (`w:ulTrailSpace`). */
  readonly ulTrailSpace?: boolean | undefined;
  /** Explicit document character-spacing mode used for East Asian text. */
  readonly characterSpacingControl?: "doNotCompress" | "compressPunctuation" | "compressPunctuationAndJapaneseKana" | undefined;
  /** Whether adjacent full-width marks keep their full widths. */
  readonly noPunctuationKerning?: boolean | undefined;
  /** Whether spaces beside East Asian text and in rows are half an em wide. */
  readonly balanceSingleByteDoubleByteWidth?: boolean | undefined;
  /** Whether Shift+Enter lines must remain naturally spaced under justification. */
  readonly doNotExpandShiftReturn?: boolean | undefined;
  /** Whether a paragraph mark after a page break moves to the next page instead of staying on the break's line. */
  readonly splitPgBreakAndParaMark?: boolean | undefined;
  /** Whether paragraphs in table cells also follow the section line grid. */
  readonly adjustLineHeightInTable?: boolean | undefined;
  /** Whether lines leave out the gap fonts ask for between lines. */
  readonly noLeading?: boolean | undefined;
  /** Word compatibility mode read from the settings part; absent means Word's default of 12. */
  readonly compatibilityMode?: number | undefined;
}
