import { stageWorkbookMergeRecipes } from "../../data/assembly/merge/model";
import { workbookStructuredTableLayoutChanges } from "../../data/structured-table/model";
import { workbookFilterVisibilityChanged } from "../../data/filter/scope";
import { assertWorkbookCommentActor } from "../../comments/model";
import { applyWorkbookExternalLinkChanges, assertWorkbookExternalLinksUnused } from "../../formula/external-links/changes";
import { stageWorkbookDefinedNames } from "../../formula/names/model";
import { copyWorkbookCalculationSettings } from "../../formula/settings/model";
import { sameWorkbookInputValue } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { assertWorkbookSourceTableDraft } from "../structure/tables";
import { assertWorkbookTableDefinitions } from "../structure/structured-table/validation";
import type { WorkbookSnapshot } from "../../model/types";
import { sealWorkbookDimensionChanges, workbookRowVisibilityChanged } from "../../presentation/dimensions/spans";
import { mapWorkbookMovedAxisPosition } from "../../structure/move";
import { isWorkbookAxisMove, isWorkbookAxisSplice } from "../../structure/positions";
import { isWorkbookWorksheetMetadataChange } from "../../structure/worksheets";
import { assertWorkbookSpillWrites } from "../calculation/spill";
import type { WorkbookPublicationPolicy } from "../journal/types";
import { materializeWorksheetSnapshot } from "../structure/snapshot";
import type { WorkbookDraft, WorkbookRevisionEvent } from "../types";
import type { WorkbookPublicationContext } from "./types";

/**
 * Stages the structural changes and determines how the edit affects calculation.
 * @param context - Current stores and authorization ports.
 * @param kind - Operation producing the patch.
 * @param draft - Patch based on the current revision.
 * @param policy - Rules for the local write or confirmed replay.
 * @returns Checked stages, write authorization and projected inputs for the next revision.
 */
export function prepareWorkbookPublication(
  context: WorkbookPublicationContext, kind: WorkbookRevisionEvent["kind"], draft: WorkbookDraft, policy: WorkbookPublicationPolicy
) {
  const { state, checkpoint, authorize, commentActor } = context;
  const { models, revision } = state;
  const changedCells = draft.changes.length;
  const writeRanges = draft.writeRanges ?? draft.ranges;
  const directory = draft.worksheetDelta;
  const metadataOnly = directory?.changes.length && directory.changes.every(isWorkbookWorksheetMetadataChange);
  const structuralDirectory = metadataOnly ? undefined : directory;
  const filterChanges = draft.filterChanges;
  const filterVisibility = filterChanges?.some(({ before, after }) => workbookFilterVisibilityChanged(before, after));
  const sortChanges = draft.sortChanges;
  const viewChanges = draft.viewChanges;
  const dimensionChanges = sealWorkbookDimensionChanges(draft.dimensionChanges);
  const chartChanges = draft.chartChanges;
  const pictureChanges = draft.pictureChanges;
  const shapeChanges = draft.shapeChanges;
  const pivotChanges = draft.pivotChanges;
  const mergeRecipeChanges = draft.mergeRecipeChanges;
  const structuredTableChanges = draft.structuredTableChanges;
  const commentChanges = draft.commentChanges;
  const mergeChanges = draft.mergeChanges;
  const validationChanges = draft.validationChanges;
  const checkboxChanges = draft.checkboxChanges;
  const conditionalFormatChanges = draft.conditionalFormatChanges;
  const definedNameChanges = draft.definedNameChanges;
  const calculationSettingsChange = draft.calculationSettingsChange;
  const externalLinkChanges = draft.externalLinkChanges;
  const nextLinks = externalLinkChanges ? applyWorkbookExternalLinkChanges(models.externalLinks, externalLinkChanges) : models.externalLinks;
  const recalculation = draft.recalculation;
  const nextCalculationSettings = calculationSettingsChange
    ? copyWorkbookCalculationSettings(calculationSettingsChange.after) : models.calculationSettings;
  const authoredChanges = changedCells > 0 || draft.positionEdits !== undefined || directory !== undefined
    || filterChanges !== undefined || sortChanges !== undefined || viewChanges !== undefined || dimensionChanges !== undefined
    || chartChanges !== undefined || pictureChanges !== undefined || shapeChanges !== undefined || pivotChanges !== undefined
    || mergeChanges !== undefined || mergeRecipeChanges !== undefined || validationChanges !== undefined || checkboxChanges !== undefined
    || commentChanges !== undefined || structuredTableChanges !== undefined || conditionalFormatChanges !== undefined
    || definedNameChanges !== undefined || calculationSettingsChange !== undefined || externalLinkChanges !== undefined;
  if (recalculation && authoredChanges && !(draft.tableAssemblyEffects?.length && draft.tableAssemblyEffects.every(effect => effect.kind === "remergeTables"))) {
    throw new WorkbookError("invalid-input", "Run an explicit recalculation as its own workbook command.");
  }
  const changed = authoredChanges || recalculation !== undefined || draft.formulaResultsChange !== undefined || draft.formulaPendingChange !== undefined;
  if (changed && !Number.isSafeInteger(revision + 1)) throw new WorkbookError("resource-limit", "Workbook revision limit reached.");
  const nextRevision = changed ? revision + 1 : revision;
  if (policy.replay && (policy.replay.revision !== nextRevision || policy.replay.changedCells !== changedCells)) {
    throw new WorkbookError("invalid-input", "The replayed patch does not match its workbook receipt.");
  }
  /** Rechecks the same authenticated author and range grant across asynchronous work. */
  function authorizeDraft(): void {
    if (policy.replay) return;
    authorize(writeRanges);
    if (kind === "commit" && draft.commentWriteBasis) assertWorkbookCommentActor(commentActor(), draft.commentWriteBasis);
  }
  authorizeDraft();

  // Stage each store before any engine update so invalid attachment and layout changes leave the revision intact.
  const nextDirectory = directory?.after ?? models.store.worksheetList();
  const mergeRecipes = mergeRecipeChanges
    ? stageWorkbookMergeRecipes(models.tableMergeRecipes, mergeRecipeChanges, nextDirectory) : models.tableMergeRecipes;
  const nextTables = structuredTableChanges && models.tables.stage(structuredTableChanges, nextDirectory);
  const tableLayout = workbookStructuredTableLayoutChanges(structuredTableChanges).length ? nextTables?.entries : undefined;
  const installWorksheetMetadata = metadataOnly && directory ? models.store.stageWorksheetMetadata(directory.after) : undefined;
  const newImages = models.images.stage(draft.imageAssets ?? [], draft.changes, pictureChanges, viewChanges);
  const stagedValidation = validationChanges && models.validations.stage(validationChanges);
  const installCheckboxes = checkboxChanges && models.checkboxes.stage(checkboxChanges);
  const installMerges = mergeChanges && models.merges.stage(mergeChanges);
  const position = (draft.positionEdits || structuralDirectory || tableLayout)
    && models.structure.stage(draft.positionEdits ?? [], kind === "undo", structuralDirectory?.after, tableLayout);
  const nextAppearance = position ? position.appearance : models.structure.appearance();
  assertWorkbookSourceTableDraft(models.structure.appearance(), draft, nextAppearance, nextTables?.entries ?? models.tables.list());
  const layouts = [models.structure.appearance(), position?.appearance];
  const hiddenRowMove = position?.move.some(edit => (isWorkbookAxisSplice(edit) || isWorkbookAxisMove(edit)) && edit.axis === "row"
    && layouts.some(layout => [...layout?.sheets.get(edit.sheetId)?.rows ?? []].some(([row, info]) => info.hidden
      && (isWorkbookAxisMove(edit) ? mapWorkbookMovedAxisPosition(row, edit) !== row : row >= edit.index))));
  const manualVisibilityChanged = dimensionChanges?.some(({ before, after }) => workbookRowVisibilityChanged(before, after));
  const installPivots = pivotChanges && models.pivots.stage(pivotChanges, nextDirectory);
  const installComments = commentChanges && models.comments.stage(commentChanges, nextDirectory);
  const nextNames = definedNameChanges || structuralDirectory
    ? stageWorkbookDefinedNames(models.definedNames, definedNameChanges ?? [], nextDirectory) : models.definedNames;
  const installHyperlinks = models.hyperlinks.stage(draft.changes, nextDirectory, nextNames);
  if (tableLayout) {
    assertWorkbookTableDefinitions(draft, nextAppearance, nextNames, models.store.get, models.store.autoFilter, models.pivots.list(),
      installMerges?.intersects ?? (range => models.merges.list(range.sheetId, range).length > 0));
  }
  const inputChanges = draft.changes.filter(({ before, after }) => !sameWorkbookInputValue(before, after));
  const currentArrays = models.formulaResults?.spills;
  // A fill replacement validates array ownership on the original cells during planning.
  if (kind === "commit" && !policy.replay && !policy.fill && currentArrays?.entries.length && (inputChanges.length || position?.move.length)) {
    assertWorkbookSpillWrites(currentArrays, inputChanges, position?.move ?? []);
  }
  const manual = nextCalculationSettings.mode === "manual";
  const previousSettings = models.calculationSettings;
  const iterationChanged = previousSettings.iterativeCalculation !== nextCalculationSettings.iterativeCalculation
    || previousSettings.maxIterations !== nextCalculationSettings.maxIterations || previousSettings.maxChange !== nextCalculationSettings.maxChange;
  const precisionChanged = previousSettings.precisionAsDisplayed !== nextCalculationSettings.precisionAsDisplayed;
  const precisionLayoutChanged = nextCalculationSettings.precisionAsDisplayed
    && (draft.positionEdits?.length || draft.changes.some(({ format }) => format?.before?.numberFormat !== format?.after?.numberFormat));
  const rebuildForInputs = structuralDirectory || filterVisibility || hiddenRowMove || manualVisibilityChanged
    || definedNameChanges || iterationChanged || precisionChanged || precisionLayoutChanged
    || (previousSettings.mode === "manual") !== manual || tableLayout || externalLinkChanges
    || context.calculation.requiresRebuild(inputChanges, conditionalFormatChanges);
  const affectsCalculation = Boolean(structuralDirectory || filterVisibility || hiddenRowMove || manualVisibilityChanged || definedNameChanges
    || iterationChanged || precisionChanged || precisionLayoutChanged || inputChanges.length || draft.positionEdits?.length || tableLayout || externalLinkChanges);
  let proposed: WorkbookSnapshot | undefined;
  /** @returns Final authored inputs, materialized only for a structural or calculation transition. */
  function nextInputs(): WorkbookSnapshot {
    return proposed ??= { ...materializeWorksheetSnapshot(checkpoint(), nextDirectory, draft.changes, nextRevision, draft),
      calculationSettings: nextCalculationSettings, externalLinks: nextLinks.length ? nextLinks : undefined, ...(nextNames.length && { definedNames: nextNames }),
      structuredTables: nextTables?.entries ?? models.tables.list() };
  }
  if (externalLinkChanges?.some(change => !change.after)) assertWorkbookExternalLinksUnused(nextInputs(), externalLinkChanges);

  return {
    changedCells, changed, baseRevision: revision, nextRevision, authorizeDraft, nextDirectory, mergeRecipes, nextTables,
    tableLayout, installWorksheetMetadata, newImages, stagedValidation, installCheckboxes, installMerges, position,
    nextAppearance, installPivots, installComments, nextNames, installHyperlinks, inputChanges, currentArrays, rebuildForInputs,
    manual, previousSettings, nextCalculationSettings, affectsCalculation, nextInputs, nextLinks, dimensionChanges, structuralDirectory
  };
}
