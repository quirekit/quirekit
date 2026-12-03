import type { WorkbookRange } from "../../../model/types";
import type { WorkbookAxisSplice } from "../../../structure/types";

/** A complete, authorized target insertion with its source in the prior coordinate space. */
export interface WorkbookAxisCopyPlan {
  /** Existing complete rows or columns to clone. */
  readonly source: WorkbookRange;
  /** Empty destination band immediately after opening the insertion. */
  readonly destination: WorkbookRange;
  /** Structural change, including any captured native appearance. */
  readonly splice: WorkbookAxisSplice;
  /** Tail written by the splice. Other formula and rule writes are authorized separately. */
  readonly scope: WorkbookRange;
}
