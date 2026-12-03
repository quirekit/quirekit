import type { WorkbookConditionalStyle } from "@quirekit/workbook";

/** SpreadsheetML differential style record with additional native number formatting. */
export interface XlsxDifferentialStyle extends WorkbookConditionalStyle {
  /** Explicit absence of a fill in a color criterion. */
  readonly noFill?: true | undefined;
  /** Built-in percentage format used by a native progress column. */
  readonly progressPercent?: true | undefined;
}
