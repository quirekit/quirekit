/** One numeric axis of an A1 reference. */
export interface XlsxFormulaAxis {
  /** Zero-based worksheet position. */
  readonly index: number;
  /** Whether a copied formula keeps this axis fixed. */
  readonly absolute: boolean;
}

/** A cell or one endpoint of a whole-row or whole-column reference. */
export interface XlsxFormulaEndpoint {
  /** First source character in the endpoint. */
  readonly start: number;
  /** Exclusive source character boundary. */
  readonly end: number;
  /** Index of the next token. */
  readonly next: number;
  /** Worksheet row, present for a cell or a row range. */
  readonly row?: XlsxFormulaAxis | undefined;
  /** Worksheet column, present for a cell or a column range. */
  readonly column?: XlsxFormulaAxis | undefined;
}
