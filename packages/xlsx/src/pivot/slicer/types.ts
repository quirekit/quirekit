import type { Element } from "@xmldom/xmldom";
import type { WorkbookPivotTable } from "@quirekit/workbook";
import type { XlsxDrawingGraph } from "../../drawing/types";
import type { XlsxPivotCache } from "../types";

/** Ordinary cache registered within the workbook. */
export interface XlsxRegisteredPivotCache {
  /** Parsed records with native shared item indices. */
  readonly data: XlsxPivotCache;
  /** Workbook-local part. */
  readonly path: string;
  /** Separate Office 2010 cache identity used by slicers. */
  readonly extendedCacheId?: number | undefined;
}

/** Ordinary report and its native cache directory key. */
export interface XlsxRegisteredPivotReport {
  /** Report projection with refreshed source data and cell ownership. */
  readonly table: WorkbookPivotTable;
  /** ID used in the standard PivotTable definition. */
  readonly cacheId: number;
}

/** Sources for decoding and claiming native slicer relationships. */
export interface XlsxSlicerReadSources {
  /** Original package parts. */
  readonly archive: Readonly<Record<string, Uint8Array>>;
  /** Slicer cache parts whose workbook registrations and names were verified. */
  readonly slicerCaches: readonly XlsxSlicerCachePart[];
  /** Worksheet parts indexed by their native sheet ID. */
  readonly sheetPaths: ReadonlyMap<string, string>;
  /** Slicer view part references validated while reading each worksheet. */
  readonly sheetLinks: ReadonlyMap<string, readonly XlsxSlicerLink[]>;
  /** Parsed slicer frame locations alongside ordinary drawings. */
  readonly drawings: ReadonlyMap<string, XlsxDrawingGraph>;
  /** Base PivotTable cache directory. */
  readonly caches: ReadonlyMap<number, XlsxRegisteredPivotCache>;
  /** All successfully decoded PivotTable definitions. */
  readonly reports: readonly XlsxRegisteredPivotReport[];
  /** @param target - Registered part. @param owner - Owning part. @param contentType - Required native content type. */
  own(target: string, owner: string, contentType: string): void;
  /** @param owner - Worksheet URI, or omitted for the workbook. @param id - Consumed relationship ID. */
  link(owner: string | undefined, id: string): void;
}

/** Located native slicer part. */
export interface XlsxSlicerLink {
  /** OPC relationship identifier within its owner. */
  readonly id: string;
  /** Resolved OPC part path. */
  readonly path: string;
}

/** Parsed cache header and ownership before resolving report links and selection. */
export interface XlsxSlicerCachePart {
  /** Relationship pointing to the cache definition. */
  readonly link: XlsxSlicerLink;
  /** Loaded cache root. */
  readonly root: Element;
  /** Cache name shared with the workbook's dedicated defined-name placeholder. */
  readonly name: string;
}

/** Native writer cache index for one PivotTable. */
export interface XlsxSlicerWriteCache {
  /** Staged PivotTable cache definition part. */
  readonly path: string;
  /** Positive x14 identifier for the cache. */
  readonly id: number;
  /** Native item indices by workbook value key and original field offset. */
  readonly indexes: readonly ReadonlyMap<string, number>[];
}
