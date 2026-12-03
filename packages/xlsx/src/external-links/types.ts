/** Owned native parts for one workbook link, in formula ordinal order. */
export interface XlsxExternalLinkParts {
  /** Relationship from the workbook to the cache part. */
  readonly id: string;
  /** Cache part inside the destination archive. */
  readonly path: string;
  /** Relationship from the cache part to the source file. */
  readonly targetId: string;
}
