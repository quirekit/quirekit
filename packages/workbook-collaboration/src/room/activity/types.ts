import type { WorkbookAddress, WorkbookErrorCell, WorkbookHyperlinkChange, WorkbookValue } from "@quirekit/workbook";

/** Representable parts of a confirmed spreadsheet edit. */
export type WorkbookActivityCategory = "cells" | "format" | "position" | "worksheet" | "view" | "filter" | "sort" | "chart" | "picture" | "shape"
  | "hyperlink" | "merge" | "validation" | "checkbox" | "conditionalFormat" | "cleanup" | "assembly" | "dimensions" | "outline" | "definedName" | "pivot"
  | "structuredTable" | "comment" | "calculation" | "restore" | "protectRange" | "unprotectRange"
  | "markFinal" | "confirmFinal" | "cancelFinal" | "finalizationPolicy" | "restoreFinal";

/** Exclusive continuation in the durable log. */
export interface WorkbookActivityCursor {
  /** Read only operations strictly before this sequence. */
  readonly before: number;
  /** When tracing a cell, its mapped address immediately before this operation. */
  readonly cell?: WorkbookAddress | undefined;
}

/** Request for a bounded newest-first history page. */
export type WorkbookActivityQuery = { readonly cursor?: WorkbookActivityCursor | undefined }
  | { readonly cell: WorkbookAddress; readonly revision: number };

/** Exact authored value or formula for display, independent of glyph style and calculated results. */
export type WorkbookActivityInput = { readonly kind: "value"; readonly value: WorkbookValue }
  | WorkbookErrorCell
  | { readonly kind: "formula"; readonly formula: string }
  | { readonly kind: "image"; readonly alt?: string | undefined };

/** One cell's actual before and after input, or its change of coordinates. */
export type WorkbookActivityCellDetail =
  | { readonly kind: "input"; readonly address: WorkbookAddress; readonly before: WorkbookActivityInput | null;
      readonly after: WorkbookActivityInput | null; readonly format: boolean; readonly hyperlink?: WorkbookHyperlinkChange | undefined }
  | { readonly kind: "move"; readonly address: WorkbookAddress; readonly previous: WorkbookAddress | null };

/** Small readable projection of a stored transaction. */
export interface WorkbookActivityEntry {
  /** Stable log identity, including for a historical undo or redo. */
  readonly sequence: number;
  /** Published content revision. */
  readonly revision: number;
  /** Actor display name captured at commit. */
  readonly author: string;
  /** Publication time. Older records without an authoritative time omit it. */
  readonly acceptedAt?: number | undefined;
  /** Commit, undo or redo. */
  readonly kind: "commit" | "undo" | "redo";
  /** Number of native cell changes recorded in the transaction. */
  readonly changedCells: number;
  /** Domains touched by the confirmed transaction. */
  readonly categories: readonly WorkbookActivityCategory[];
  /** Snapshot of an affected cell or worksheet anchor in this revision. */
  readonly location?: WorkbookAddress | undefined;
  /** Additional exact evidence when this request traces one cell. */
  readonly cell?: WorkbookActivityCellDetail | undefined;
}

/** Ordered activity records and the actual earlier log boundary. */
export interface WorkbookActivityPage {
  /** Newest matching record first. A sparse page may contain no matching records. */
  readonly entries: readonly WorkbookActivityEntry[];
  /** Continuation, omitted at the baseline or before the traced cell's creation. */
  readonly next?: WorkbookActivityCursor | undefined;
}
