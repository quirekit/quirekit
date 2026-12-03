/** Supported native checkbox indexes from the workbook's feature property bag. */
export interface XlsxCheckboxStyles {
  /** Cell style indexes that carry a recognized checkbox feature. */
  readonly indexes: ReadonlySet<number>;
  /** Index in the XF complements mapper used for outgoing checkbox styles. */
  readonly complement: number;
}
