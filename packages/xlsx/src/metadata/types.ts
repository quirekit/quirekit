/** Origin of a supported dynamic cell metadata record. */
export interface XlsxDynamicArrayMetadata {
  /** Native cellMetadata indexes consumed by dynamic source cells. */
  readonly indexes: ReadonlySet<number>;
  /** Whether the metadata part only contains dynamic array records. */
  readonly exclusive: boolean;
}
