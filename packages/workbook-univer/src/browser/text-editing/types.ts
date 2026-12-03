import type { WorkbookAddress, WorkbookTextCell, WorkbookTextStyle, WorkbookValidationDefinition } from "@quirekit/workbook";

/** Canonical basis captured at the beginning of a native grid edit. */
export interface GridTextEditBasis {
  /** Logical cell that owns the native input. */
  readonly cell: WorkbookAddress;
  /** Revision whose contents and permissions opened this editor. */
  readonly revision: number;
  /** Input semantics of the active range rule. */
  readonly validation: WorkbookValidationDefinition["type"] | undefined;
  /** Cell font inherited by unformatted characters. */
  readonly font: WorkbookTextStyle;
  /** Native Text format treats new typed formulas and numbers as literal strings. */
  readonly textFormat: boolean;
  /** Existing string when the user opened it for direct editing. */
  readonly text?: WorkbookTextCell | undefined;
}
