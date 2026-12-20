import type { WorkbookCell } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import type { XlsxReadBudget } from "./budget";

/** Source XML for an import. Row batches replace the empty sheetData body's rows when available. */
export interface XlsxWorksheetSource {
  /** Cumulative allowance for the source workbook, shared across all native row batches. */
  readonly budget: XlsxReadBudget;
  /** Complete top-level worksheet metadata, including the original sheetData element. */
  readonly root: Element;
  /** Fully validated row boundaries for saving from the original package. */
  readonly numericIndex?: NumericIndex;
  /** Visits all native row elements in source order, with one batch of XML nodes live at a time. */
  readonly readRows?: () => Iterable<Element | NativeNumericRow | NativeScalarRow>;
}

/** Explicit cells verified against the native address, type, and markup. */
export interface NativeNumericRow {
  /** Original zero-based row. */
  readonly row: number;
  /** Consecutive values starting at column A. */
  readonly numbers: Float64Array;
  /** Explicit style references, including overrides to style zero, shared only when identical. */
  readonly styles?: Readonly<Record<number, number>>;
  /** Additional allowance charged for projection even when adjacent rows share the same mapping. */
  readonly styleBytes: number;
}

/** Exact XML boundaries retained for writing a fully addressed source row. */
export interface NumericSpan {
  /** UTF-16 offset of the opening row tag. */
  readonly start: number;
  /** UTF-16 offset after the closing tag. */
  readonly end: number;
  /** Number of consecutive authored cells. */
  readonly count: number;
}

/** Original numeric row intervals. The original ZIP is the sole backing store for unchanged markup. */
export interface NumericIndex {
  /** Retained style projection charge for all numeric rows in the selected sheet. */
  readonly styleBytes: number;
  /** Index by absolute source row. */
  readonly rows: ReadonlyMap<number, NumericSpan>;
  /** Explicitly addressed ordinary rows, including previously changed rows. */
  readonly other: ReadonlyMap<number, NumericSpan>;
  /** Source tags establishing inherited namespaces for a changed row. */
  readonly prefix: string;
  /** Native closing tags for a detached row document. */
  readonly suffix: string;
}

/** Explicitly typed number and scalar expression row without presentation metadata. */
export interface NativeScalarRow {
  /** Source address, ordered against surrounding rows. */
  readonly row: number;
  /** Verified opening tag, including any native span hint. */
  readonly header: string;
  /** Consecutive inputs in column order. */
  readonly inputs: readonly WorkbookCell[];
  /** Stored number or missing cache at the same position. */
  readonly values: readonly (number | undefined)[];
}
