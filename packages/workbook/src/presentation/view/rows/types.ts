import type { WorkbookAddress, WorkbookRange } from "../../../model/types";

/** Bidirectional placement of independently ordered row segments in one worksheet. */
export interface WorkbookRowProjection {
  /** @param cell - Display position. @returns The corresponding canonical cell. */
  source(cell: WorkbookAddress): WorkbookAddress;
  /** @param cell - Canonical cell. @returns The visible position for that record. */
  display(cell: WorkbookAddress): WorkbookAddress;
  /** @param range - Display rectangle. @returns Exact source coverage, split only as the permutation requires. */
  sourceAreas(range: WorkbookRange): readonly WorkbookRange[];
  /** @param range - Canonical rectangle. @returns Exact display coverage. */
  displayAreas(range: WorkbookRange): readonly WorkbookRange[];
  /** @param range - Display band one row tall. @returns Its canonical row when all included columns share the same row mapping. */
  sourceRow(range: WorkbookRange): number | undefined;
  /** @param range - Rectangle in either coordinate space. @returns Whether the view applies a permutation there. */
  affects(range: WorkbookRange): boolean;
}
