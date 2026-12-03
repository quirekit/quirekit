import type { WorkbookCellResult, WorkbookRange } from "../../model/types";

/** A cell explicitly present in an external workbook's offline cache. */
export interface WorkbookExternalCell {
  /** Source row, zero-based. */
  readonly row: number;
  /** Source column, zero-based. */
  readonly column: number;
  /** Scalar, error, or an explicitly cached blank. */
  readonly result: Extract<WorkbookCellResult, { status: "value" | "error" }>;
}

/** Cached cells keyed to one named sheet in the source workbook. */
export interface WorkbookExternalSheet {
  /** Source worksheet name as used in a formula. */
  readonly name: string;
  /** Values that were supplied with this workbook. Missing positions have no cache. */
  readonly cells: readonly WorkbookExternalCell[];
}

/** A resolvable slot in a workbook's external reference list. */
export interface WorkbookExternalLink {
  /** One-based ordinal used in the authored OOXML formula. */
  readonly slot: number;
  /** Source file label for display without its location or credentials. */
  readonly name: string;
  /** The label is also the relative native target explicitly selected by the host. */
  readonly localFile?: true | undefined;
  /** Source worksheets and their cached cells. */
  readonly sheets: readonly WorkbookExternalSheet[];
}

/** A recognized external A1 reference with an absolute source identity. */
export interface WorkbookExternalReference {
  /** Slot number in the containing workbook. */
  readonly slot: number;
  /** Inclusive source rectangle whose sheet ID is the external worksheet name. */
  readonly range: WorkbookRange;
  /** Original A1 spelling, including dollar signs. */
  readonly address: string;
}

/** A reviewed source from an explicit host selection. */
export interface WorkbookExternalLinkEdit {
  /** Appends a link, updates the same binding, or binds the slot to a new local file. */
  readonly kind: "add" | "refresh" | "replace";
  /** Stable one-based slot in the destination. */
  readonly slot: number;
  /** Basename of the selected file. */
  readonly name: string;
  /** Confirmed source sheets and their scalar values. */
  readonly sheets: readonly WorkbookExternalSheet[];
}

/** An exact source change recorded together with its destination formulas. */
export interface WorkbookExternalLinkChange {
  /** One-based formula identity. */
  readonly slot: number;
  /** Previous cache and binding, or null on append. */
  readonly before: WorkbookExternalLink | null;
  /** Confirmed cache and binding, or null when undoing the last append. */
  readonly after: WorkbookExternalLink | null;
}
