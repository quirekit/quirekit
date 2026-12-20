import type { WorkbookAddress, WorkbookCell, WorkbookCellResult, WorkbookStoredCell } from "../../model/types";

/** Text matching shared by range reads and transactional replacement. */
export interface WorkbookSearchPattern {
  /** Literal text or an Excel wildcard pattern. */
  readonly query: string;
  /** Require the match to span the entire stored input or displayed value. */
  readonly wholeCell?: boolean | undefined;
  /** Compare uppercase and lowercase letters separately. */
  readonly matchCase?: boolean | undefined;
  /** Compare half-width and full-width ASCII separately. */
  readonly matchWidth?: boolean | undefined;
  /** Treat *, ? and ~ as spreadsheet pattern syntax. */
  readonly wildcards?: boolean | undefined;
}

/** Content and ordering to use for a workbook search. */
export interface WorkbookSearchOptions extends WorkbookSearchPattern {
  /** Match displays, authored inputs, or either. */
  readonly lookIn?: "all" | "values" | "formulas" | undefined;
  /** Read each sheet by row or by column. */
  readonly order?: "rows" | "columns" | undefined;
}

/** Replacement to apply to every non-overlapping match of an authored input. */
export interface WorkbookReplaceOptions extends WorkbookSearchPattern {
  /** Explicit original A1 addresses within the target. Omit to search the entire target. */
  readonly onlyCells?: readonly string[] | undefined;
  /** New text, including the empty string to remove the matching text. */
  readonly replacement: string;
}

/** One cell matching the query, regardless of its number of matching substrings. */
export interface WorkbookSearchMatch {
  /** Exact location on a worksheet. */
  readonly address: WorkbookAddress;
  /** Visible value formatted for the search host. */
  readonly value: string;
  /** Original authored formula, when present. */
  readonly formula?: string | undefined;
}

/** Stable search output that can be reused for navigation at one revision. */
export interface WorkbookSearchResult {
  /** Revision from which each result was read. */
  readonly revision: number;
  /** Ordered matches without duplicates. */
  readonly matches: readonly WorkbookSearchMatch[];
}

/** Returns the displayed text for a value, including its numeric format if needed. */
export type WorkbookSearchFormatter = (address: WorkbookAddress, result: WorkbookCellResult) => string;

/** One value change found by the shared replacement planner. */
export type WorkbookReplacement = Omit<WorkbookStoredCell, "input"> & { readonly input: WorkbookCell | null };
