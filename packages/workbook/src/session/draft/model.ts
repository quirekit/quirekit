import type { WorkbookDataCleanupEffect } from "../../data/cleanup/types";
import { createWorkbookSearchBudget } from "../../data/search/budget";
import { sameWorkbookInputValue } from "../../model/cell";
import { createWorkbookNamesDraft } from "../structure/names";
import { createWorkbookCommentDraft } from "../../comments/draft";
import type { WorkbookTableAssemblyEffect } from "../../data/assembly/types";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookRasterAsset } from "../../presentation/image/types";
import type { WorkbookSheetAppearance } from "../../presentation/types";
import type { WorkbookPositionEdit, WorkbookWorksheetChange } from "../../structure/types";
import { createWorkbookOverlay } from "../overlay";
import { createWorkbookMergeRecipeDraft } from "../structure/assembly/recipes";
import { createWorkbookPictureDraft } from "../structure/drawing/picture";
import { createWorkbookShapeDraft } from "../structure/drawing/shape";
import { createWorkbookChartDraft } from "../structure/drawing/chart";
import { createWorkbookFilterDraft } from "../structure/data/filter";
import { createWorkbookConditionalDraft } from "../structure/conditional";
import { createWorkbookDimensionDraft } from "../structure/layout/dimensions";
import { createWorkbookCheckboxDraft } from "../structure/checkbox/draft";
import { createWorkbookMergeDraft } from "../structure/merge/draft";
import { createWorkbookPivotDraft } from "../structure/pivot/draft";
import { createWorkbookStructuredTableDraft } from "../structure/structured-table/draft";
import { createWorkbookSortDraft } from "../structure/data/sort-state";
import { createWorkbookValidationDraft } from "../structure/validation/draft";
import { trackWorkbookValidationInputs } from "../structure/validation/inputs";
import { createWorkbookViewDraft } from "../structure/layout/view";
import type { WorkbookDraftSource } from "../types";
import { createWorkbookDraftPrecision } from "./precision";
import type { WorkbookDraftCalculation, WorkbookDraftFlags } from "./types";

/**
 * Creates the shared candidate for an edit. Every draft service reads the same overlay and retains its own delta.
 * @param source - Reads and permissions from the committed revision.
 * @param trackMoves - Whether a later step may relocate an authored input.
 * @param managesPivots - Whether writes must check ownership in staged pivot results.
 * @returns Draft state shared by command execution and final patch preparation.
 */
export function createWorkbookDraftModel(source: WorkbookDraftSource, trackMoves: boolean, managesPivots: boolean) {
  const tracked = trackMoves ? trackWorkbookValidationInputs() : undefined;
  const formulaWrites = trackWorkbookValidationInputs();
  const flags: WorkbookDraftFlags = {
    authored: true,
    formulaAuthored: true,
    writingPivot: false,
    singleCommand: false,
    risk: "write",
    inputsChanged: false,
    checkboxInitializationCells: 0
  };
  const layout = new Map<string, WorkbookSheetAppearance>();
  const roundInput = createWorkbookDraftPrecision(source, layout);
  const originalSettings = source.calculationSettings();
  const originalExternalLinks = source.externalLinks();
  const calculation: WorkbookDraftCalculation = {
    originalSettings,
    originalExternalLinks,
    settings: originalSettings,
    externalLinks: originalExternalLinks
  };
  const overlay = createWorkbookOverlay(source, (address, input) => {
    if (flags.authored) tracked?.write(address);
    if (flags.formulaAuthored && input?.kind === "formula") formulaWrites.write(address);
  },
    managesPivots ? address => { if (flags.authored && !flags.writingPivot) pivots.assertCellWritable(address); } : undefined,
    (cell, before, beforeFormat) => {
      if (!calculation.settings.precisionAsDisplayed || !flags.authored) return cell.input;
      const formatChanged = beforeFormat?.numberFormat !== cell.format?.numberFormat;
      if (!formatChanged && sameWorkbookInputValue(before, cell.input)) return cell.input;
      flags.inputsChanged = true;
      return roundInput(cell);
    });
  const extraScopes: WorkbookRange[] = [];
  const validations = createWorkbookValidationDraft(source, overlay.worksheetList, extraScopes);
  const searchBudget = createWorkbookSearchBudget();
  const checkboxes = createWorkbookCheckboxDraft(source.checkboxRanges);
  const positionEdits: WorkbookPositionEdit[] = [];
  const worksheetChanges: WorkbookWorksheetChange[] = [];
  const conditional = createWorkbookConditionalDraft(source, overlay.worksheetList, extraScopes);
  const names = createWorkbookNamesDraft(overlay, source, extraScopes, validations.renameNames, rewrite => {
    conditional.rewriteFormulas(rewrite);
    structuredTables.rewriteColumnFormulas((formula, { sheetId }) => rewrite(formula, sheetId));
  });
  const comments = createWorkbookCommentDraft(source, extraScopes);
  const imageAssets: WorkbookRasterAsset[] = [];
  const cleanupEffects: WorkbookDataCleanupEffect[] = [];
  const tableAssemblyEffects: WorkbookTableAssemblyEffect[] = [];
  const mergeRecipes = createWorkbookMergeRecipeDraft(source.tableMergeRecipes(), overlay.worksheetList);
  const merges = createWorkbookMergeDraft(source, overlay, extraScopes);
  const filters = createWorkbookFilterDraft(source, overlay, extraScopes, layout, conditional.read, merges.intersects);
  const sorts = createWorkbookSortDraft(source, extraScopes);
  const views = createWorkbookViewDraft(source.worksheetView);
  const dimensions = createWorkbookDimensionDraft(source.worksheetDimensions);
  const publishedCharts = source.charts();
  const publishedPictures = source.pictures(), publishedShapes = source.shapes();
  // Keep allocations above a densely reindexed legacy stack, even if its original slots repeated.
  const drawingCount = publishedCharts.length + publishedPictures.length + publishedShapes.length;
  let nextDrawingOrder = Math.max(drawingCount - 1, ...publishedCharts.map(chart => chart.order ?? 0),
    ...publishedPictures.map(picture => picture.order), ...publishedShapes.map(shape => shape.order)) + 1;
  /** @returns A new slot above the worksheet's existing drawings. */
  const allocateDrawingOrder = () => nextDrawingOrder++;
  const pictures = createWorkbookPictureDraft(source, overlay.sheetName, extraScopes, allocateDrawingOrder, publishedPictures,
    sheetId => layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId), dimensions.read);
  const shapes = createWorkbookShapeDraft(source, overlay.sheetName, extraScopes, allocateDrawingOrder,
    sheetId => layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId), dimensions.read);
  const charts = createWorkbookChartDraft(source, overlay.sheetName, extraScopes, () => {
    const order = allocateDrawingOrder();
    return pictures.size || shapes.size || publishedCharts.some(chart => chart.order !== undefined) ? order : undefined;
  });
  const pivots = createWorkbookPivotDraft(overlay, source, extraScopes, merges.intersects, layout);
  const structuredTables = createWorkbookStructuredTableDraft(overlay, source, extraScopes, names.read, filters.evaluate);
  return {
    source, flags, calculation, overlay, roundInput, tracked, formulaWrites, extraScopes, validations, searchBudget, checkboxes,
    layout, positionEdits, worksheetChanges, conditional, names, comments, imageAssets, cleanupEffects,
    tableAssemblyEffects, mergeRecipes, merges, filters, sorts, views, dimensions, pictures, shapes, charts,
    pivots, structuredTables, allocateDrawingOrder
  };
}
