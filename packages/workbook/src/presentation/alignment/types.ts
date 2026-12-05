/** Sums of alignment codes and indentation levels, paired with their squares. */
export type AlignmentTotals = [horizontal: number, horizontalSquared: number, vertical: number, verticalSquared: number,
  indent: number, indentSquared: number];

/** A cell starts a centered span, extends another value's span, or ends continuity. */
export type WorkbookCenteredTextRole = "anchor" | "blank" | "stop";

/** One anchor and its contiguous display interval in the same worksheet row. */
export interface WorkbookCenteredTextSpan {
  /** The column owning the value and its style. */
  readonly startColumn: number;
  /** The last blank in the span, or the anchor itself. */
  readonly endColumn: number;
}
