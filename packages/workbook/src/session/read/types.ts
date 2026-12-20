import type { WorkbookSession } from "../types";
import type { createWorkbookReadContext } from "./context";

/** Shared read authority and revision-aware caches for live and staged workbooks. */
export type WorkbookReadContext = ReturnType<typeof createWorkbookReadContext>;

/** Session reads grouped by their metadata data source. */
export type WorkbookMetadataQueries = Pick<WorkbookSession,
  "calculationPending" | "formulaSpills" | "worksheetOutline" | "directory"
  | "worksheets" | "charts" | "pictures" | "shapes"
  | "pivotTables" | "structuredTableLayouts" | "structuredTableAt" | "definedNames"
  | "externalLinks" | "imageAsset" | "readHyperlink" | "mergedRanges"
  | "dataValidations" | "conditionalFormats" | "checkboxRanges" | "validationAt"
  | "worksheetView" | "sheetName">;

/** Session reads grouped by their data data source. */
export type WorkbookDataQueries = Pick<WorkbookSession,
  "readPivotSource" | "duplicateFrequencies" | "previewDataCleanup" | "tableMergeRecipes"
  | "previewTableAssembly" | "evaluateTableAssembly" | "tableAssemblyCopies">;

/** Session reads grouped by their filters data source. */
export type WorkbookFilteringQueries = Pick<WorkbookSession,
  "autoFilter" | "previewFilter" | "filterIconChoices" | "sortIconChoices"
  | "filterColorChoices" | "sortColorChoices" | "filteredRows">;

/** Session reads grouped by their cells data source. */
export type WorkbookCellQueries = Pick<WorkbookSession,
  "dataRegion" | "readCell" | "readInputCells" | "readContentPositions" | "readFormat"
  | "readConditionalColors" | "readConditionalIcon" | "readDataIcon" | "readDataColor"
  | "visibleCellBands" | "readAlignment" | "readSelectionFont" | "isCellHidden" | "hasHiddenDimensions" | "readRange"
  | "findCells" | "locateCells" | "slice" | "aggregate">;

/** Public session methods implemented entirely through the read authority. */
export type WorkbookSessionReadQueries = WorkbookMetadataQueries & WorkbookDataQueries & WorkbookFilteringQueries & WorkbookCellQueries
  & Pick<WorkbookSession, "readAxisDimension" | "traceFormula" | "previewRowSort">;
