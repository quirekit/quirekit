import type { WorkbookAxisSpan } from "../../structure/types";

/** Contiguous positions having the same depth, or a group's span at one depth. */
export interface WorkbookOutlineLevel extends WorkbookAxisSpan {
  /** One-based detail depth, above the ungrouped level zero. */
  readonly level: number;
}

/** A derived group presented by the workbook. */
export interface WorkbookOutlineGroup extends WorkbookOutlineLevel {
  /** Whether this group owns a fold independently of its containing groups. */
  readonly collapsed: boolean;
}

/** Sparse native worksheet outline along one axis. */
export interface WorkbookAxisOutline {
  /** Whether the summary precedes the details. */
  readonly summaryBefore: boolean;
  /** Sorted disjoint intervals of the exact detail depth. */
  readonly levels: readonly WorkbookOutlineLevel[];
  /** Folded groups at their own depth. */
  readonly collapsed: readonly WorkbookOutlineLevel[];
}

/** Grouping stored independently of size, hand hiding, and filters. */
export interface WorkbookWorksheetOutline {
  /** Row grouping. */
  readonly row?: WorkbookAxisOutline | undefined;
  /** Column grouping. */
  readonly column?: WorkbookAxisOutline | undefined;
}

/** Mutations available through the ordinary workbook command catalog. */
export type WorkbookOutlineAction = { readonly kind: "group" } | { readonly kind: "ungroup" }
  | { readonly kind: "toggle"; readonly level: number; readonly collapsed: boolean }
  | { readonly kind: "show-level"; readonly level: number };
