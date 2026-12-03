import type { Element } from "@xmldom/xmldom";

/** Source XML for an import. Row batches replace the empty sheetData body's rows when available. */
export interface XlsxWorksheetSource {
  /** Complete top-level worksheet metadata, including the original sheetData element. */
  readonly root: Element;
  /** Visits all native row elements in source order, with one batch of XML nodes live at a time. */
  readonly readRows?: () => Iterable<Element>;
}
