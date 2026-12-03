import type { WorkbookStoredHyperlink } from "@quirekit/workbook";

/** Native link derived from one stored string and its worksheet validation rule. */
export interface XlsxTextColumnLink {
  /** Single-cell A1 reference. */
  readonly ref: string;
  /** Original authored label. */
  readonly display: string;
  /** Email or web rule that owns this link. */
  readonly type: "email" | "url";
  /** Validated native destination. */
  readonly href: string;
}

/** Complete native link group with independently managed relationship IDs. */
export interface XlsxHyperlinkOwnership {
  /** Existing managed external relationships, empty for an internal-only group. */
  readonly ids: ReadonlySet<string>;
  /** Explicit links whose targets cannot be inferred solely from a column rule. */
  readonly hyperlinks: readonly WorkbookStoredHyperlink[];
}
