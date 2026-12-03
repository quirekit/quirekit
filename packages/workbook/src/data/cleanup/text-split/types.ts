/** Parsed records before retained fields are mapped to destination cells. */
export interface WorkbookSplitRows {
  /** Original rows with their extracted values, ordered by worksheet coordinates. */
  readonly rows: readonly { readonly row: number; readonly fields: readonly (string | null)[] }[];
  /** Number of fields before any skipped columns are removed. */
  readonly fieldCount: number;
  /** Names before applying field mappings, when supplied by the extraction. */
  readonly fieldNames?: readonly string[] | undefined;
  /** Delimiter variants that automatic splitting used. */
  readonly detectedDelimiters?: readonly string[] | undefined;
}
