import type { WorkbookRange } from "../../model/types";
import type { WorkbookCellFont } from "../types";
import type { createWorkbookSelectionVisibility } from "./visibility";

/** Visibility captured with the inherited format indexes. */
export type WorkbookSelectionVisibility = ReturnType<ReturnType<typeof createWorkbookSelectionVisibility>>;

/** Difference from inherited presentation at one physical position. */
export interface WorkbookStyleDelta<Totals> {
  /** Zero-based row. */
  readonly row: number;
  /** Zero-based column. */
  readonly column: number;
  /** Additive change to the rectangle totals. */
  readonly totals: Totals;
}

/** One sortable property of the direct cell font or fill. */
export type FontSelectionField = keyof WorkbookCellFont;

/** Positions and changes contributing to one font or fill value. */
export interface FontSelectionCategory {
  /** Styled rows carrying this value, in row order. */
  readonly rows: number[];
  /** Styled columns carrying this value, in column order. */
  readonly columns: number[];
  /** Signed cell counts relative to the inherited value. */
  readonly deltas: WorkbookStyleDelta<number>[];
  /** Retained sparse aggregate built on demand. */
  sum?: (range: WorkbookRange, result: number) => number;
}
