import type { WorkbookRange } from "../../model/types";

/** Reversible changes to disjoint merge rectangles on one worksheet. */
export interface WorkbookMergeChange {
  /** Worksheet containing the rectangles. */
  readonly sheetId: string;
  /** Rectangles available after the operation. */
  readonly added: readonly WorkbookRange[];
  /** Rectangles that were available before the operation. */
  readonly removed: readonly WorkbookRange[];
}

/** Merge or split action prepared by the workbook's shared command catalog. */
export type WorkbookMergeAction = {
  /** Creates geometry and applies the selected contents policy. */
  readonly kind: "merge";
  /** Selection partition before creating the merges. */
  readonly mode?: "range" | "rows" | "equal" | "join";
  /** Apply horizontal centering to the anchor of each rectangle. */
  readonly center?: boolean;
  /** Allow removing inputs from positions covered by a new rectangle. */
  readonly clearCovered?: boolean;
} | {
  /** Remove complete merge rectangles intersecting the selection. */
  readonly kind: "unmerge";
  /** Copy each anchor input to the cells it previously covered. */
  readonly fill?: boolean;
};
