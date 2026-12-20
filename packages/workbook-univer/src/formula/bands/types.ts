import type { WorkbookCellResult, WorkbookStoredCell, WorkbookSnapshot } from "@quirekit/workbook";

/** Bounded native formula evaluation on automatic, independent rows. */
export interface UniverRowCalculationOptions {
  /** @param batch - Independent row window. @returns Results of calculateUniverRowBatch in a separate realm. */
  readonly run?: ((batch: WorkbookSnapshot) => Promise<readonly WorkbookCellResult[]>) | undefined;
  /** Cancels initial opening between native solves. */
  readonly signal?: AbortSignal | undefined;
  /** @param finished - Formula cells evaluated by completed native solves.
   * @param total - Exact authored formula count across all worksheets. */
  readonly progress?: ((finished: number, total: number) => void) | undefined;
}

/** Row-ordered inputs and the formula results from the last successful solve. */
export interface CalculationSheet {
  /** Stable worksheet identity used by Univer. */
  readonly id: string;
  /** Native name referenced by cross-sheet formulas. */
  readonly name: string;
  /** Immutable inputs grouped by their original row. */
  readonly rows: Map<number, WorkbookStoredCell[]>;
  /** Native results keyed by row-major position. */
  readonly results: Map<number, WorkbookCellResult>;
}
