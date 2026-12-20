import type { WorkbookRange } from "@quirekit/workbook";

/** One displayed rectangle whose visible records differ from a normal worksheet range. */
export interface QuireAiWorkbookViewSelection {
  /** Extent on screen. These coordinates must never be used as an edit target. */
  readonly displayRange: WorkbookRange;
  /** Distinct zero-based worksheet rows, in screen order. Empty when no safe mapping exists. */
  readonly rows: readonly number[];
  /** @returns Whether the same private sort and visibility masks are still active. */
  isCurrent(): boolean;
}

/** Request-owned coordinates for reads, ordered fills and replacements. */
export interface CapturedWorkbookView extends QuireAiWorkbookViewSelection {
  /** Worksheet columns that the native visible-only fill would include. */
  readonly columns: readonly number[];
  /** Only the special selection resolver may use this reference. */
  readonly ref: string;
  /** Smallest physical rectangle enclosing the visible records, never granted as a normal range. */
  readonly enclosure: WorkbookRange | null;
}
