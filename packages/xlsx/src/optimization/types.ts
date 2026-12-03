import type { Document, Element } from "@xmldom/xmldom";

/** A smaller XLSX produced from exactly one source archive. */
export interface XlsxOptimizedCopy {
  /** Complete optimized archive. */
  readonly bytes: Uint8Array;
  /** Removed unformatted blank cell records. */
  readonly emptyCells: number;
  /** Duplicate cell format definitions merged into their first occurrence. */
  readonly duplicateStyles: number;
  /** Redundant static conditional formatting rules removed. */
  readonly duplicateRules: number;
}

/** Result of analyzing and encoding an XLSX copy. */
export interface XlsxOptimizationResult {
  /** Size of the input archive in bytes. */
  readonly originalSize: number;
  /** Verified-smaller output, if this source has recoverable space. */
  readonly optimized?: XlsxOptimizedCopy;
  /** Package feature that requires retaining the original file. */
  readonly limitation?: "signature" | "macro";
}

/** Identified XML and its original path in an OPC package. */
export interface XlsxOptimizationPart {
  /** ZIP entry name. */
  readonly path: string;
  /** Parsed source that can be edited privately. */
  readonly xml: Document;
  /** Validated root element. */
  readonly root: Element;
}
