import { sameWorkbookCalculationSettings } from "../../formula/settings/model";
import { workbookExternalLinkChanges } from "../../formula/external-links/changes";
import { reconcileWorkbookNamedViews, workbookNamedViewOwners } from "../../presentation/view/named/settings";
import { copyWorkbookWorksheetView } from "../../presentation/view/settings";
import { workbookStructuredTableLayoutChanges } from "../../data/structured-table/model";
import { WorkbookError } from "../../model/error";
import { workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { sameWorkbookInputValue } from "../../model/cell";
import { planWorkbookImageAssets } from "../../presentation/image/store";
import { projectWorkbookStructuredTables } from "../../presentation/table/styles/managed";
import { worksheetWriteRange } from "../../structure/worksheets";
import { assertWorkbookSourceTableDraft } from "../structure/tables";
import type { WorkbookDraft } from "../types";
import type { WorkbookDraftModel, WorkbookDraftScope } from "./types";

/**
 * Projects the complete reversible patch on the original inputs and authorizes its final write scopes.
 * @param model - Candidate holding the overlay and changes from all edit steps.
 * @param scope - Range queries for reconciling filter scopes.
 * @param ranges - Ordered command ranges.
 * @param scopes - Coarse write scopes already authorized before executing the commands.
 * @returns Reversible patch for the original workbook revision.
 */
export function buildWorkbookDraftPatch(
  model: WorkbookDraftModel, scope: WorkbookDraftScope, ranges: readonly WorkbookRange[], scopes: readonly WorkbookRange[]
): WorkbookDraft {
  const {
    source, flags, calculation, overlay, pictures, shapes, views, imageAssets, filters, sorts, dimensions, charts, pivots,
    structuredTables, comments, merges, mergeRecipes, validations, checkboxes, conditional, names, positionEdits,
    worksheetChanges, formulaWrites, extraScopes, cleanupEffects, tableAssemblyEffects, tracked
  } = model;
  const { filterTableRanges } = scope;

  const changes = Object.freeze(overlay.changes());
  const dashboardSheets = new Set(overlay.worksheetList().filter(sheet => sheet.dashboard).map(sheet => sheet.id));
  if (changes.some(change => dashboardSheets.has(change.address.sheetId) && (change.after || change.format?.after || change.hyperlink?.after))) {
    throw new WorkbookError("command-unavailable", "仪表盘无法作为单元格写入的目标。");
  }
  if (changes.length > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", `A workbook edit may change at most ${workbookTransactionCellLimit} stored positions.`);
  }
  const pictureChanges = pictures.changes();
  const shapeChanges = shapes.changes();
  // Reconcile filters against authored cells before checking the retained table layout and write scopes.
  for (const range of filters.followInputs(changes, filterTableRanges)) sorts.reconcileFilter(range.sheetId, range, "input");
  const filterChanges = filters.changes();
  const sortChanges = sorts.changes();
  const dimensionChanges = dimensions.changes();
  const chartChanges = charts.changes();
  const drawings = [...chartChanges, ...pictureChanges, ...shapeChanges];
  if (new Set(drawings.map(change => change.id)).size !== drawings.length) {
    throw new WorkbookError("operation-conflict", "Worksheet drawings must have distinct identities.");
  }
  const pivotChanges = pivots.changes();
  const structuredTableChanges = structuredTables.changes();
  // A saved view follows the surviving filter owner, including automatically extended ranges.
  const filterOwnersChanged = new Set([
    ...filterChanges.map(({ sheetId }) => sheetId),
    ...workbookStructuredTableLayoutChanges(structuredTableChanges).map(({ before, after }) => (after ?? before)!.range.sheetId)
  ]);
  for (const sheetId of filterOwnersChanged) {
    const view = views.read(sheetId);
    if (!view.namedViews) continue;
    const owners = workbookNamedViewOwners(sheetId, filters.read(sheetId), structuredTables.list());
    const namedViews = reconcileWorkbookNamedViews(view.namedViews, owners);
    if (namedViews !== view.namedViews) views.write(sheetId, copyWorkbookWorksheetView({ ...view, namedViews }));
  }
  const viewChanges = views.changes();
  const media = imageAssets.length || pictureChanges.length || viewChanges.some(({ after }) => after.backgroundAssetId)
    || changes.some(change => change.after?.kind === "image")
    ? planWorkbookImageAssets(source.imageAsset, imageAssets, changes.map(change => change.after), pictureChanges, viewChanges) : [];
  const mediaPatch = media.length ? { imageAssets: media } : {};
  const commentChanges = comments.changes();
  const mergeChanges = merges.changes();
  const mergeRecipeChanges = mergeRecipes.changes();
  const validationChanges = validations.changes();
  const checkboxChanges = checkboxes.changes();
  const conditionalFormatChanges = conditional.changes();
  const definedNameChanges = names.changes();
  const appearance = source.appearance();
  const nextAppearance = workbookStructuredTableLayoutChanges(structuredTableChanges).length
    ? projectWorkbookStructuredTables(appearance, [...structuredTables.list()], "replace") : appearance;
  assertWorkbookSourceTableDraft(appearance, {
    ranges, changes, risk: flags.risk, mergeChanges, filterChanges, positionEdits, definedNameChanges, structuredTableChanges,
    ...(worksheetChanges.length && { worksheetDelta: { before: source.worksheetList(), after: overlay.worksheetList(), changes: worksheetChanges } })
  }, nextAppearance, [...structuredTables.list()]);
  const calculationSettingsChange = !sameWorkbookCalculationSettings(calculation.originalSettings, calculation.settings)
    && Object.freeze({ before: calculation.originalSettings, after: calculation.settings });
  const externalLinkChanges = workbookExternalLinkChanges(calculation.originalExternalLinks, calculation.externalLinks);
  const newFormulas = calculation.settings.mode === "manual" && formulaWrites.select(changes)
    .filter(({ before, after }) => after?.kind === "formula" && !sameWorkbookInputValue(before, after)).map(({ address }) => address);
  const authoredFormulas = newFormulas && newFormulas.length ? Object.freeze(newFormulas) : undefined;
  if (mergeChanges.some(change => change.added.length > 0) && changes.some(change => change.before !== null && change.after === null)) flags.risk = "policy";
  if (!positionEdits.length && !worksheetChanges.length && !filterChanges.length && !sortChanges.length
    && !viewChanges.length && !chartChanges.length && !pictureChanges.length && !shapeChanges.length
    && !pivotChanges.length && !structuredTableChanges.length && !commentChanges.length && !mergeChanges.length
    && !mergeRecipeChanges.length && !validationChanges.length && !conditionalFormatChanges.length
    && !checkboxChanges.length && !dimensionChanges.length && !definedNameChanges.length
    && !calculationSettingsChange && !externalLinkChanges.length
    && scopes.length === ranges.length && !extraScopes.length) {
    return { changes, ranges, risk: flags.risk, ...mediaPatch, ...(authoredFormulas && { authoredFormulas }) };
  }
  const calculationScopes = calculationSettingsChange || externalLinkChanges.length ? source.worksheetList().map(({ id }) => worksheetWriteRange(id)) : [];
  const writeRanges = Object.freeze([...scopes, ...extraScopes, ...calculationScopes]);
  source.authorize(writeRanges);
  return {
    changes, ranges, risk: flags.risk, writeRanges, ...mediaPatch, ...(flags.singleCommand && flags.fill && { fill: flags.fill }),
    ...(cleanupEffects.length && { cleanupEffects: Object.freeze([...cleanupEffects]) }),
    ...(tableAssemblyEffects.length && { tableAssemblyEffects: Object.freeze([...tableAssemblyEffects]) }),
    ...(tracked && { validationInputs: Object.freeze(tracked.select(changes)) }),
    ...(authoredFormulas && { authoredFormulas }),
    ...(validationChanges.length && { validationChanges }),
    ...(checkboxChanges.length && { checkboxChanges }),
    ...(conditionalFormatChanges.length && { conditionalFormatChanges }),
    ...(definedNameChanges.length && { definedNameChanges }),
    ...(calculationSettingsChange && { calculationSettingsChange }),
    ...(externalLinkChanges.length && { externalLinkChanges }),
    ...(calculation.recalculation && { recalculation: calculation.recalculation }),
    ...(positionEdits.length && { positionEdits: Object.freeze([...positionEdits]) }),
    ...(filterChanges.length && { filterChanges }),
    ...(sortChanges.length && { sortChanges }),
    ...(viewChanges.length && { viewChanges }),
    ...(dimensionChanges.length && { dimensionChanges }),
    ...(chartChanges.length && { chartChanges }),
    ...(pictureChanges.length && { pictureChanges }),
    ...(shapeChanges.length && { shapeChanges }),
    ...(pivotChanges.length && { pivotChanges }),
    ...(structuredTableChanges.length && { structuredTableChanges }),
    ...(commentChanges.length && { commentChanges, commentWriteBasis: comments.basis() }),
    ...(mergeChanges.length && { mergeChanges }),
    ...(mergeRecipeChanges.length && { mergeRecipeChanges }),
    ...(worksheetChanges.length && { worksheetDelta: {
      before: Object.freeze([...source.worksheetList()]), after: overlay.worksheetList(), changes: Object.freeze([...worksheetChanges])
    } })
  };
}
