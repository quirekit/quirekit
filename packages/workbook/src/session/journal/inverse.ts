import type { WorkbookCellChange } from "../../model/types";
import type { WorkbookDraft } from "../types";

/** @param draft - Committed forward patch. @returns Inverse inputs, metadata, and the original positional history. */
export function reverseWorkbookDraft(draft: WorkbookDraft): WorkbookDraft {
  const { filterChanges, viewChanges, dimensionChanges, chartChanges, mergeChanges, validationChanges, conditionalFormatChanges, worksheetDelta } = draft;
  return {
    ...draft,
    imageAssets: undefined,
    mergeRecipeChanges: draft.mergeRecipeChanges && Object.freeze(draft.mergeRecipeChanges.map(reverseMetadata)),
    pictureChanges: draft.pictureChanges && Object.freeze(draft.pictureChanges.map(reverseMetadata)),
    shapeChanges: draft.shapeChanges && Object.freeze(draft.shapeChanges.map(reverseMetadata)),
    changes: Object.freeze(draft.changes.map(reverseChange)),
    filterChanges: filterChanges && Object.freeze(filterChanges.map(reverseMetadata)),
    sortChanges: draft.sortChanges && Object.freeze(draft.sortChanges.map(reverseMetadata)),
    viewChanges: viewChanges && Object.freeze(viewChanges.map(reverseMetadata)),
    dimensionChanges: dimensionChanges && Object.freeze(dimensionChanges.map(reverseMetadata)),
    definedNameChanges: draft.definedNameChanges && Object.freeze(draft.definedNameChanges.map(reverseMetadata)),
    calculationSettingsChange: draft.calculationSettingsChange && reverseMetadata(draft.calculationSettingsChange),
    externalLinkChanges: draft.externalLinkChanges && Object.freeze(draft.externalLinkChanges.map(reverseMetadata)),
    formulaResultsChange: draft.formulaResultsChange && reverseMetadata(draft.formulaResultsChange),
    formulaPendingChange: draft.formulaPendingChange && reverseMetadata(draft.formulaPendingChange),
    pivotChanges: draft.pivotChanges && Object.freeze(draft.pivotChanges.map(reverseMetadata)),
    structuredTableChanges: draft.structuredTableChanges && Object.freeze(draft.structuredTableChanges.map(reverseMetadata)),
    commentChanges: draft.commentChanges && Object.freeze(draft.commentChanges.map(reverseMetadata)),
    chartChanges: chartChanges && Object.freeze(chartChanges.map(({ id, before, beforeIndex, after, afterIndex }) => Object.freeze({
      id, before: after, beforeIndex: afterIndex, after: before, afterIndex: beforeIndex
    }))),
    mergeChanges: mergeChanges && Object.freeze(mergeChanges.map(({ sheetId, added, removed }) => Object.freeze({
      sheetId, added: removed, removed: added
    }))),
    validationChanges: validationChanges && Object.freeze(validationChanges.map(reverseMetadata)),
    checkboxChanges: draft.checkboxChanges && Object.freeze(draft.checkboxChanges.map(reverseMetadata)),
    conditionalFormatChanges: conditionalFormatChanges && Object.freeze(conditionalFormatChanges.map(reverseMetadata)),
    worksheetDelta: worksheetDelta && {
      before: worksheetDelta.after, after: worksheetDelta.before,
      changes: Object.freeze([...worksheetDelta.changes].reverse().map(reverseMetadata))
    }
  };
}

/** @param change - Two sides of a committed metadata difference. @returns A detached inverse with the same owner. */
function reverseMetadata<Value, Change extends { readonly before: Value; readonly after: Value }>(change: Change): Change {
  return Object.freeze({ ...change, before: change.after, after: change.before });
}

/** @param change - Original cell difference. @returns Inverse preserving the exact position. */
function reverseChange({ address, before, after, format, hyperlink }: WorkbookCellChange): WorkbookCellChange {
  return Object.freeze({ address, before: after, after: before, ...(format && { format: reverseMetadata(format) }),
    ...(hyperlink && { hyperlink: reverseMetadata(hyperlink) }) });
}
