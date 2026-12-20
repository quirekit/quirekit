import type { WorkbookCandidate, WorkbookDefinedName, WorkbookFloatingShape, WorkbookSession } from "@quirekit/workbook";
import type { QuireDocumentPreview } from "../../document-sdk/types";
import { formatWorkbookRange } from "@quirekit/workbook";
import { boundedText, presentWorkbookRange } from "../view";
import { describeWorkbookPictureChange, presentWorkbookPicture } from "../presentation/pictures";
import { describeWorkbookShape, presentWorkbookShape } from "../presentation/shapes";
import { describeWorkbookChartChange, presentWorkbookChart } from "../chart";
import { presentWorkbookCheckboxes } from "../presentation/checkboxes";
import { describeWorkbookCommentChanges, workbookCommentChangeReferences } from "../presentation/comments";
import { describeWorkbookDefinedName, presentWorkbookDefinedName } from "../presentation/names";
import { describeWorkbookPivotChange, presentWorkbookPivotChanges } from "../presentation/pivots";
import { describeWorkbookSortChanges, presentWorkbookSortChanges } from "../presentation/sorts";
import { describeWorkbookStructuredTableChange, presentWorkbookStructuredTableChanges } from "../presentation/tables";
import { describeWorkbookTableEffect, presentWorkbookTableEffects } from "../assembly";
import { describeWorkbookCleanup, presentWorkbookCleanupEffects } from "../cleanup";
import { describeWorkbookConditionalFormat, presentWorkbookConditionalChanges } from "../conditional";
import { describeWorkbookAxisSplice, presentWorkbookAxisSplices } from "../layout/axes";
import { describeWorkbookDimensions, presentWorkbookDimensions } from "../layout/dimensions";
import { presentWorkbookMergeChanges } from "../merge";
import { describeWorkbookValidationRule, presentWorkbookValidationChanges } from "../validation";
import type { QuireAiWorkbookSdkOptions } from "../types";
import { presentWorkbookReviewCells } from "./cells";
import { workbookApprovalText } from "./text";
import { describeAxisMove, describeCellShift, describeWorkbookCalculation, describeWorksheetChange, describeWorksheetViewChange } from "./layout";

/**
 * @param documentId - Stable workbook identity.
 * @param sheetNames - Readable names by sheet ID.
 * @param candidate - Prepared workbook edit.
 * @param authoredComments - Comment text submitted by the current request.
 * @param dateSystem - Calendar epoch for formatted day serials.
 * @param definitions - Names known before the transaction.
 * @param drawings - Shapes known before the transaction.
 * @param review - Host presentation options for approval.
 * @returns Bounded preview for a user. No candidate values have been committed.
 */
export function presentWorkbookCandidate(
  documentId: string, sheetNames: ReadonlyMap<string, string>, candidate: WorkbookCandidate, authoredComments: ReadonlySet<string> = new Set(),
  dateSystem?: WorkbookSession["dateSystem"], definitions: readonly WorkbookDefinedName[] = [], drawings: readonly WorkbookFloatingShape[] = [],
  review: Pick<QuireAiWorkbookSdkOptions, "reviewCellSummary" | "reviewCellFormat" | "reviewBlankCell" | "reviewDimensions"> = {}
): QuireDocumentPreview {
  const updatedNames = new Map(sheetNames);
  for (const change of candidate.worksheetChanges ?? []) if (change.after) updatedNames.set(change.sheetId, change.after.name);
  const cells = presentWorkbookReviewCells(candidate, sheetNames, updatedNames, definitions, dateSystem, review);
  const ranges = candidate.ranges.map(presentWorkbookRange);
  const positions = [...(candidate.axisSplices?.map(splice => describeWorkbookAxisSplice(splice, updatedNames)) ?? []),
    ...(candidate.axisMoves?.map(move => describeAxisMove(move, sheetNames)) ?? [])];
  const shifts = candidate.cellShifts?.map(shift => describeCellShift(shift, sheetNames)) ?? [];
  const worksheets = candidate.worksheetChanges?.map(change => describeWorksheetChange(change, sheetNames)) ?? [];
  const savedSorts = presentWorkbookSortChanges(candidate.sortChanges);
  const sorting = [
    ...(candidate.sortedRanges?.map(range => `Sort rows in "${sheetNames.get(range.sheetId) ?? range.sheetId}" ${presentWorkbookRange(range).range}.`) ?? []),
    ...(candidate.sortedColumnRanges?.map(range => `Sort columns from left to right in "${sheetNames.get(range.sheetId) ?? range.sheetId}" ${presentWorkbookRange(range).range}.`) ?? []),
    ...describeWorkbookSortChanges(savedSorts, updatedNames)
  ];
  const filtering = candidate.filterEffects?.map(({ sheetId, after }) => {
    const sheet = sheetNames.get(sheetId) ?? sheetId;
    if (!after) return `Remove the filter from "${sheet}".`;
    const count = after.hiddenRows === 1 ? "1 row" : `${after.hiddenRows} rows`;
    if (after.advanced) {
      const criteria = after.advanced.criteria && ` using criteria from ${presentWorkbookRange(after.advanced.criteria).range}`;
      return `Apply advanced filtering to "${sheet}" ${presentWorkbookRange(after.range).range}${criteria ?? ""}${after.advanced.uniqueOnly ? ", keeping distinct records" : ""}. This will hide ${count}.`;
    }
    if (after.followUsedRows === true) return `Filter "${sheet}" ${presentWorkbookRange(after.range).range} and include later used rows. Hidden by this filter after applying the edit: ${count}.`;
    if (after.followUsedRows === false) return `Filter "${sheet}" within the fixed range ${presentWorkbookRange(after.range).range}. Hidden by this filter after applying the edit: ${count}.`;
    return `Filter "${sheet}" ${presentWorkbookRange(after.range).range}. This will hide ${count}.`;
  }) ?? [];
  const removed = new Set(candidate.worksheetChanges?.filter(change => !change.after).map(change => change.sheetId));
  const views = candidate.viewChanges?.filter(change => !removed.has(change.sheetId)).map(change =>
    describeWorksheetViewChange(change, updatedNames.get(change.sheetId) ?? sheetNames.get(change.sheetId) ?? change.sheetId)) ?? [];
  const dimensions = presentWorkbookDimensions(candidate.dimensionChanges?.filter(change => !removed.has(change.sheetId)));
  const dimensionText = (review.reviewDimensions ?? describeWorkbookDimensions)(dimensions, updatedNames);
  const completeLayout = dimensions.count === dimensions.areas.length && dimensions.outline?.count === dimensions.outline?.groups.length;
  const chartChanges = candidate.chartChanges?.slice(0, 20) ?? [];
  const charts = chartChanges.map(change => describeWorkbookChartChange(change, updatedNames));
  const pictureChanges = candidate.pictureChanges?.slice(0, 20) ?? [];
  const pictures = pictureChanges.map(change => describeWorkbookPictureChange(change, updatedNames));
  if ((candidate.pictureChanges?.length ?? 0) > pictures.length) pictures.push(`${candidate.pictureChanges!.length} total floating picture changes.`);
  const shapeChanges = candidate.shapeChanges?.slice(0, 12) ?? [];
  const shapesBefore = shapeChanges.flatMap(({ before }) => before ? [before] : []);
  const shapesAfter = shapeChanges.flatMap(({ after }) => after ? [after] : []);
  const shapeCount = candidate.shapeChanges?.length ?? 0;
  const priorShapeNames = new Map(drawings.map(shape => [shape.id, shape.name]));
  const nextShapeNames = new Map(priorShapeNames);
  for (const { id, after } of candidate.shapeChanges ?? []) {
    if (after) nextShapeNames.set(id, after.name);
    else nextShapeNames.delete(id);
  }
  const definedNameChanges = candidate.definedNameChanges?.slice(0, 20) ?? [];
  const names = definedNameChanges.map(change => describeWorkbookDefinedName(change, updatedNames));
  const nameCount = candidate.definedNameChanges?.length ?? 0;
  if (nameCount > names.length) names.push(nameCount + " total defined name changes.");
  if ((candidate.chartChanges?.length ?? 0) > charts.length) charts.push(`${candidate.chartChanges!.length} total chart changes.`);
  const pivots = presentWorkbookPivotChanges(candidate.pivotChanges);
  const comments = workbookCommentChangeReferences(candidate.commentChanges);
  const commentText = describeWorkbookCommentChanges(candidate.commentChanges ?? [], updatedNames, authoredComments);
  const pivotText = (candidate.pivotChanges ?? []).slice(0, 8).map(change => describeWorkbookPivotChange(change, updatedNames));
  if (pivots.count > pivotText.length) pivotText.push(`${pivots.count} total PivotTable changes.`);
  const tables = presentWorkbookStructuredTableChanges(candidate.structuredTableChanges);
  const tableText = (candidate.structuredTableChanges ?? []).slice(0, 8).map(change => describeWorkbookStructuredTableChange(change, updatedNames));
  const merges = presentWorkbookMergeChanges(candidate.mergeChanges);
  const mergeText = [
    ...merges.removed.map(({ sheetId, range }) => `Unmerge "${sheetNames.get(sheetId) ?? sheetId}" ${range}.`),
    ...merges.added.map(({ sheetId, range }) => `Merge "${sheetNames.get(sheetId) ?? sheetId}" ${range}.`)
  ];
  if (merges.addedCount + merges.removedCount > mergeText.length) {
    mergeText.push(`${merges.addedCount} merges and ${merges.removedCount} splits in total.`);
  }
  if (candidate.clearedInputs) mergeText.push(`Clear ${candidate.clearedInputs} stored inputs.`);
  const validation = presentWorkbookValidationChanges(candidate.validationChanges);
  const checkboxes = presentWorkbookCheckboxes(candidate.checkboxChanges);
  const checkboxText = [
    ...checkboxes.removed.map(({ sheetId, range }) => `Remove checkboxes in "${updatedNames.get(sheetId) ?? sheetId}" ${range}.`),
    ...checkboxes.added.map(({ sheetId, range }) => `Add checkboxes in "${updatedNames.get(sheetId) ?? sheetId}" ${range}.`)
  ];
  const rules = [
    ...validation.removed.map(({ sheetId, range }) => `Remove validation in "${sheetNames.get(sheetId) ?? sheetId}" ${range}.`),
    ...validation.added.map(rule => describeWorkbookValidationRule(rule, updatedNames))
  ];
  if (validation.addedCount + validation.removedCount > rules.length) {
    rules.push(`${validation.addedCount} validation areas added and ${validation.removedCount} removed in total.`);
  }
  const conditional = presentWorkbookConditionalChanges(candidate.conditionalFormatChanges);
  const conditionalText = [
    ...conditional.before.filter(({ sheetId, rule }) => !conditional.after.some(next => next.sheetId === sheetId && next.rule.id === rule.id))
      .map(({ sheetId, rule }) => `Remove ${rule.predicate.kind} conditional format in "${updatedNames.get(sheetId) ?? sheetId}" ${rule.ranges.slice(0, 4).join(", ")}.`),
    ...conditional.after.map(({ sheetId, rule }) => describeWorkbookConditionalFormat(rule, updatedNames.get(sheetId) ?? sheetId))
  ];
  const cleanup = presentWorkbookCleanupEffects(candidate.cleanupEffects?.slice(0, 20));
  const assembly = presentWorkbookTableEffects(candidate.tableAssemblyEffects, updatedNames);
  const assemblyCount = candidate.tableAssemblyEffects?.length ?? 0;
  const mergeAutoRefresh = candidate.mergeAutoRefreshChanges?.map(({ sheetId, after }) =>
    `${after ? "Enable" : "Disable"} automatic refresh for "${updatedNames.get(sheetId) ?? sheetId}".`) ?? [];
  const header = review.reviewCellSummary?.(candidate.changedCells, cells.length) ?? `${candidate.changedCells} changed cells. Preview shows ${cells.length}.`;
  const calculation = candidate.calculationSettingsChange;
  const recalculation = candidate.recalculation;
  const recalculatedSheet = recalculation?.sheetId && sheetNames.get(recalculation.sheetId);
  const targetKind = recalculation?.sheetId ? "worksheet" : (calculation || recalculation) && !ranges.length ? "workbook" : "workbook-ranges";
  const calculationScope = recalculatedSheet ? `"${recalculatedSheet}"` : "the workbook";
  const calculatedText = recalculation ? [`Recalculate ${recalculation.formulaCount} formula(s) in ${calculationScope}.`] :
    calculation?.before.mode === "manual" && calculation.after.mode !== "manual" ? ["Recalculate the workbook when automatic calculation resumes."] : [];
  const formulaSpillChanges = candidate.formulaSpillChanges;
  const spillText = formulaSpillChanges?.sample.map(({ before, after }) => {
    const range = after ?? before!;
    const name = (after ? updatedNames : sheetNames).get(range.sheetId) ?? range.sheetId;
    return `${after ? "Calculate" : "Clear"} dynamic array results in "${name}"!${formatWorkbookRange(range)}.`;
  }) ?? [];
  return {
    id: candidate.id, operationId: candidate.operationId, documentId,
    capabilityId: "quire.ai.workbook-edit", target: { kind: targetKind, id: documentId, metadata: { ranges } },
    sourceDocumentRevision: String(candidate.baseRevision),
    sourceDocument: { ranges, ...(calculation && { calculationSettings: calculation.before }),
      ...(chartChanges.length && { charts: chartChanges.flatMap(change => change.before ? [presentWorkbookChart(change.before)] : []) }),
      ...(pictureChanges.length && { pictures: pictureChanges.flatMap(change => change.before ? [presentWorkbookPicture(change.before)] : []) }),
      ...(shapeCount && { shapeChangeCount: shapeCount, shapes: shapesBefore.map(shape => presentWorkbookShape({ ...shape, text: String(boundedText(shape.text, 640)) })) }),
      ...(pivots.count && { pivotTables: pivots.entries.flatMap(change => change.before ? [change.before] : []), pivotChangeCount: pivots.count }),
      ...(tables.count && { structuredTables: tables.entries.flatMap(change => change.before ? [change.before] : []) }),
      ...(nameCount && { definedNames: definedNameChanges.flatMap(change => change.before
        ? [presentWorkbookDefinedName(change.before, id => sheetNames.get(id) ?? id)] : []), definedNameCount: nameCount }),
      ...(validation.removedCount && { validations: validation.removed, validationCount: validation.removedCount }),
      ...(checkboxes.removedCount && { checkboxes: checkboxes.removed, checkboxCount: checkboxes.removedCount }),
      ...(conditional.beforeCount && { conditionalFormats: conditional.before, conditionalFormatCount: conditional.beforeCount }),
      ...(merges.removedCount && { merges: merges.removed, mergeCount: merges.removedCount }),
      cells: cells.map(({ target, before }) => ({ target, input: before })) },
    candidateDocument: { ranges, ...(calculation && { calculationSettings: calculation.after }),
      ...(recalculation && { recalculation }),
      ...(formulaSpillChanges && { formulaSpillChanges }),
      ...(candidate.axisSplices && { axisSplices: presentWorkbookAxisSplices(candidate.axisSplices) }),
      ...(candidate.axisMoves && { axisMoves: candidate.axisMoves }),
      ...(candidate.cellShifts && { cellShifts: candidate.cellShifts }),
      ...(candidate.worksheetChanges && { worksheetChanges: candidate.worksheetChanges }),
      ...(candidate.sortedRanges && { sortedRanges: candidate.sortedRanges }),
      ...(candidate.sortedColumnRanges && { sortedColumnRanges: candidate.sortedColumnRanges }),
      ...(savedSorts.count && { sortChanges: savedSorts.entries, sortChangeCount: savedSorts.count }),
      ...(candidate.filterEffects && { filterEffects: candidate.filterEffects }),
      ...(candidate.viewChanges && { viewChanges: candidate.viewChanges }),
      ...(dimensions.count && { dimensions }),
      ...(chartChanges.length && { charts: chartChanges.flatMap(change => change.after ? [presentWorkbookChart(change.after)] : []) }),
      ...(pictureChanges.length && { pictures: pictureChanges.flatMap(change => change.after ? [presentWorkbookPicture(change.after)] : []) }),
      ...(shapeCount && { shapeChangeCount: shapeCount, shapes: shapesAfter.map(shape => presentWorkbookShape({ ...shape, text: String(boundedText(shape.text, 640)) })) }),
      ...(pivots.count && { pivotTables: pivots.entries.flatMap(change => change.after ? [change.after] : []), pivotChangeCount: pivots.count }),
      ...(tables.count && { structuredTableChanges: tables.entries, structuredTableChangeCount: tables.count }),
      ...(comments.count && { commentChanges: comments.entries, commentChangeCount: comments.count }),
      ...(nameCount && { definedNames: definedNameChanges.flatMap(change => change.after
        ? [presentWorkbookDefinedName(change.after, id => updatedNames.get(id) ?? id)] : []), definedNameCount: nameCount }),
      ...(cleanup.length && { cleanupEffects: cleanup }),
      ...(assembly.length && { tableAssemblyEffects: assembly, tableAssemblyCount: assemblyCount }),
      ...(mergeAutoRefresh.length && { mergeAutoRefreshChanges: candidate.mergeAutoRefreshChanges }),
      ...(validation.addedCount && { validations: validation.added, validationCount: validation.addedCount }),
      ...(checkboxes.addedCount && { checkboxes: checkboxes.added, checkboxCount: checkboxes.addedCount }),
      ...(conditional.afterCount && { conditionalFormats: conditional.after, conditionalFormatCount: conditional.afterCount }),
      ...(merges.addedCount && { merges: merges.added, mergeCount: merges.addedCount }),
      cells: cells.map(({ target, after }) => ({ target, input: after })) },
    ...workbookApprovalText(header, [
      ...(calculation ? [describeWorkbookCalculation(calculation.before)] : []),
      ...shapesBefore.map(shape => describeWorkbookShape(shape, sheetNames, priorShapeNames)),
      ...cells.map(cell => `${cell.target}  ${cell.before}`)
    ], [
      ...(calculation ? [describeWorkbookCalculation(calculation.after)] : []), ...calculatedText, ...spillText,
      ...worksheets, ...positions, ...shifts, ...sorting, ...filtering, ...views, ...dimensionText, ...charts, ...pictures, ...names, ...pivotText, ...tableText, ...commentText, ...mergeText, ...rules, ...checkboxText, ...conditionalText,
      ...shapesAfter.map(shape => describeWorkbookShape(shape, updatedNames, nextShapeNames)),
      ...(shapeCount > shapeChanges.length ? [`${shapeCount} total shape changes.`] : []),
      ...cleanup.map(effect => describeWorkbookCleanup(effect, sheetNames)), ...assembly.map(describeWorkbookTableEffect), ...mergeAutoRefresh,
      ...(assemblyCount > assembly.length ? [`${assemblyCount} table operations in total.`] : []), ...cells.map(cell => `${cell.target}  ${cell.after}`)
    ], dimensionText, completeLayout && !candidate.changedCells ? dimensions.count + (dimensions.outline?.count ?? 0) : undefined),
    formatOnly: false
  };
}
