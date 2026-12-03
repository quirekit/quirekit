import type { WorkbookRange } from "../../model/types";

/** Stored external destination, explicit range, or defined name in this workbook. */
export type WorkbookHyperlinkTarget =
  | { readonly kind: "external"; readonly href: string }
  | { readonly kind: "worksheet"; readonly range: WorkbookRange }
  | { readonly kind: "definedName"; readonly nameId: string };

/** Link attached to one worksheet position independently of its value. */
export interface WorkbookHyperlink {
  /** Target followed when explicitly activated. */
  readonly target: WorkbookHyperlinkTarget;
  /** Optional native display metadata distinct from the cell input. */
  readonly display?: string | undefined;
  /** Optional description shown when the link control is hovered. */
  readonly tooltip?: string | undefined;
}

/** Sparse link placement in a worksheet checkpoint. */
export interface WorkbookStoredHyperlink {
  /** Zero-based row of the source cell. */
  readonly row: number;
  /** Zero-based column of the source cell. */
  readonly column: number;
  /** Authored or imported linkage at the source cell. */
  readonly hyperlink: WorkbookHyperlink;
}

/** Reversible link metadata in a sparse cell change. */
export interface WorkbookHyperlinkChange {
  /** Previous hyperlink, or null when adding a link. */
  readonly before: WorkbookHyperlink | null;
  /** Published hyperlink, or null when removing it. */
  readonly after: WorkbookHyperlink | null;
}
