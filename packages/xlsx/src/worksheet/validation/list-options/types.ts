import type { WorkbookListValidationDefinition } from "@quirekit/workbook";

/** Optional settings recorded separately from the standard validation list. */
export type XlsxListOptions = Pick<WorkbookListValidationDefinition, "multiple" | "optionColors">;

/** Portable metadata and its association with a standard worksheet validation entry. */
export interface XlsxListOptionsRecord {
  /** Native target addresses. */
  readonly targets: string;
  /** Native source expression. */
  readonly formula: string;
  /** Extra behaviors of the standard list. */
  readonly settings: XlsxListOptions;
}
