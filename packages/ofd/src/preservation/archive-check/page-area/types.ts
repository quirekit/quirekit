import type { SourceElement } from "../../xml/types";

/** One complete standard page area and its numeric identity. */
export interface ArchivePageArea {
  /** Validated native Area or PageArea element. */
  readonly element: SourceElement;
  /** Key for all four rectangles with the standard BleedBox default applied. */
  readonly key: string;
}

/** A page-area declaration that can also be absent or undecidable. */
export type ArchivePageAreaChoice = ArchivePageArea | null | undefined;

/** Resolved area evidence for one physical page. */
export interface ArchivePageAreaPage {
  /** Lexical page root. */
  readonly root: SourceElement;
  /** Page content entry. */
  readonly path: string;
  /** Declared Area, null when absent, undefined when malformed. */
  readonly own: ArchivePageAreaChoice;
  /** Template Area, null when absent, undefined when ambiguous or unreadable. */
  readonly template: ArchivePageAreaChoice;
  /** Complete setting the page uses before archive processing. */
  readonly effective: ArchivePageArea | undefined;
}

/** Page-area evidence for one document and its physical pages in page-tree order. */
export interface ArchiveDocumentPageAreas {
  /** Document root entry. */
  readonly path: string;
  /** Validated CommonData/PageArea. */
  readonly declared: ArchivePageArea | undefined;
  /** All physical pages of the document in source order. */
  readonly pages: readonly ArchivePageAreaPage[];
}
