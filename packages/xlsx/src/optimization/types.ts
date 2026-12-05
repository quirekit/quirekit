import type { Document, Element } from "@xmldom/xmldom";
import type { WorkbookRasterMimeType } from "@quirekit/workbook";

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
  /** Native image parts replaced by smaller images, when any were compressed. */
  readonly compressedImages?: number;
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

/** Original archive and the known parts involved in slimming. */
export interface XlsxOptimizationPackage {
  /** Decompressed native archive members. */
  readonly parts: Record<string, Uint8Array>;
  /** Declared native part types from the package manifest. */
  readonly manifest: Element;
  /** Native workbook directory. */
  readonly workbook: XlsxOptimizationPart;
  /** Identified worksheet parts. */
  readonly sheets: readonly XlsxOptimizationPart[];
  /** Global styles eligible for compaction. */
  readonly styles?: XlsxOptimizationPart | undefined;
  /** An eligible package has no signature or macro limitation. */
  readonly limitation?: undefined;
}

/** Bounded original media supplied to an optional host image encoder. */
export interface XlsxOptimizationImage {
  /** An owned copy of the native image part. */
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** MIME type confirmed by both the manifest and the image header. */
  readonly mimeType: WorkbookRasterMimeType;
  /** Original raster width in pixels. */
  readonly width: number;
  /** Original raster height in pixels. */
  readonly height: number;
}

/** @param image - Single static embedded raster. @returns Smaller same-format bytes, or undefined to retain the original. */
export type XlsxImageCompressor = (image: XlsxOptimizationImage) => Promise<Uint8Array | undefined>;
