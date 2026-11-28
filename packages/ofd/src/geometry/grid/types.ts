/** Rectangular coverage of physical grid tracks, independent of document semantics. */
export interface OFDGridCellBounds {
  /** Zero-based first row. */
  readonly row: number;
  /** Zero-based first column. */
  readonly column: number;
  /** Covered rows; omitted means one. */
  readonly rowSpan?: number;
  /** Covered columns; omitted means one. */
  readonly columnSpan?: number;
}
