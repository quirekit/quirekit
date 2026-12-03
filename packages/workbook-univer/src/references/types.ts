/** Recognized A1 reference retaining the original endpoint and sheet spelling. */
export interface UniverFormulaReference {
  /** Complete lexed token, with any outside whitespace. */
  readonly text: string;
  /** First written sheet prefix with exclamation mark, if explicit. */
  readonly prefix: string;
  /** Decoded, normalized first sheet name for comparison. */
  readonly sheet: string | undefined;
  /** Written coordinate of the first endpoint. */
  readonly first: string;
  /** Original separator between endpoints when the token is a range. */
  readonly separator: string;
  /** Explicit second endpoint's sheet prefix if present. */
  readonly secondPrefix: string;
  /** Decoded, normalized second sheet name for comparison. */
  readonly secondSheet: string | undefined;
  /** Written location of the second endpoint, if present. */
  readonly second: string | undefined;
}
