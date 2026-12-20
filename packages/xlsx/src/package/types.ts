import type { NumericIndex } from "../worksheet/data/types";
import type { Document } from "@xmldom/xmldom";
import type { WorkbookAppearance, WorkbookSnapshot } from "@quirekit/workbook";
import type { XlsxDrawingGraph } from "../drawing/types";
import type { XlsxOwnedImageGraph } from "../image/types";
import type { PackageRelationship } from "../opc/types";
import type { XlsxCheckboxStyles } from "../styles/checkbox/types";
import type { XlsxPivotGraph } from "../pivot/types";
import type { XlsxCommentGraph } from "../comments/types";
import type { XlsxSourceTable } from "../table/types";
import type { XlsxExternalLinkParts } from "../external-links/types";

/** Parts required to write a workbook using the same path for imports and new documents. */
export interface XlsxPackage {
  /** Native worksheets and all linked chart parts kept opaque across edits on other sheets. */
  readonly protectedParts?: ReadonlySet<string> | undefined;
  /** Current raw OPC parts. */
  readonly parts: Record<string, Uint8Array>;
  /** Workbook part URI in the archive. */
  readonly workbookPath: string;
  /** Parsed workbook part. */
  readonly workbookXml: Document;
  /** Parsed workbook relationships. */
  readonly relationships: ReadonlyMap<string, PackageRelationship>;
  /** Sheet part paths keyed by stable session ID. */
  readonly sheetPaths: ReadonlyMap<string, string>;
  /** Native worksheet background parts keyed by workbook raster ID. */
  readonly backgroundPaths?: ReadonlyMap<string, string> | undefined;
  /** Uses a bounded row calculation adapter, checked again before saving. */
  readonly rowCalculation?: boolean;
  /** Numeric row offsets verified against the compressed original. */
  readonly numericIndexes?: ReadonlyMap<string, NumericIndex>;
  /** Original worksheet inputs for targeted writes. */
  readonly baseline?: WorkbookSnapshot | undefined;
  /** Native workbook link cache and its relationships in formula order. */
  readonly externalLinkParts?: readonly XlsxExternalLinkParts[] | undefined;
  /** Worksheets with native print instructions retained as opaque XML. */
  readonly printLayoutRestrictions?: ReadonlyMap<string, string>;
  /** Successfully decoded named view parts keyed by owning worksheet. */
  readonly namedViewPaths?: ReadonlyMap<string, string>;
  /** Source style references, including row and column defaults. */
  readonly appearance?: WorkbookAppearance | undefined;
  /** Existing supported feature property bag and cell style indexes. */
  readonly checkboxStyles?: XlsxCheckboxStyles | undefined;
  /** Auto-generated native cell relationship IDs from the source, by sheet. */
  readonly hyperlinkRelations?: ReadonlyMap<string, ReadonlySet<string>> | undefined;
  /** Exclusively owned native drawing graphs keyed by sheet ID. */
  readonly drawingGraphs?: ReadonlyMap<string, XlsxDrawingGraph> | undefined;
  /** Original native parts whose complete semantics are retained as local image values. */
  readonly imageGraph?: XlsxOwnedImageGraph | undefined;
  /** Owned metadata when the file uses dynamic arrays without rich cell images. */
  readonly arrayMetadata?: PackageRelationship | undefined;
  /** Native worksheet PivotTable package relations understood by the codec. */
  readonly pivotGraph?: XlsxPivotGraph | undefined;
  /** Original table parts matched to the checkpoint's logical identities. */
  readonly sourceTables?: readonly XlsxSourceTable[] | undefined;
  /** Native comment and compatibility parts validated for targeted replacement. */
  readonly commentGraph?: XlsxCommentGraph | undefined;
}
