import type { Element } from "@xmldom/xmldom";
import type { workbookDefinedNameLookup, WorkbookSheet, WorkbookStoredFormulaResult, WorkbookWorksheetIdentity } from "@quirekit/workbook";
import type { readXlsxCommentPackage } from "../../comments/package/read";
import type { readXlsxExternalLinks } from "../../external-links/read";
import type { createXlsxCellImageImport } from "../../image/read";
import type { readXlsxArrayMetadataPart } from "../../metadata/package";
import type { readXlsxWpsListOptions } from "../../worksheet/validation/list-options/wps";
import type { createXlsxConditionalNameResolver } from "../names/conditional";
import type { readXlsxAppearance } from "./appearance";

/** One entry in the original workbook directory. */
export interface XlsxWorksheetEntry extends WorkbookWorksheetIdentity {
  /** Native worksheet part path. */
  readonly path: string;
}

/** Native defined names used to construct worksheet print settings. */
export interface XlsxWorksheetPrintNames {
  /** Scoped formulas grouped by their native worksheet index. */
  readonly printBySheet: ReadonlyMap<number, readonly Element[]>;
  /** Whether any native print name has no worksheet owner. */
  readonly unknownPrintOwner: boolean;
}

/** Shared native inputs and readers resolved before reading worksheets. */
export interface XlsxWorksheetReadResources {
  /** The host enforces retained chart sheets as read-only. */
  readonly protectChartSheets: boolean;
  /** Reserve a bounded calculation window for verified row-local expressions. */
  readonly rowCalculation: boolean;
  /** The caller retains the sealed native baseline for the lifetime of the session. */
  readonly shared: boolean;
  /** Size of the compressed original retained for native write-back. */
  readonly archiveBytes: number;
  /** Raw contents of the source ZIP. */
  readonly parts: Readonly<Record<string, Uint8Array>>;
  /** Workbook directory in source order. */
  readonly entries: readonly XlsxWorksheetEntry[];
  /** Theme, strings, styles, and native table style resolver. */
  readonly presentation: ReturnType<typeof readXlsxAppearance>;
  /** Scoped print definitions. */
  readonly print: XlsxWorksheetPrintNames;
  /** Calendar basis for reading date serials. */
  readonly dateSystem: "1900" | "1904";
  /** WPS-specific list presentation tied to validated worksheet rules. */
  readonly wpsLists: ReturnType<typeof readXlsxWpsListOptions>;
  /** Scoped names resolved for conditional-format formulas. */
  readonly conditionalNames: ReturnType<typeof createXlsxConditionalNameResolver>;
  /** Existing named targets of native hyperlinks. */
  readonly resolveHyperlinkName: ReturnType<typeof workbookDefinedNameLookup>;
  /** Native comment parts and their worksheet relationships. */
  readonly comments: ReturnType<typeof readXlsxCommentPackage>;
  /** Cells that refer to native image values. */
  readonly images: ReturnType<typeof createXlsxCellImageImport>;
  /** @param entry - Saved worksheet result. @param authored - Whether the worksheet input retains the formula. */
  readonly retainResult: ((entry: WorkbookStoredFormulaResult, authored: boolean) => void) | undefined;
  /** Native array metadata graph. */
  readonly arrays: ReturnType<typeof readXlsxArrayMetadataPart>;
  /** Supported native external links and cached values. */
  readonly external: ReturnType<typeof readXlsxExternalLinks>;
}

/** Import-time facts required to decide whether and how a source workbook may be saved. */
export interface XlsxSourceWriteState {
  /** Private copy of the original file. */
  readonly original: Uint8Array;
  /** Source worksheets before applying workbook-level presentations. */
  readonly sheets: readonly WorkbookSheet[];
  /** Reasons an exact original is the only available download. */
  readonly restrictions: ReadonlySet<string>;
  /** Reason native sheet directory operations are unavailable. */
  readonly worksheetRestriction: string | undefined;
  /** Unsupported row and column changes by worksheet. */
  readonly axisRestrictions: ReadonlyMap<string, string>;
  /** Unsupported in-sheet cell shifts by worksheet. */
  readonly cellShiftRestrictions: ReadonlyMap<string, string>;
  /** Unsupported in-sheet sorts by worksheet. */
  readonly sortRestrictions: ReadonlyMap<string, string>;
  /** Unsupported pane edits by worksheet. */
  readonly freezeRestrictions: ReadonlyMap<string, string>;
}
