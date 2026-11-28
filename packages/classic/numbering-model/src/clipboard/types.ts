import type { WordNumberingLevel, WordNumberingRegistry, WordParagraphNumbering } from "../types";

/** One list written to copied HTML, named as Word names lists (`l0`, `l1`, …). */
export interface WordHtmlCopiedList {
  /** HTML list name used by `mso-list` and the `@list` rules. */
  readonly name: string;
  /** Effective level definitions keyed by zero-based level. */
  readonly levels: Readonly<Record<string, WordNumberingLevel>>;
  /** Start values from paragraph restarts, keyed by zero-based level. */
  readonly starts: Map<number, number>;
}

/** One numbered paragraph of a copied slice, with the DOM written for it. */
export interface WordHtmlCopiedItem {
  /** Element serialized for the paragraph. */
  readonly element: HTMLElement;
  /** List the paragraph belongs to in the copied HTML. */
  readonly list: WordHtmlCopiedList;
  /** Zero-based level. */
  readonly level: number;
  /** Marker family. */
  readonly kind: "ordered" | "bullet" | "task";
  /** Marker text numbered within the copied fragment alone. */
  readonly marker: string;
  /** Whether the task item is checked; null for other items. */
  readonly checked: boolean | null;
}

/** HTML normalization facts held only while one paste is prepared. */
export interface WordHtmlListNormalization {
  /** Complete target registry including newly allocated independent instances. */
  readonly registry: WordNumberingRegistry;
  /** Paragraph elements and their canonical numbering references. */
  readonly paragraphs: ReadonlyMap<HTMLElement, WordParagraphNumbering>;
}
