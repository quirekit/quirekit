import { workbookMergeAutoRefreshChanges } from "../../data/assembly/merge/model";
import type { WorkbookPublicationPolicy } from "../journal/types";
import { workbookFilterEffects } from "../structure/data/filter";
import { workbookFillChanged } from "../structure/refill";
import { workbookPositionEffects } from "../structure/positions";
import type { WorkbookDraft, WorkbookRevisionEvent } from "../types";
import type { WorkbookPublicationPlan, WorkbookPublicationResults, WorkbookPublicationState } from "./types";

/**
 * Records and installs already authorized changes at one synchronous publication boundary.
 * @param state - Canonical stores and current revision.
 * @param kind - Operation that produced the patch.
 * @param operationId - Identity used for retry and history.
 * @param draft - Original authored changes.
 * @param plan - Staged domain changes.
 * @param results - Staged calculation results and the exact journal patch.
 * @param policy - Persistence port when this process is the authority.
 * @returns The event ready for history and subscribers.
 */
export function installWorkbookPublication(
  state: WorkbookPublicationState, kind: WorkbookRevisionEvent["kind"], operationId: string, draft: WorkbookDraft,
  plan: WorkbookPublicationPlan, results: WorkbookPublicationResults, policy: WorkbookPublicationPolicy
): WorkbookRevisionEvent {
  const { models } = state;
  const {
    changedCells, baseRevision, nextRevision, position, dimensionChanges, newImages, installHyperlinks, nextTables,
    installWorksheetMetadata, installPivots, installComments, installMerges, stagedValidation, installCheckboxes,
    nextNames, mergeRecipes, nextCalculationSettings, nextLinks
  } = plan;
  const { recordedDraft, fillUndo, nextStore, nextFormats, nextFormulaResults, pendingRevision } = results;
  const {
    worksheetDelta: directory, filterChanges, sortChanges, viewChanges, chartChanges, pictureChanges, shapeChanges,
    pivotChanges, structuredTableChanges, commentChanges, mergeChanges, validationChanges, checkboxChanges,
    conditionalFormatChanges, definedNameChanges, calculationSettingsChange, externalLinkChanges, recalculation
  } = draft;

  const mergeAutoRefreshChanges = workbookMergeAutoRefreshChanges(draft.mergeRecipeChanges);
  const fillReverted = fillUndo ? !workbookFillChanged(fillUndo) : policy.replay?.fillReverted;
  const receipt = Object.freeze({ operationId, baseRevision, revision: nextRevision, changedCells,
    ...(fillReverted && { fillReverted: true as const }),
    ...workbookPositionEffects(position?.move),
    ...workbookFilterEffects(filterChanges),
    ...(sortChanges && { sortChanges }),
    ...(viewChanges && { viewChanges }),
    ...(dimensionChanges && { dimensionChanges }),
    ...(chartChanges && { chartChanges }),
    ...(pictureChanges && { pictureChanges }),
    ...(shapeChanges && { shapeChanges }),
    ...(pivotChanges && { pivotChanges }),
    ...(structuredTableChanges && { structuredTableChanges }),
    ...(commentChanges && { commentChanges }),
    ...(mergeChanges && { mergeChanges }),
    ...(kind !== "undo" && draft.cleanupEffects && { cleanupEffects: draft.cleanupEffects }),
    ...(kind !== "undo" && draft.tableAssemblyEffects && { tableAssemblyEffects: draft.tableAssemblyEffects }),
    ...(mergeAutoRefreshChanges && { mergeAutoRefreshChanges }),
    ...(validationChanges && { validationChanges }),
    ...(checkboxChanges && { checkboxChanges }),
    ...(conditionalFormatChanges && { conditionalFormatChanges }),
    ...(definedNameChanges && { definedNameChanges }),
    ...(calculationSettingsChange && { calculationSettingsChange }),
    ...(externalLinkChanges && { externalLinksChanged: true as const }),
    ...(recalculation && { recalculation }),
    ...(directory && { worksheetChanges: directory.changes }) });

  // The journal receives a checked, detached patch before canonical stores or observers can see it.
  if (policy.persist) {
    const recorded = draft.imageAssets ? { ...recordedDraft, imageAssets: newImages.length ? newImages : undefined } : recordedDraft;
    policy.persist(structuredClone({ version: 1, workbookId: models.store.id, kind, receipt, draft: recorded }),
      fillUndo && structuredClone(fillUndo));
  }
  models.images.install(newImages);
  installHyperlinks?.();
  if (nextStore && nextFormats && directory) {
    models.store = nextStore;
    models.formats = nextFormats;
    for (const { sheetId } of directory.changes) models.worksheetIds.add(sheetId);
  } else {
    models.store.apply(draft.changes);
    models.formats.apply(draft.changes);
    if (filterChanges) models.store.applyFilters(filterChanges);
    if (sortChanges) models.store.applySorts(sortChanges);
    if (viewChanges) models.store.applyViews(viewChanges);
    if (dimensionChanges) models.store.applyDimensions(dimensionChanges);
  }
  position?.publish();
  nextTables?.publish();
  installWorksheetMetadata?.();
  if (chartChanges) models.charts.apply(chartChanges);
  if (pictureChanges) models.pictures.apply(pictureChanges);
  if (shapeChanges) models.shapes.apply(shapeChanges);
  installPivots?.();
  installComments?.();
  installMerges?.publish();
  stagedValidation?.publish();
  installCheckboxes?.();
  if (conditionalFormatChanges) models.conditional.publish(conditionalFormatChanges);
  models.definedNames = nextNames;
  models.tableMergeRecipes = mergeRecipes;
  models.calculationSettings = nextCalculationSettings;
  models.externalLinks = nextLinks;
  models.formulaResults = nextFormulaResults;
  models.formulaPendingRevision = pendingRevision;
  state.revision = nextRevision;
  return Object.freeze({ kind, receipt, changes: draft.changes,
    ...(draft.positionEdits && position && { positionEdits: position.move }), ...(filterChanges && { filterChanges }) });
}
